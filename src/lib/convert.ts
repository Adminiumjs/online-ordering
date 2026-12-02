/**
 * Converting the menu's prices to prices with VAT inside (product research,
 * not legal advice), worked out exactly, with no rate to
 * pick: each price gets the tax rate the kitchen already adds on top
 * (`settings.tax_rate`), so a diner pays to the cent what they paid before.
 *
 *   - A plan lists every price on the menu (every dish, on or off, sold online
 *     or only at the till; every option with an extra charge): its row, what it
 *     is now and what it becomes, and the rate. Kept on the settings row
 *     (`vat_convert`) while the conversion runs.
 *   - Each new price is the old one × (100 + rate) ÷ 100, rounded half away
 *     from nothing to the currency's smallest unit, in whole numbers (no
 *     floating point touches a price): a dish costs what it cost before with
 *     its tax on top. An order of several prices may differ by a cent a
 *     price (the tax was rounded once on the order, now once on each price),
 *     and a code or an offer for a fixed amount keeps its amount.
 *   - Once done, the settings row keeps that it was (`{v: 1, done, rate}`), so
 *     the kitchen screen never offers to convert the prices a second time.
 *   - A conversion stopped half way is finished from the plan: a price already
 *     at its new figure is done, one still at its old figure is written, and
 *     one changed by hand since is left as it is (and said).
 */
import type { Menu } from "../data/ports.ts";
import type { Row } from "../data/wire.ts";

export interface PlanLine {
  table: "menu_items" | "modifiers";
  id: number;
  column: "price" | "price_delta";
  /** The dish, as the kitchen calls it; and for an option's extra charge, the option. */
  name: string;
  option?: string;
  /** What it was and what it becomes, in the currency's own places ("12.50" → "13.53"). */
  from: string;
  to: string;
}

export interface Plan {
  v: 1;
  /** The rate every line was converted with, in percent, as the settings kept it ("8.25"). */
  rate: string;
  lines: PlanLine[];
}

/** The currency's places: 2 for most, 0 for the yen, 3 for the dinar. */
export function minorDigits(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** A decimal as whole units of `digits` places ("12.5", 2 → 1250), or null for no number. Never through floating point. */
export function toMinor(value: unknown, digits: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const text = typeof value === "number" ? value.toFixed(Math.max(digits, 6)) : String(value).trim();
  const m = /^(-?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (m === null || (m[2] === "" && (m[3] ?? "") === "")) return null;
  const frac = (m[3] ?? "").padEnd(digits + 1, "0");
  let whole = Number(`${m[2] === "" ? "0" : m[2]!}${frac.slice(0, digits)}`);
  // A longer decimal than the places (a float spelled out): rounded half away from nothing.
  if (Number(frac[digits]) >= 5) whole += 1;
  return m[1] === "-" ? -whole : whole;
}

/** Whole units back to a decimal in the currency's places (1353, 2 → "13.53"). */
export function fromMinor(units: number, digits: number): string {
  const sign = units < 0 ? "-" : "";
  const abs = String(Math.abs(units)).padStart(digits + 1, "0");
  return digits === 0 ? `${sign}${abs}` : `${sign}${abs.slice(0, -digits)}.${abs.slice(-digits)}`;
}

/** A price with the rate (in thousandths of a percent) added: × (100 + rate) ÷ 100, rounded half away from nothing. */
export function withVat(units: number, rateMilli: number): number {
  const base = 100_000;
  const num = Math.abs(units) * (base + rateMilli);
  let q = Math.floor(num / base);
  if ((num - q * base) * 2 >= base) q += 1;
  return units < 0 ? -q : q;
}

/** Every price on the menu, what it is and what it becomes at `rate`: dishes first, then options with an extra charge. */
export function buildPlan(menu: Menu, rate: unknown, currency: string): Plan {
  const digits = minorDigits(currency);
  const milli = toMinor(rate, 3) ?? 0;
  const lines: PlanLine[] = [];
  const dishName = new Map(menu.items.map((d) => [Number(d.id), String(d["name"] ?? "")]));
  const groupDish = new Map(menu.groups.map((g) => [Number(g.id), Number(g["item_id"])]));
  const line = (row: Row, table: PlanLine["table"], column: PlanLine["column"], name: string, option?: string) => {
    const now = toMinor(row[column], digits);
    if (now === null || now === 0) return;
    lines.push({ table, id: Number(row.id), column, name, ...(option === undefined ? {} : { option }), from: fromMinor(now, digits), to: fromMinor(withVat(now, milli), digits) });
  };
  for (const dish of menu.items) line(dish, "menu_items", "price", String(dish["name"] ?? ""));
  for (const option of menu.options) {
    const dish = dishName.get(groupDish.get(Number(option["group_id"])) ?? -1) ?? "";
    line(option, "modifiers", "price_delta", dish, String(option["name"] ?? ""));
  }
  return { v: 1, rate: fromMinor(milli, 3), lines };
}

/** The plan as the settings row keeps it. */
export const planText = (plan: Plan): string => JSON.stringify(plan);

/** The plan the settings row keeps, or none (empty, or not a plan: nothing is converted from a value it cannot read). */
export function readPlan(value: unknown): Plan | null {
  if (value === null || value === undefined || value === "") return null;
  try {
    const plan = (typeof value === "string" ? JSON.parse(value) : value) as Partial<Plan>;
    if (plan.v !== 1 || !Array.isArray(plan.lines) || typeof plan.rate !== "string") return null;
    const ok = plan.lines.every((l) => (l.table === "menu_items" || l.table === "modifiers") && typeof l.id === "number" && (l.column === "price" || l.column === "price_delta") && typeof l.from === "string" && typeof l.to === "string" && typeof l.name === "string" && (l.option === undefined || typeof l.option === "string"));
    return ok ? (plan as Plan) : null;
  } catch {
    return null;
  }
}

/** What the settings row keeps once a conversion is done: when, and at which rate. Never read as a plan. */
export const doneText = (rate: string, at: string): string => JSON.stringify({ v: 1, done: at, rate });

/** Whether the menu's prices were converted already: the settings row keeps the mark of a finished conversion. */
export function converted(value: unknown): boolean {
  if (typeof value !== "string" || value === "") return false;
  try {
    const mark = JSON.parse(value) as { v?: unknown; done?: unknown };
    return mark.v === 1 && typeof mark.done === "string";
  } catch {
    return false;
  }
}

/** Where a line stands against its row now: already converted, still to write, or changed by hand since (left as it is). */
export function stepOf(line: PlanLine, now: unknown, digits: number): "done" | "todo" | "changed" {
  const value = toMinor(now, digits);
  if (value === toMinor(line.to, digits)) return "done";
  if (value === toMinor(line.from, digits)) return "todo";
  return "changed";
}

/** A row's value for a plan line, from the menu as it reads now; undefined for a row gone since. */
export function nowOf(menu: Menu, line: PlanLine): unknown {
  const rows = line.table === "menu_items" ? menu.items : menu.options;
  return rows.find((r) => Number(r.id) === line.id)?.[line.column];
}
