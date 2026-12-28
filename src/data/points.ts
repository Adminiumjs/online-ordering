/**
 * A guest's points, as Offers & gift cards keeps them for every app on the
 * server: what each side of this app reads of them, in the app's own shapes.
 *
 * Offers keeps the balance, the levels, the rewards and every entry; nothing
 * here works a balance out. The program's rules are read from Offers itself,
 * by the kitchen's screens and by the order page. An Offers from before it
 * showed them to a page has them read from the row a manager's screens keep of
 * them (`points_rules`); that row also says whether the Offers in use knows
 * points at all, which an order asks before it hands anything over.
 */
import type { Id, Row } from "./wire.ts";

/** The app's key, as Offers names the app a reward is for and an entry came from. */
export const POINTS_APP = "ordering";

/** How the program counts, while it is on. */
export interface PointsRules {
  by: "money" | "order";
  each: number;
  /** An order below this brings nothing. */
  from: number;
  months: number;
  warnDays: number;
  terms: string | null;
}
export interface PointsLevel {
  id: string;
  name: string;
  from: number;
}
export interface PointsReward {
  id: string;
  name: string;
  points: number;
  worth: "amount" | "thing";
  value: number | null;
  minSpend: number;
  notAlone: boolean;
  days: number;
  /** Swapped here; false for one good only in another app of the business (the till). */
  here: boolean;
}
/** What the order page shows of the program to anyone. */
export interface PointsProgram {
  rules: PointsRules;
  /** Whether an order may carry the rate it was shown at: Offers takes it, and this install has the place for it. */
  rated?: boolean;
  levels: PointsLevel[];
  rewards: PointsReward[];
}
/** A reward the guest swapped points for and has not used. */
export interface HeldReward {
  id: string;
  name: string;
  points: number;
  minSpend: number;
  /** The first and the last day it is good, `YYYY-MM-DD`; null for none. */
  since: string | null;
  until: string | null;
  here: boolean;
}
export interface PointsMonth {
  id: string;
  endsOn: string | null;
  points: number;
}
export interface PointsEntry {
  id: string;
  at: string;
  kind: string;
  points: number;
  label: string | null;
  app: string | null;
  /** What the owner wrote for the guest; undefined where Offers is too old to say. */
  said?: string | null;
}
/** A signed-in guest's own points; `member` null for somebody who has not joined. */
export interface MyPoints {
  member: { balance: number; ever: number; level: string | null } | null;
  months: PointsMonth[];
  entries: PointsEntry[];
  held: HeldReward[];
}
/** What the kitchen sees of the guest of an order. */
export interface GuestPoints {
  name: string | null;
  balance: number;
  level: string | null;
}
/** What a guest does with their points: each a yes of their own, pressed on the order page. */
export type PointsAct = { kind: "join"; name: string | null; language: string } | { kind: "swap"; reward: string } | { kind: "undo"; voucher: string } | { kind: "leave" };

const num = (value: unknown, none = 0): number => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? none : Number(value));
const text = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : String(value));
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1" || value === "true";
const day = (value: unknown): string | null => text(value)?.slice(0, 10) ?? null;
const forHere = (app: unknown): boolean => text(app) === null || text(app) === POINTS_APP;

/** Whether the Offers in use keeps points, as a manager's screens found it. */
export const pointsKnown = (row: Row | undefined): boolean => row !== undefined && num(row["points_on"]) === 1;

/** The rules, from the row a manager's screens keep; null while points are off. */
export function rulesOf(row: Row | undefined): PointsRules | null {
  if (row === undefined || !pointsKnown(row) || text(row["points_each"]) === null) return null;
  return ofRow(row);
}
/** The rules, from Offers' own settings as it shows them to a page. */
export const settingsRulesOf = (row: Row | undefined): PointsRules | null => (row !== undefined && row["points_state"] === "on" ? ofRow(row) : null);

function ofRow(row: Row): PointsRules {
  return { by: row["points_by"] === "order" ? "order" : "money", each: num(row["points_each"], 1), from: num(row["points_from"]), months: num(row["points_months"], 36), warnDays: num(row["points_warn_days"], 30), terms: text(row["points_terms"]) };
}

