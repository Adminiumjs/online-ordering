/**
 * Signing in with an emailed link (or its code on another device), and what
 * a signed-in diner sees: their own orders, newest first, each one to order
 * again; signing out here or on every device; deleting their details.
 *
 * "Send the link" answers the same whoever the address belongs to, so the
 * page never learns whether it has orders. The page counts its own sends
 * (three, then a wait) — the server's limit is not something it can see.
 */
import { create } from "zustand";

import type { OrderWithLines } from "../data/ports.ts";
import { isApiError, type Id, type Row } from "../data/wire.ts";
import { sources } from "../data/sources.ts";
import { EMAIL } from "../lib/format.ts";
import { leaveForHome } from "../app/gate.ts";
import { forgetPoints, readMyPoints } from "./points.ts";

/**
 * A sign-in link (or its code) for another of the kitchen's customer surfaces, refused here having spent nothing
 * (`409 SURFACE_ELSEWHERE`, 0.3.83+): the order page goes to that surface's address, `path` after it (`c#<token>`,
 * where the same link opens; `find`, where the same code is typed). True when it is leaving.
 */
function elsewhere(error: unknown, path: string): boolean {
  if (!isApiError(error) || error.code !== "SURFACE_ELSEWHERE") return false;
  const home = error.params["home"];
  return leaveForHome(typeof home === "string" ? home : null, path);
}

export interface FindState {
  step: "email" | "sent" | "signing";
  email: string;
  touched: boolean;
  codeOpen: boolean;
  code: string;
  /** When the last link went, for the resend cool-down. */
  sentAt: number;
  sends: number;
  error: { kind: "wrong"; triesLeft: number } | { kind: "locked" } | { kind: "expired" } | null;
  /** An emailed link that no longer works. */
  linkExpired: boolean;
  busy: boolean;
}

interface AccountState {
  find: FindState;
  person: { email: string; name: string | null; at: string } | null;
  orders: OrderWithLines[] | null;
  /** The addresses they saved, newest first; none while the kitchen brings nothing to the door. */
  addresses: Row[];
  /** A line for the find page after leaving: signed out everywhere, details deleted. */
  notice: "signedOutEverywhere" | "deleted" | "lapsed" | null;
  menuOpen: boolean;
  confirmSignOutAll: boolean;
  deleteAsk: boolean;
  /** The step-up link went: open it to finish deleting. */
  deletePending: boolean;
  busy: boolean;
}

const freshFind = (): FindState => ({ step: "email", email: "", touched: false, codeOpen: false, code: "", sentAt: 0, sends: 0, error: null, linkExpired: false, busy: false });

export const useAccount = create<AccountState>(() => ({
  find: freshFind(),
  person: null,
  orders: null,
  addresses: [],
  notice: null,
  menuOpen: false,
  confirmSignOutAll: false,
  deleteAsk: false,
  deletePending: false,
  busy: false,
}));

const get = useAccount.getState;
const set = useAccount.setState;
const port = () => sources().diner;
const setFind = (patch: Partial<FindState>) => set({ find: { ...get().find, ...patch } });

export const SEND_LIMIT = 3;
export const RESEND_SECONDS = 60;

export function setFindEmail(email: string): void {
  setFind({ email });
}
export function touchFindEmail(): void {
  setFind({ touched: true });
}
export function setCode(code: string): void {
  setFind({ code: code.replace(/[^0-9]/g, "").slice(0, 6), error: get().find.error?.kind === "locked" ? get().find.error : null });
}
export function openCode(): void {
  setFind({ codeOpen: true });
}
export function restartFind(): void {
  setFind({ step: "email", code: "", codeOpen: false, error: null });
}

/** Asks for a sign-in link; the answer is the same whether the address has orders or not. */
export async function sendLink(language: string): Promise<boolean> {
  const f = get().find;
  if (!EMAIL.test(f.email.trim())) {
    setFind({ touched: true });
    return false;
  }
  if (f.sends >= SEND_LIMIT) return false;
  setFind({ busy: true });
  try {
    await port().requestSignIn(f.email.trim(), language);
    setFind({ step: "sent", sentAt: sources().clock.now(), sends: f.sends + 1, code: "", codeOpen: false, error: null, linkExpired: false, busy: false });
    set({ notice: null });
    return true;
  } catch {
    setFind({ busy: false });
    return false;
  }
}

/** Signs in with the code from the email. */
export async function signInWithCode(): Promise<boolean> {
  const f = get().find;
  if (f.code.length !== 6) return false;
  setFind({ busy: true, error: null });
  try {
    await port().verifyCode(f.email.trim(), f.code);
    await signedIn();
    set({ find: freshFind() });
    return true;
  } catch (error) {
    // The code of a link for another of the kitchen's surfaces: typed again there.
    if (elsewhere(error, "find")) return false;
    if (isApiError(error) && error.code === "PUBLIC_CODE_WRONG") setFind({ error: { kind: "wrong", triesLeft: Number(error.params["triesLeft"] ?? 0) } });
    // Ten wrong codes in a day: the address's codes are locked (its emailed link still opens).
    else if (isApiError(error) && error.code === "PUBLIC_CLAIM_LOCKED") setFind({ error: { kind: "locked" } });
    else setFind({ error: { kind: "expired" } });
    setFind({ busy: false });
    return false;
  }
}

