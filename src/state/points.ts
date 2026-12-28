/**
 * A guest's points on the order page: the kitchen's program (read with the
 * page, where Offers & gift cards keeps one), the signed-in guest's own
 * balance, months, rewards and entries, and what they press — join, swap,
 * undo, leave.
 *
 * A press counts once: its key goes with it, and what came of it is read from
 * the points themselves, never from the answer. So a lost answer, or one sent
 * twice, never tells a guest it failed when it did not.
 */
import { create } from "zustand";

import { brings, keptAfterLeaving, type HeldReward, type MyPoints, type PointsAct, type PointsProgram, type PointsReward } from "../data/points.ts";
import { sources } from "../data/sources.ts";
import { isApiError } from "../data/wire.ts";
import { useAccount } from "./account.ts";
import { applyReward, forgetReward, mintKey } from "./diner.ts";

/** What is asked before it is done: a swap (`use`: straight onto the order at checkout), an undo, leaving. */
export type PointsAsk = { kind: "swap"; reward: PointsReward; use: boolean } | { kind: "undo"; held: HeldReward } | { kind: "leave" };
export type PointsDone = "joined" | "swapped" | "undone" | "left" | "leftKept";

interface PointsState {
  program: PointsProgram | null;
  /** The signed-in guest's own; null until read, and for nobody signed in. */
  mine: MyPoints | null;
  ask: PointsAsk | null;
  /** What is open beside the card: every point, or the program's terms. */
  open: "entries" | "terms" | null;
  busy: boolean;
  failed: boolean;
  done: PointsDone | null;
}

export const usePoints = create<PointsState>(() => ({ program: null, mine: null, ask: null, open: null, busy: false, failed: false, done: null }));

const get = usePoints.getState;
const set = usePoints.setState;
const port = () => sources().diner;

/** The kitchen's program, and the guest's own points where somebody is signed in already. Never throws. */
export async function readProgram(): Promise<void> {
  programAt = sources().clock.now();
  const program = await port().pointsProgram().catch(() => null);
  set({ program });
  await readMyPoints();
}

/** The program again, once what the page shows of it is a few minutes old: an owner may have changed the rate since. */
const PROGRAM_GOOD_MS = 5 * 60_000;
let programAt = 0;
export async function refreshProgram(): Promise<void> {
  const now = sources().clock.now();
  if (get().program === null || Math.abs(now - programAt) < PROGRAM_GOOD_MS) return;
  programAt = now;
  const program = await port().pointsProgram().catch(() => null);
  if (program !== null) set({ program });
}

/** The rate an order goes with: what the page shows, for Offers & gift cards to hold to the rates it had then. */
export function shownRate(): Record<string, string> {
  const program = get().program;
  const rules = program?.rated === true ? program.rules : undefined;
  return rules === undefined ? {} : { points_by: rules.by, points_each: String(rules.each), points_from: String(rules.from) };
}

/** The signed-in guest's points, again. True when they were read. */
export async function readMyPoints(): Promise<boolean> {
  const { program } = get();
  if (program === null || useAccount.getState().person === null) {
    set({ mine: null });
    return false;
  }
  try {
    const mine = await port().myPoints(program, sources().clock.now());
    set({ mine });
    forgetReward(mine.held.map((one) => one.id));
    return true;
  } catch {
    // Not read: what was shown stays; a session that ended is said by the orders' own read.
    return false;
  }
}

/** Nobody is signed in any more: their points leave the page with them, and a reward leaves the order. */
export function forgetPoints(): void {
  set({ mine: null, ask: null, open: null, busy: false, failed: false, done: null });
  forgetReward();
}

export function askPoints(ask: PointsAsk | null): void {
  if (!get().busy) set({ ask, failed: false });
}
export function openPoints(open: PointsState["open"]): void {
  set({ open });
}

const DONE: Record<PointsAct["kind"], PointsDone> = { join: "joined", swap: "swapped", undo: "undone", leave: "left" };

/** Whether what was pressed is so now, as the points say it. */
function came(act: PointsAct, before: MyPoints | null, now: MyPoints | null): boolean {
  if (act.kind === "join") return now?.member != null;
  if (act.kind === "leave") return now !== null && now.member === null;
  const had = new Set((before?.held ?? []).map((one) => one.id));
  if (act.kind === "swap") return (now?.held ?? []).some((one) => !had.has(one.id));
  return now !== null && !now.held.some((one) => one.id === act.voucher);
}

/** Does what the guest pressed, once, and reads what came of it. True when it did. */
export async function doPoints(act: PointsAct): Promise<boolean> {
  if (get().busy) return false;
  set({ busy: true, failed: false, done: null });
  const before = get().mine;
  const key = mintKey();
  try {
    await port().pointsAct(act, key);
  } catch (error) {
    // No answer: the same press again, by its key, counts once whatever came of the first.
    if (!isApiError(error) || error.status === 0 || error.status >= 500) await port().pointsAct(act, key).catch(() => undefined);
  }
  const read = await readMyPoints();
  const did = read && came(act, before, get().mine);
  set({ busy: false, failed: !did, ...(did ? { done: act.kind === "leave" && keptAfterLeaving(before, sources().clock.now()) !== null ? "leftKept" : DONE[act.kind], ask: null } : {}) });
  return did;
}

/** The answer to what was asked: a swap at checkout goes straight onto the order. */
export async function answerAsk(): Promise<boolean> {
  const { ask, mine } = get();
  if (ask === null) return false;
  const had = new Set((mine?.held ?? []).map((one) => one.id));
  const did = await doPoints(ask.kind === "swap" ? { kind: "swap", reward: ask.reward.id } : ask.kind === "undo" ? { kind: "undo", voucher: ask.held.id } : { kind: "leave" });
  if (!did || ask.kind !== "swap" || !ask.use) return did;
  const made = get().mine?.held.find((one) => !had.has(one.id));
  // Its own line there says it, the balance and all.
  set({ done: null });
  if (made !== undefined) await applyReward(made);
  return did;
}

/** What a guest can get with what they have now, and what comes next: the figures the page shows, all from the balance. */
export function standing(mine: MyPoints, program: PointsProgram): { points: number; open: number; best: PointsReward | null; next: PointsReward | null } {
  const balance = mine.member?.balance ?? 0;
  const here = program.rewards.filter((one) => one.here);
  const reach = here.filter((one) => one.points <= balance);
  return {
    // Below nothing (a refund took back more than was left) the guest reads nothing, and how much is still open.
    points: Math.max(0, balance),
    open: Math.max(0, -balance),
    best: reach.at(-1) ?? null,
    next: here.find((one) => one.points > balance) ?? null,
  };
}

/** The reward to offer at checkout for points not swapped yet: money off, the most the balance and the order allow. */
export function offerFor(mine: MyPoints, program: PointsProgram, net: number): PointsReward | null {
  const balance = mine.member?.balance ?? 0;
  return program.rewards.filter((one) => one.here && one.worth === "amount" && one.points <= balance && one.minSpend <= net).at(-1) ?? null;
}

/** What this order brings, or 0: only for a member, on their own address. */
export function orderBrings(mine: MyPoints | null, program: PointsProgram | null, net: number, email: string, person: string | null): number {
  if (program === null || mine?.member == null || person === null) return 0;
  const typed = email.trim().toLowerCase();
  return typed !== "" && typed !== person.trim().toLowerCase() ? 0 : brings(program.rules, net);
}