export const levelsOf = (rows: readonly Row[]): PointsLevel[] => rows.map((row) => ({ id: String(row.id), name: String(row["name"] ?? ""), from: num(row["from_points"]) })).sort((a, b) => a.from - b.from);

export const rewardsOf = (rows: readonly Row[]): PointsReward[] =>
  rows
    .map((row) => ({
      id: String(row.id),
      name: String(row["name"] ?? ""),
      points: num(row["points"]),
      worth: row["worth"] === "thing" ? ("thing" as const) : ("amount" as const),
      value: text(row["value"]) === null ? null : num(row["value"]),
      minSpend: num(row["min_spend"]),
      notAlone: yes(row["not_alone"]),
      days: num(row["valid_days"], 30),
      here: forHere(row["app"]),
    }))
    .sort((a, b) => a.points - b.points || a.name.localeCompare(b.name));

export function myPointsOf(rows: { members: readonly Row[]; lots: readonly Row[]; entries: readonly Row[]; vouchers: readonly Row[] }, program: Pick<PointsProgram, "levels" | "rewards">, today: string): MyPoints {
  const row = rows.members.find((one) => one["state"] !== "left");
  const member = row === undefined ? null : { balance: num(row["balance"]), ever: num(row["ever"]), level: program.levels.find((level) => level.id === String(row["level_id"] ?? ""))?.name ?? null };
  return {
    member,
    months: rows.lots
      .filter((lot) => lot["state"] !== "ended" && num(lot["points_left"]) > 0)
      .map((lot) => ({ id: String(lot.id), endsOn: day(lot["ends_on"]), points: num(lot["points_left"]) }))
      .sort((a, b) => (a.endsOn ?? "9").localeCompare(b.endsOn ?? "9")),
    entries: rows.entries
      .filter((entry) => num(entry["points"]) !== 0)
      .map((entry) => ({ id: String(entry.id), at: String(entry["at"] ?? ""), kind: String(entry["kind"] ?? ""), points: num(entry["points"]), label: text(entry["source_label"]), app: text(entry["app"]), ...("said" in entry ? { said: text(entry["said"]) } : {}) }))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || Number(b.id) - Number(a.id)),
    held: rows.vouchers
      // A voucher points paid for, with a use left: the figure of uses is empty until the first one is taken.
      .filter((voucher) => num(voucher["points_spent"]) > 0 && num(voucher["uses_left"] ?? voucher["uses_total"], 1) > 0 && (day(voucher["expires_on"]) ?? today) >= today)
      .map((voucher) => {
        const name = String(voucher["public_name"] ?? "");
        const points = num(voucher["points_spent"]);
        // A voucher does not say which app it is for: the reward it was swapped for does, while it is offered.
        const from = program.rewards.find((reward) => reward.name === name && reward.points === points);
        return { id: String(voucher.id), name, points, minSpend: num(voucher["min_spend"]), since: day(voucher["usable_from"]), until: day(voucher["expires_on"]), here: from?.here ?? true };
      })
      .sort((a, b) => (a.until ?? "9").localeCompare(b.until ?? "9") || Number(a.id) - Number(b.id)),
  };
}

/** What an order whose dishes come to `net` brings once it is picked up: Offers' own sum, for the line that says so. */
export function brings(rules: PointsRules, net: number): number {
  if (net <= 0 || net < rules.from) return 0;
  return Math.max(0, Math.floor((rules.by === "order" ? rules.each : net * rules.each) + 1e-9));
}

/** What a held reward is typed as in an order's codes: its number, never a code anyone could use. */
export const heldCode = (voucher: string): string => `held:${voucher}`;

/** An address as points are kept by it. */
export const pointsAddress = (email: unknown): string | null => {
  const clean = String(email ?? "").trim().toLowerCase();
  return clean === "" ? null : clean;
};