/** Signs in with the emailed link (its code in the page's address). */
export async function openSignInLink(token: string): Promise<boolean> {
  set({ find: { ...freshFind(), step: "signing" } });
  try {
    await port().verifyLink(token);
  } catch (error) {
    // A link for another of the kitchen's surfaces: opened there, still unspent.
    if (elsewhere(error, `c#${token}`)) return false;
    set({ find: { ...freshFind(), linkExpired: true } });
    return false;
  }
  // Signed in: a link is used once, so a read that fails now is tried again, never called expired.
  set({ find: freshFind() });
  try {
    await signedIn();
  } catch {
    await signedIn().catch(() => undefined);
  }
  return true;
}

/** Reads who is signed in on this browser, and their orders. */
export async function signedIn(): Promise<void> {
  const person = await port().signedIn();
  set({ person });
  if (person !== null) await Promise.all([readOrders(), readMyPoints(), readAddresses()]);
}

/** The signed-in diner's saved addresses; an install that keeps none answers none. */
export async function readAddresses(): Promise<void> {
  set({ addresses: get().person === null ? [] : await port().myAddresses().catch(() => []) });
}
const sameAddress = (row: Row, values: Record<string, string>) => ["address_line1", "address_line2", "postcode", "town"].every((column) => String(row[column] ?? "").trim().toLowerCase() === (values[column] ?? "").trim().toLowerCase());
/** Saves an address the diner asked to keep: once, however often they order there. */
export async function keepAddress(values: Record<string, string>): Promise<void> {
  if (get().person === null || get().addresses.some((row) => sameAddress(row, values))) return;
  await port().saveAddress(values);
  await readAddresses();
}
/** Removes a saved address: taken off the list and emptied. */
export async function dropAddress(id: Id): Promise<boolean> {
  try {
    await port().dropAddress(id);
    set({ addresses: get().addresses.filter((row) => row.id !== id) });
    return true;
  } catch {
    return false;
  }
}

/** After an order is placed: the signed-in diner's orders, read again (nothing for a guest). */
export async function ordersAfterPlacing(): Promise<void> {
  if (get().person !== null) await Promise.all([readOrders(), readMyPoints()]);
}

export async function readOrders(): Promise<void> {
  try {
    set({ orders: await port().myOrders() });
  } catch (error) {
    // A session that ended (idle, or signed out elsewhere) reads the diner's own rows as nobody's: "no such thing".
    if (isApiError(error) && (error.status === 401 || error.code === "PUBLIC_REF_NOT_FOUND")) {
      set({ person: null, orders: null, addresses: [], notice: "lapsed" });
      forgetPoints();
    }
  }
}

export function toggleAccountMenu(open?: boolean): void {
  set({ menuOpen: open ?? !get().menuOpen });
}

export async function signOut(): Promise<void> {
  try {
    await port().signOut();
  } catch {
    // Signed out on this page whatever the answer: the tab's session is gone.
  }
  set({ person: null, orders: null, addresses: [], menuOpen: false, notice: null });
  forgetPoints();
}

export function askSignOutAll(open: boolean): void {
  set({ confirmSignOutAll: open, menuOpen: false });
}

export async function signOutEverywhere(): Promise<void> {
  set({ busy: true });
  try {
    await port().signOutEverywhere();
  } finally {
    set({ busy: false, person: null, orders: null, addresses: [], confirmSignOutAll: false, notice: "signedOutEverywhere" });
    forgetPoints();
  }
}

export function askDelete(open: boolean): void {
  set({ deleteAsk: open, menuOpen: false });
}

/**
 * Deletes the diner's details. A sign-in older than ten minutes is asked to
 * sign in again first: a fresh link goes to their email, and opening it
 * finishes the delete.
 */
export async function deleteDetails(language: string): Promise<"deleted" | "stepUp" | "failed"> {
  set({ busy: true });
  try {
    await port().forget();
    set({ busy: false, deleteAsk: false, person: null, orders: null, addresses: [], notice: "deleted", deletePending: false });
    forgetPoints();
    return "deleted";
  } catch (error) {
    set({ busy: false, deleteAsk: false });
    if (isApiError(error) && error.code === "PUBLIC_CODE_STEP_UP") {
      const email = get().person?.email;
      if (email !== undefined) await port().requestSignIn(email, language).catch(() => undefined);
      set({ deletePending: true });
      return "stepUp";
    }
    return "failed";
  }
}

/** After a fresh sign-in from the step-up link: the delete is asked again, now with a fresh sign-in. */
export function resumeDelete(): void {
  if (get().deletePending) set({ deletePending: false, deleteAsk: true });
}
