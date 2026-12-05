/**
 * THE CUSTOMER SURFACE'S GATE (Adminium 0.3.83+).
 *
 * One install of Online Ordering can serve several customer surfaces: the
 * kitchen's open order page, a page for signed-in diners, one for diners the
 * kitchen invited (a staff canteen, a club). They share the one order page;
 * `surface-config.json` says which surface the page was served for
 * (`surface`), and Adminium holds its audience on every request. The order
 * page only has to draw the right screen:
 *
 *   - closed (the owner switched the surface off, or its key was taken back):
 *     "This page is closed", with the legal band;
 *   - sign in (a surface for signed-in diners, or for those the kitchen
 *     invited): the order page's own sign-in ("Find your order"), with a word
 *     of why;
 *   - not invited (signed in, but not on the surface's list): who is signed
 *     in, a way to call the kitchen, and a way to sign in with another
 *     address.
 *
 * Whatever the gate, the legal pages open as they always do
 * (`OPEN_PAST_GATE`): the manifest keeps the kitchen's settings `everySurface`
 * (the name, address, phone and look its gate and footer draw), and
 * Adminium's own legal read is open on every surface. A sign-in link (or its
 * code) for another surface, used on this one, is refused having spent
 * nothing (`409 SURFACE_ELSEWHERE`) with that surface's address: the order
 * page goes there, to the same link (`leaveForHome`).
 */
import { useSyncExternalStore } from "react";

import type { DinerView } from "../state/views.ts";

/** Why Adminium keeps the order page from this visitor, as its public API refuses. */
export type Gate = "sign-in" | "not-member" | "closed";

/** The customer surface the page was served for, as `surface-config.json` names it. */
export interface ServedSurface {
  /** Stable: `main` is the kitchen's own surface. */
  id: string;
  /** The owner's name for it; null for `main`. */
  name: string | null;
  audience: "open" | "signed-in" | "group";
  /** False while the owner has it switched off: only what every surface keeps open answers. */
  open: boolean;
  /** The host its mail links name, or null. */
  primary: string | null;
}

/** A surface id as Adminium writes one (`main`, `members`). */
const SURFACE_ID = /^[a-z][a-z0-9-]{0,31}$/;
const AUDIENCES: readonly ServedSurface["audience"][] = ["open", "signed-in", "group"];

/**
 * The config's `surface` entry, checked, or null for none or one the page cannot read (it is then drawn as it always
 * was: one surface, open to all). Its name and host are the owner's, so only text is taken.
 */
export function surfaceOf(value: unknown): ServedSurface | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { id, name, audience, open, primary } = value as Record<string, unknown>;
  if (typeof id !== "string" || !SURFACE_ID.test(id) || typeof open !== "boolean") return null;
  if (typeof audience !== "string" || !(AUDIENCES as readonly string[]).includes(audience)) return null;
  const words = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  return { id, name: words(name), audience: audience as ServedSurface["audience"], open, primary: words(primary) };
}

/** The public API's refusals for a customer surface's own reason, and the gate each draws. */
export const SURFACE_REFUSALS: Readonly<Record<string, Gate>> = {
  SURFACE_SIGN_IN_REQUIRED: "sign-in",
  SURFACE_NOT_MEMBER: "not-member",
  SURFACE_CLOSED: "closed",
};

/** Whether an error is a refusal for the surface's own reason (the door reads lists it may not as none). */
export const isSurfaceRefusal = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && Object.hasOwn(SURFACE_REFUSALS, code);
};

/** What the order page hears of its surface from Adminium's answers. */
export interface SurfaceEars {
  /** A request refused for the surface's own reason. */
  refused(gate: Gate): void;
}

/**
 * The order page's fetch, listening for what Adminium says of the surface: a refusal for the surface's own reason,
 * read from the answer itself (so it is heard whatever the client makes of a code it does not know). The answer goes
 * on to the client untouched.
 */
export function listenForSurface(base: typeof fetch, ears: SurfaceEars): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await base(input, init);
    try {
      if (res.status !== 401 && res.status !== 403) return res;
      const copy = typeof res.clone === "function" ? res.clone() : null;
      if (copy === null) return res;
      const body = (await copy.json()) as { error?: { code?: unknown } } | null;
      const code = body?.error?.code;
      const gate = typeof code === "string" && Object.hasOwn(SURFACE_REFUSALS, code) ? SURFACE_REFUSALS[code] : undefined;
      if (gate !== undefined) ears.refused(gate);
    } catch {
      // not an answer the page can read: the client says what it was
    }
    return res;
  }) as typeof fetch;
}

/**
 * The screens a gated order page still draws: the legal pages on every surface; and where the visitor may yet sign
 * in, the sign-in ("Find your order", which "Your orders" is for someone signed out).
 */
export const OPEN_PAST_GATE: Readonly<Record<Gate, readonly DinerView[]>> = {
  closed: ["legal"],
  "sign-in": ["legal", "find"],
  "not-member": ["legal", "find"],
};

/**
 * The screen the order page draws: the one asked for, or the gate's while the visitor may not see it. Behind the
 * sign-in gate that is the order page's own sign-in (with a word of why); behind the others, the gate's own screen.
 */
export function drawnView(view: DinerView, gate: Gate | null): DinerView {
  if (gate === null || OPEN_PAST_GATE[gate].includes(view)) return view;
  return gate === "sign-in" ? "find" : "gate";
}

/** The order page's way to another surface's address: the browser's own navigation (a test stands in for it). */
export const leaving = {
  to: (url: string): void => window.location.assign(url),
};

/**
 * Go to another customer surface's address (`home`, as Adminium refused a sign-in link or its code with it, having
 * spent nothing), with `path` after it (`c#<token>`, where the same link opens; `find`, where the same code is typed):
 * true when the page is leaving. An address the page cannot read, or the very place it already is, is stayed on. The
 * address is Adminium's own answer, never one typed or read from the page's address.
 */
export function leaveForHome(home: string | null | undefined, path = "", here: Pick<Location, "origin" | "pathname"> = window.location): boolean {
  if (typeof home !== "string" || home === "") return false;
  let url: URL;
  try {
    url = new URL(home);
  } catch {
    return false;
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username !== "" || url.password !== "") return false;
  const base = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  if (url.origin === here.origin && `${here.pathname}/`.startsWith(base)) return false;
  leaving.to(`${url.origin}${base}${path}`);
  return true;
}

// ── the gate the order page is behind now ───────────────────────────────────

let current: Gate | null = null;
const listeners = new Set<() => void>();

/** The gate the order page is behind, or null for none. */
export const gateNow = (): Gate | null => current;

/** Put the order page behind a gate (the config said so, or Adminium refused for the surface's reason), or take it away. */
export function setGate(gate: Gate | null): void {
  if (gate === current) return;
  current = gate;
  for (const listener of listeners) listener();
}

export const subscribeGate = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The gate, for the order page to draw again when it moves. */
export const useGate = (): Gate | null => useSyncExternalStore(subscribeGate, gateNow, gateNow);

/** The order page's ears: every refusal for the surface's reason moves the gate. Closed is the last word. */
export const EARS: SurfaceEars = {
  refused: (gate) => {
    if (current !== "closed") setGate(gate);
  },
};