/** How long Offers keeps the address of somebody who swapped points: what they bought with it may still come back. */
const SWAPPED_DAYS = 60;
/**
 * What Offers keeps of a guest's address after they leave: a year where points are owed, 60 days where points were
 * swapped for a reward in the last 60 (undone or not); null for nothing, as before the version that also tells them the
 * reason of a change (`said`). `now` is the server's.
 */
export function keptAfterLeaving(mine: MyPoints | null, now: number): "year" | "days" | null {
  if (mine === null || !mine.entries.some((one) => one.said !== undefined)) return null;
  if ((mine.member?.balance ?? 0) < 0) return "year";
  return mine.entries.some((one) => one.kind === "swap" && now - Date.parse(one.at) <= SWAPPED_DAYS * 86_400_000) ? "days" : null;
}

/** Where points of another app of the business came from, as words of this one. */
const PLACES = { pos: "points.at.pos", bookings: "points.at.bookings", "ecommerce-shop": "points.at.shop" } as const;
export type PlaceWord = (typeof PLACES)[keyof typeof PLACES] | "points.at.elsewhere";
/** What stands beside a line of points: the reason the owner wrote, the order here, the reward, or the place elsewhere. */
export function beside(one: PointsEntry): { said: string } | { order: string } | { reward: string } | { place: PlaceWord } | null {
  if (one.said !== undefined && one.said !== null) return { said: one.said };
  if (one.kind === "swap" || one.kind === "undo") return one.label === null || /^\d+$/.test(one.label) ? null : { reward: one.label };
  if (one.kind !== "earn" && one.kind !== "return") return null;
  if (one.app === POINTS_APP) return one.label === null ? null : { order: one.label };
  return one.app === null ? null : { place: PLACES[one.app as keyof typeof PLACES] ?? "points.at.elsewhere" };
}

/**
 * Whether this Offers takes the rate an order was placed at; an earlier one refuses a posting that names it. Told by the
 * table it keeps its changes of rate in, which every role's screen hears of, never by a version's number.
 */
export const takesRate = (offers: { tables?: Record<string, string> } | undefined): boolean => offers?.tables?.["points_rate_changes"] !== undefined;

/**
 * The app's own row, from Offers' settings: whether the Offers in use keeps points (`points_on`, whatever they are
 * switched to: Offers itself gives none while they are off), whether it takes the rate of an order
 * (`points_rated`), and the rules for a page an older Offers does not show them.
 * All empty where Offers is not attached, is switched off or keeps no points yet.
 */
export function carriedRules(settings: Row | null, rated = false): Record<string, unknown> {
  const on = settings !== null && settings["points_state"] === "on";
  const of = (column: string): unknown => (on ? (settings[column] ?? null) : null);
  const known = settings !== null && text(settings["points_state"]) !== null;
  return { points_on: known ? 1 : null, points_rated: known && rated ? 1 : null, points_by: of("points_by"), points_each: on ? (of("points_each") ?? 1) : null, points_from: of("points_from"), points_months: of("points_months"), points_warn_days: of("points_warn_days"), points_terms: of("points_terms") };
}

/** The columns of it that differ, of those the row has (an install from before one of them has no place for it), whatever each engine spells a number as; null when the row says it already. */
export function toCarry(kept: Row | undefined, wanted: Record<string, unknown>): Record<string, unknown> | null {
  const plain = (value: unknown): string => (value === null || value === undefined || value === "" ? "" : Number.isFinite(Number(value)) ? String(Number(value)) : String(value));
  const moved = Object.entries(wanted).filter(([column, value]) => (kept === undefined ? column !== "points_rated" : column in kept) && plain(kept?.[column]) !== plain(value));
  return moved.length === 0 ? null : Object.fromEntries(moved);
}

/** The members to ask after one: the row a member was joined into, or nobody. */
export const nextOf = (row: Row): Id | null => {
  const into = row["merged_into"];
  return into === null || into === undefined || String(into) === String(row.id) ? null : (Number(into) as Id);
};
export const standsFor = (row: Row): boolean => row["state"] !== "left" && !yes(row["forgotten"]);
