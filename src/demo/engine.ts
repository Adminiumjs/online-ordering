/**
 * THE DEMO'S ADMINIUM — what the server decides on every write, in memory.
 *
 * The website's demo has no server, so a write in the demo goes through this
 * instead of the APIs, and comes out as Adminium would have left it:
 *
 *   1. a pickup time judged by the slot limit: the opening hours of its day,
 *      the closures, the quarter-hour grid, what the slot already holds — and,
 *      for a diner only, the paused slots, the notice and how far ahead;
 *   2. a dish's portions judged for the pickup's day (none left, or fewer
 *      than asked, is sold out);
 *   3. an order with its lines and options: each dish and option one the
 *      diner may read, each option of the line's own dish, each group within
 *      its least and most, no more items than an online order holds;
 *   4. the prices copied from the menu, each line's options summed, the
 *      subtotal, tax and total worked out — and a total other than the one
 *      the diner was shown written nowhere;
 *   5. the states: one listed move at a time, a repeat refused with when and
 *      by whom it got there, a cancel only with its reason, a finished order
 *      locked with its lines; the moves the clock makes at closing;
 *   6. the stamps (when, and who), the running number, the order's own link;
 *   7. the emails the producers queue.
 *
 * Refusals carry the server's own status, code and params (`PUBLIC_SLOT_FULL`,
 * `PUBLIC_SOLD_OUT`, `PUBLIC_PRICE_CHANGED`, `STATE_UNCHANGED` …), so a screen
 * says the same words it would against Adminium. The rules are the manifest's
 * (`rules.ts`, written from it, and the sample loader's `RULES`), each held to
 * it by a test — the Undo, the moves at closing and the held emails included.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import { RULES, workOut } from "../data/sampleRows.ts";
import { ApiError, type DishState, type Id, type Row, type SlotCount, type SlotTime } from "../data/wire.ts";
import { addDays, daysBetween, hhmm, instantOf, minutesOf, toMs, venueDay, venueMinutes, weekdayOf, type Day } from "../lib/venueTime.ts";
import { MANIFEST_RULES } from "./rules.ts";
import type { Table, World } from "./world.ts";

/** Who is writing, and through which door — what the stamps and the moves read. */
export interface Writer {
  /** `public`: a diner's page; `staff`: a person in the kitchen; `automation`: the clock. */
  origin: "public" | "staff" | "automation";
  name: string | null;
  roles: readonly string[];
}

export const CLOCK: Writer = { origin: "automation", name: "Timed move", roles: [] };
/** What the manifest's automations write for an order to deliver, by what Deliveries says of its stop. */
const VANS: Writer = { origin: "automation", name: "Deliveries", roles: [] };
/** An order handed over: at the counter, or at the door. */
const handedOver = (order: Row) => order["status"] === "picked_up" || order["status"] === "delivered";


/** The limits as the manifest declares them: a pickup time's, and a dish's portions. */
const SLOT = MANIFEST_RULES.capacity.orders;
const PORTIONS = MANIFEST_RULES.capacity.order_items;
const COUNTED: readonly string[] = SLOT.countWhere.values;
type Entry = Record<string, unknown>;
const ENTRIES = MANIFEST_RULES.publicAccess as readonly Entry[];
/** The order page's create: how many lines it takes, how many options a line, how many items in all. */
const LINES = (ENTRIES.find((e) => e["table"] === "orders" && (e["methods"] as readonly string[]).includes("POST") && e["children"] !== undefined)!["children"] as Entry)["order_items"] as {
  min: number;
  max: number;
  sumMax: { max: { column: string } };
  children: { order_item_modifiers: { max: number } };
};
/** Below how many a dish's "N left" is said. */
const SHOW_LEFT = (ENTRIES.find((e) => e["table"] === "order_items" && e["kind"] === "availability")!["showLeft"] as { below: number }).below;
/** A line's quantity, as the column holds it. */
const QTY = MANIFEST_RULES.validation.order_items.qty as { min: number; max: number };
const iso = (ms: number) => new Date(ms).toISOString();
const empty = (value: unknown) => value === null || value === undefined || (typeof value === "string" && value.trim() === "");
const round2 = (n: number) => Math.round(n * 100) / 100;

type StampRule = { set: unknown; on: unknown };
type Trigger = "create" | { column: string; values: unknown[] } | { column: string; filled: true } | { columns: string[] };

export class Engine {
  readonly world: World;
  /** Whether a feature of the app is on: its add-ons attached (the demo card switches them). */
  featureOn: (feature: string) => boolean = () => true;
  constructor(world: World) {
    this.world = world;
  }

  get now(): number {
    return this.world.now;
  }

  private setting(column: string): unknown {
    return this.world.settings()[column];
  }
  private num(column: string): number {
    return Number(this.setting(column));
  }

  today(): Day {
    return venueDay(this.now, this.world.zone);
  }

  // ── the slot limit ─────────────────────────────────────────────────────────

  /** A day's opening, from the hours and the closures. */
  dayHours(day: Day): { open: boolean; opens: string; closes: string; closure: Row | null } {
    const hours = this.world.all("hours").find((h) => h["weekday"] === weekdayOf(day));
    const closure =
      this.world.all("closures").find((c) => c["active"] === true && String(c["from_date"]) <= day && day <= String(c["to_date"] ?? c["from_date"])) ?? null;
    return {
      open: hours !== undefined && hours["open"] === true && closure === null,
      opens: String(hours?.["opens"] ?? "00:00"),
      closes: String(hours?.["closes"] ?? "00:00"),
      closure,
    };
  }

  /** The pickup times of a day: from opening, every slot, the last one a slot before closing. */
  grid(day: Day): { time: string; at: number }[] {
    const h = this.dayHours(day);
    if (!h.open) return [];
    const step = this.num(SLOT.slotMinutes.column);
    const out: { time: string; at: number }[] = [];
    for (let m = minutesOf(h.opens); m <= minutesOf(h.closes) - step; m += step) out.push({ time: hhmm(m), at: instantOf(day, hhmm(m), this.world.zone) });
    return out;
  }

  /** How many orders a pickup time holds (one leaving it out). */
  taken(at: number, except?: Id): number {
    return this.world.where("orders", (o) => o.id !== except && COUNTED.includes(String(o["status"])) && toMs(String(o["pickup_at"])) === at).length;
  }

  pauseAt(at: number): Row | undefined {
    return this.world.all("slot_pauses").find((p) => p["active"] === true && toMs(String(p["slot_at"])) === at);
  }

  /** Whether a diner may still take a time: not past, with the notice given, inside the days ahead. */
  private takeable(at: number, day: Day): boolean {
    if (at < this.now) return false;
    if (this.now + this.num(SLOT.noticeMinutes.column) * 60_000 > at) return false;
    return daysBetween(this.today(), day) <= this.num(SLOT.windowDays.column);
  }

  /** `GET /public/availability/orders?date=`: each time of the day, free, full or paused. */
  slotAnswer(day: Day): SlotTime[] {
    const size = this.num(SLOT.perSlot.column);
    return this.grid(day).map(({ time, at }) => {
      if (this.pauseAt(at) !== undefined) return { time, state: "paused" };
      return { time, state: this.taken(at) + 1 <= size && this.takeable(at, day) ? "free" : "full" };
    });
  }

  /** The kitchen's counts: each slot of a day, what it holds, and its pause. */
  slotCounts(day: Day): SlotCount[] {
    const size = this.num(SLOT.perSlot.column);
    return this.grid(day).map(({ time, at }) => {
      const pause = this.pauseAt(at);
      return { time, at: iso(at), taken: this.taken(at), size, pause: pause === undefined ? null : { id: pause.id, by: (pause["paused_by"] as string | null) ?? null, at: (pause["paused_at"] as string | null) ?? null } };
    });
  }

  /**
   * A pickup time judged for a write: its day open, inside its hours, on the
   * grid, not past, inside the days ahead, with room — and, for a diner, not
   * paused and with the notice given. A diner hears the public API's refusal
   * (`{column, reason}`); the kitchen the data API's (`fields.pickup_at`, and
   * the limit's own `CAPACITY_FULL`).
   */
  judgeSlot(pickupAt: unknown, origin: Writer["origin"], except?: Id): void {
    const refuse = (code: "closed" | "out-of-hours" | "out-of-range" | "paused" | "required"): never => {
      // A diner's order with no pickup time at all is refused naming nothing: the page always sends one.
      if (origin === "public") throw code === "required" ? refusedWrite() : refusedValue("pickup_at", code);
      const reason = code === "required" ? undefined : `CAPACITY_${code.toUpperCase().replace(/-/g, "_")}`;
      throw new ApiError(422, "VALIDATION_FAILED", "Some values were refused.", { fields: { pickup_at: { code } }, ...(reason === undefined ? {} : { reason }) });
    };
    // An order holds a pickup time: none is priced without one.
    if (pickupAt === undefined || pickupAt === null || pickupAt === "") refuse("required");
    const at = toMs(String(pickupAt));
    if (Number.isNaN(at)) refuse("out-of-range");
    // In Adminium's order: a closed day, a time outside the day's hours (the close itself is inside them,
    // and no slot), off the grid, paused (a diner's), past, without the notice (a diner's), too far ahead.
    const day = venueDay(at, this.world.zone);
    const h = this.dayHours(day);
    if (h.closure !== null) refuse("closed");
    const minute = venueMinutes(at, this.world.zone);
    if (!h.open || minute < minutesOf(h.opens) || minute > minutesOf(h.closes)) refuse("out-of-hours");
    if (!this.grid(day).some((slot) => slot.at === at)) refuse("out-of-range");
    if (origin === "public" && this.pauseAt(at) !== undefined) refuse("paused");
    if (at < this.now) refuse("out-of-range");
    if (origin === "public" && this.now + this.num(SLOT.noticeMinutes.column) * 60_000 > at) refuse("out-of-range");
    if (daysBetween(this.today(), day) > this.num(SLOT.windowDays.column)) refuse("out-of-range");
    if (this.taken(at, except) + 1 > this.num(SLOT.perSlot.column)) {
      if (origin === "public") throw new ApiError(409, "PUBLIC_SLOT_FULL", "That time is full.", { column: "pickup_at" });
      throw new ApiError(409, "CAPACITY_FULL", "That time is full.", { column: "pickup_at", rule: 0, kind: "slot", pool: { key: iso(at), at: day }, left: 0 });
    }
  }

  // ── a dish's portions for a day ─────────────────────────────────────────────

  /** How many of a dish the orders of a day hold. */
  ordered(dishId: Id, day: Day, exceptOrder?: Id): number {
    let n = 0;
    for (const order of this.world.where("orders", (o) => o.id !== exceptOrder && COUNTED.includes(String(o["status"])))) {
      if (venueDay(String(order["pickup_at"]), this.world.zone) !== day) continue;
      for (const line of this.world.where("order_items", (l) => l["order_id"] === order.id && l["menu_item_id"] === dishId)) n += Number(line["qty"]);
    }
    return n;
  }

  /** A dish's portions on a day: its limit (none when it is set for another day) and what is left. */
  portions(dish: Row, day: Day, exceptOrder?: Id): { size: number | null; left: number | null } {
    const [portions, onDay] = [PORTIONS.size.column, PORTIONS.size.onDay];
    const size = dish[portions] === null || dish[portions] === undefined || dish[onDay] !== day ? null : Number(dish[portions]);
    return { size, left: size === null ? null : size - this.ordered(dish.id, day, exceptOrder) };
  }

  /** `GET /public/availability/order_items?date=&qty=`: each dish a diner may read, on sale or sold out. */
  dishAnswer(day: Day, qty = 1, readable: (dish: Row) => boolean): DishState[] {
    // A page may ask about no more than it is shown: "fewer than five left".
    const asked = Math.max(1, Math.min(qty, SHOW_LEFT));
    return this.world.where("menu_items", readable).map((dish) => {
      const { left } = this.portions(dish, day);
      const soldout = left !== null && left < asked;
      const shown = left !== null && left < SHOW_LEFT ? Math.max(0, left) : undefined;
      // Below five, how many are left is said — none left too.
      return { id: String(dish.id), state: soldout ? "soldout" : "on", ...(shown === undefined ? {} : { left: shown }) };
    });
  }

  // ── writing an order with its lines ─────────────────────────────────────────

  /**
   * An order and its lines and options, judged and worked out — written, or
   * (with `dry`) only quoted. The order row comes back with its figures, each
   * line with its own and its options.
   */
  orderTree(
    values: Record<string, unknown>,
    lines: { values: Record<string, unknown>; options: Record<string, unknown>[] }[],
    writer: Writer,
    opts: { dry: boolean; readableDish: (dish: Row) => boolean; readableOption: (option: Row) => boolean; except?: Id },
  ): { order: Record<string, unknown>; lines: { line: Record<string, unknown>; options: Record<string, unknown>[] }[] } {
    const pub = writer.origin === "public";
    // A diner's lines are held to the entry's 1 to 20; the kitchen's are not (a staff tree takes up to 200).
    const refused = (params: Record<string, unknown>) => treeRefused(params, writer.origin);
    if (pub && lines.length < LINES.min) throw refused({ child: "order_items", reason: "too-few" });
    if (lines.length > (pub ? LINES.max : 200)) throw refused({ child: "order_items", reason: "too-many" });
    const at = (i: number) => ({ child: "order_items", index: i, path: ["order_items", i] });
    const optionAt = (i: number, j: number) => ({ child: "order_item_modifiers", index: j, path: ["order_items", i, "order_item_modifiers", j] });

    // Each line: a dish the writer may read, a whole quantity of 1 to 20.
    const built = lines.map((line, i) => {
      const dish = this.world.get("menu_items", Number(line.values["menu_item_id"]));
      if (dish === undefined || !opts.readableDish(dish)) throw refused({ ...at(i), column: "menu_item_id", reason: "not-offered" });
      const qty = Number(line.values["qty"] ?? 1);
      if (!Number.isInteger(qty) || qty < QTY.min || qty > QTY.max) throw refused({ ...at(i), column: "qty", reason: qty < QTY.min ? "too-small" : "too-large" });
      if (line.options.length > LINES.children.order_item_modifiers.max) throw refused({ child: "order_item_modifiers", path: ["order_items", i, "order_item_modifiers"], reason: "too-many" });
      const options = line.options.map((option, j) => {
        const modifier = this.world.get("modifiers", Number(option["modifier_id"]));
        if (modifier === undefined || !opts.readableOption(modifier)) throw refused({ ...optionAt(i, j), column: "modifier_id", reason: "not-offered" });
        // An option of another dish is not one this line is offered.
        const group = this.world.get("modifier_groups", Number(modifier["group_id"]));
        if (group === undefined || group["item_id"] !== dish.id) throw refused({ ...optionAt(i, j), column: "modifier_id", reason: "not-offered" });
        return { modifier, group };
      });
      // Every group of the dish, chosen within its least and its most — judged on the line (an option twice counts twice).
      for (const group of this.world.where("modifier_groups", (g) => g["item_id"] === dish.id)) {
        const n = options.filter((o) => o.group.id === group.id).length;
        if (n < Number(group["min"] ?? 0) || n > Number(group["max"] ?? Infinity)) {
          throw refused({ ...at(i), reason: n < Number(group["min"] ?? 0) ? "too-few" : "too-many", group: group.id });
        }
      }
      return { dish, qty, note: line.values["note"] ?? null, options };
    });

    // No more items than an online order holds.
    const items = built.reduce((n, line) => n + line.qty, 0);
    if (items > this.num(LINES.sumMax.max.column)) throw refused({ child: "order_items", column: "qty", reason: "too-many" });

    // The pickup time — a quote too: an order is priced only on a time it could hold — then each dish's portions on its day.
    this.judgeSlot(values["pickup_at"], writer.origin, opts.except);
    const day = venueDay(String(values["pickup_at"]), this.world.zone);
    const wanted = new Map<Id, number>();
    built.forEach((line, i) => {
      wanted.set(line.dish.id, (wanted.get(line.dish.id) ?? 0) + line.qty);
      const { left } = this.portions(line.dish, day, opts.except);
      if (left !== null && wanted.get(line.dish.id)! > left) {
        // The line's link to what ran out; the kitchen hears the limit's own answer, naming the dish.
        if (pub) throw new ApiError(409, "PUBLIC_SOLD_OUT", "That is sold out.", { ...at(i), column: "menu_item_id" });
        throw new ApiError(409, "CAPACITY_FULL", "That is sold out.", { column: "menu_item_id", rule: 0, kind: "parent", row: i, pool: { key: String(line.dish.id), at: day }, left: Math.max(0, left) });
      }
    });

    // The figures, as the copies, the rollups and the formulas leave them.
    const lineRows = built.map((line, i) => {
      const optionRows = line.options.map(({ modifier }) => ({ modifier_id: modifier.id, name: modifier["name"], price_delta: Number(modifier["price_delta"]) }));
      const row: Record<string, unknown> = {
        position: i + 1,
        menu_item_id: line.dish.id,
        qty: line.qty,
        note: empty(line.note) ? null : line.note,
        name: line.dish["name"],
        unit_price: Number(line.dish["price"]),
        options_total: round2(optionRows.reduce((sum, o) => sum + o.price_delta, 0)),
      };
      settleFormulas("order_items", row);
      return { line: row, options: optionRows };
    });
    const order: Record<string, unknown> = {
      ...values,
      tax_rate: values["tax_rate"] ?? this.setting("tax_rate"),
      // How the order's prices are read, as the settings say when it is made (0, tax on top, where they say nothing).
      vat_in_prices: Number(this.setting("vat_in_prices") ?? 0) === 1 ? 1 : 0,
      item_count: items,
      subtotal: round2(lineRows.reduce((sum, l) => sum + Number(l.line["line_total"]), 0)),
    };
    // An order to deliver takes its area's fee, least and way, read here and never sent; and says when it is at the door.
    order["way"] ??= "pickup";
    order["door_way"] = Number(this.setting("door_way") ?? 0);
    order["fee_taxed"] = Number(this.setting("fee_taxed") ?? 1) === 0 ? 0 : 1;
    const area = empty(order["area_id"]) ? undefined : this.world.get("delivery_areas", Number(order["area_id"]));
    for (const copy of RULES.copies) if (copy.table === "orders" && copy.via === "area_id") order[copy.column] = area?.[copy.from] ?? null;
    settleFormulas("orders", order);
    for (const condition of MANIFEST_RULES.states.orders.create.requires.where) {
      if (meets(condition, order)) continue;
      if (pub) throw refusedWrite();
      throw new ApiError(409, "STATE_CREATE_REFUSED", "Its delivery is not whole.", { column: "status", requires: condition.column });
    }
    return { order, lines: lineRows };
  }

  /** Writes a judged order and its rows; stamps, number and emails as a create leaves them. */
  writeOrder(tree: ReturnType<Engine["orderTree"]>, writer: Writer, extra: Record<string, unknown> = {}): { order: Row; lines: (Row & { options: Row[] })[] } {
    const values: Record<string, unknown> = {
      status: "placed",
      channel: "online",
      link_stopped: false,
      ...tree.order,
      ...extra,
      number_seq: this.world.nextNumber("orders", "number_seq"),
    };
    values["number"] = String(values["number_seq"]);
    // What a review of it is about: the kitchen's one settings row, as the column's default fills it.
    values["venue_id"] ??= this.world.settings().id;
    Object.assign(values, this.stampsFor("orders", null, values, writer));
    // Worked out again over the stamps (whether it may be asked for a review reads when it was made, and how).
    settleFormulas("orders", values);
    const order = this.world.insert("orders", values);
    const lines = tree.lines.map(({ line, options }) => {
      const written = this.world.insert("order_items", { ...line, order_id: order.id });
      const optionRows = options.map((o) => this.world.insert("order_item_modifiers", { ...o, order_item_id: written.id }));
      return Object.assign(written, { options: optionRows });
    });
    this.produce("orders", null, order);
    return { order, lines };
  }

  // ── the states of an order ──────────────────────────────────────────────────

  /**
   * A change of an order: a move by its listed moves, strict — a move to the
   * state it holds is refused, naming when and by whom it got there — and
   * nothing but its exceptions once it is finished. A move marked `undo` is
   * made only by a write naming the state it saw, within its time, and
   * empties the stamps marked `clearOnBack` of the state it leaves.
   */
  /** Set by whoever keeps the demo's gift cards: called once an order is cancelled, whoever cancelled it. */
  onCancelled: ((id: Id) => void) | null = null;

  updateOrder(id: Id, values: Record<string, unknown>, writer: Writer, opts: { from?: string } = {}): Row {
    const stored = this.world.get("orders", id);
    if (stored === undefined) throw new ApiError(404, "NOT_FOUND", "No such order.");
    const before = { ...stored };
    const states = MANIFEST_RULES.states.orders;
    const was = String(stored["status"]);
    const to = values["status"] === undefined ? was : String(values["status"]);
    const lock = states.lock.when as readonly string[];
    if (to === was && values["status"] !== undefined) {
      // Once means once: the stamps of the move into this state say when, and who.
      const stamped = was === "delivered" ? "picked_up" : was;
      const at = stored[`${stamped}_at`] ?? null;
      const by = stored[`${stamped}_by`] ?? null;
      throw new ApiError(409, "STATE_UNCHANGED", `Already ${was}.`, { column: "status", state: was, at, by });
    }
    if (to !== was) {
      if (opts.from !== undefined && opts.from !== was) throw new ApiError(409, "STATE_MOVE_REFUSED", `It is ${was} now.`, { column: "status", from: was, to, named: opts.from });
      const listed = ((states.moves as Record<string, readonly unknown[]>)[was] ?? []).find((m) => (typeof m === "string" ? m : (m as { to: string }).to) === to) as
        | string
        | {
            to: string;
            roles?: readonly string[];
            undo?: true;
            clears?: readonly string[];
            requires?: { where?: readonly { column: string; isNull?: boolean; eq?: unknown }[]; time?: { before?: { column: string; plus?: { minutes?: number } } } };
          }
        | undefined;
      if (listed === undefined) throw new ApiError(409, "STATE_MOVE_REFUSED", `No move from ${was} to ${to}.`, { column: "status", from: was, to });
      const move = typeof listed === "object" ? listed : { to };
      if (move.roles !== undefined && writer.origin !== "automation" && !writer.roles.some((r) => move.roles!.includes(r))) {
        // The roles by their slugs, as the installed app names them.
        throw new ApiError(409, "STATE_MOVE_REFUSED", `Not yours to move from ${was} to ${to}.`, { column: "status", from: was, to, roles: move.roles.map((r) => `ordering-${r}`) });
      }
      // An undo only from the state the screen showed.
      if (move.undo === true && opts.from === undefined) throw new ApiError(409, "STATE_MOVE_REFUSED", "Name the state it was in.", { column: "status", from: was, to, undo: true });
      // What an undo empties is emptied: a value sent for one is refused, never written.
      const valued = (move.undo === true ? (move.clears ?? []) : []).find((c) => c in values && !empty(values[c]));
      if (valued !== undefined) throw new ApiError(409, "STATE_MOVE_REFUSED", `Back to ${to} with ${valued} emptied.`, { column: "status", from: was, to, clears: valued });
      // Out of a finished state only the move itself opens the lock: its state, and what it empties.
      if (lock.includes(was)) {
        const opened = ["status", ...((states.lock.except ?? []) as readonly string[]), ...(move.undo === true ? (move.clears ?? []) : [])];
        const locked = Object.keys(values).find((c) => !opened.includes(c));
        if (locked !== undefined) throw new ApiError(409, "RECORD_LOCKED", "A finished order does not change.", { column: locked, state: was });
      }
      // What it waits for, judged on the row as it stands.
      const until = move.requires?.time?.before;
      if (until !== undefined) {
        const base = stored[until.column];
        const by = empty(base) ? null : toMs(String(base)) + (until.plus?.minutes ?? 0) * 60_000;
        if (by === null || this.now >= by) {
          throw new ApiError(409, "STATE_MOVE_REFUSED", "Too late to take it back.", { column: "status", from: was, to, requires: "time", bound: "before", ...(by === null ? {} : { at: iso(by) }) });
        }
      }
      const after: Record<string, unknown> = { ...stored, ...values };
      // What Adminium works out is judged as the save would leave it (whether "Paid by" agrees with what a gift card paid).
      settleFormulas("orders", after);
      for (const condition of move.requires?.where ?? []) {
        if (!meets(condition, after)) {
          throw new ApiError(409, "STATE_MOVE_REFUSED", `A move to ${to} needs ${condition.column}.`, { column: "status", from: was, to, requires: condition.column });
        }
      }
    } else if (lock.includes(was)) {
      const except = (states.lock.except ?? []) as readonly string[];
      const locked = Object.keys(values).filter((c) => !except.includes(c));
      if (locked.length > 0) throw new ApiError(409, "RECORD_LOCKED", "A finished order does not change.", { column: locked[0], state: was });
    }
    let change: Record<string, unknown> = { ...values };
    const listedTo = ((states.moves as Record<string, readonly unknown[]>)[was] ?? []).find((m) => typeof m === "object" && (m as { to: string }).to === to) as { undo?: true; clears?: readonly string[] } | undefined;
    const backward = to !== was && listedTo?.undo === true;
    if (backward) {
      // The stamps of the state it leaves are emptied; those of the state it returns to keep what they had.
      const rules = (MANIFEST_RULES.stamps as Record<string, Record<string, StampRule & { clearOnBack?: true }>>)["orders"] ?? {};
      for (const [column, rule] of Object.entries(rules)) {
        const on = (Array.isArray(rule.on) ? rule.on : [rule.on]) as Trigger[];
        const watches = (state: string) => on.some((t) => typeof t === "object" && "values" in t && t.column === "status" && t.values.includes(state));
        if (rule.clearOnBack === true && watches(was) && !watches(to)) change[column] = null;
      }
      for (const column of listedTo?.clears ?? []) change[column] = null;
    }
    // A backward move never stamps the state it returns to again.
    if (!backward) change = { ...change, ...this.stampsFor("orders", stored, { ...stored, ...change }, writer) };
    let row = this.world.update("orders", id, change);
    if (to !== was) {
      // What the counter took with this move, and what of it may be handed back.
      settleFormulas("orders", row);
      row["rest_left"] = round2(Number(row["rest_taken"] ?? 0) - Number(row["rest_back"] ?? 0));
    }
    // Cancelled: what gift cards paid goes back to them, as the order's reversed payments do on a real Adminium.
    if (to === "cancelled" && was !== "cancelled" && this.onCancelled !== null) {
      this.onCancelled(id);
      row = this.world.get("orders", id) ?? row;
    }
    if (to !== was) this.vans(before, row);
    if (to !== was) this.produce("orders", before, row);
    return row;
  }

  // ── the kitchen's own vans ──────────────────────────────────────────────────

  /** Whether Deliveries is there: the demo's order page and kitchen show delivery only then. */
  vansOn: () => boolean = () => false;

  /** The stop of an order to deliver, as the postings make it and take it back (`manifest/delivery.ts`). */
  private vans(before: Row, row: Row): void {
    if (row["way"] !== "delivery" || !this.vansOn()) return;
    const [from, to] = [String(before["status"]), String(row["status"])];
    if (to === "ready" && from !== "on_way") Object.assign(row, { delivery_state: "waiting", delivery_stage: 1, van_receipt: 1, delivery_note: null, delivery_ended_at: null, window_from: null, window_to: null });
    else if (["preparing", "cancelled", "not_collected"].includes(to) && ["ready", "on_way"].includes(from)) Object.assign(row, { delivery_state: "withdrawn", delivery_stage: 0, van_receipt: null });
  }

  /**
   * What Deliveries would say of an order's stop next, and what the manifest's automations make of it: on a round,
   * on its way (the order moves), handed over (it moves, where it is known how it was paid), or not.
   */
  vanSays(id: Id, state: "planned" | "on_way" | "delivered" | "failed", note: string | null = null): Row {
    const stage = { planned: 2, on_way: 3, delivered: 4, failed: 5 }[state];
    const window = state === "planned" || state === "on_way" ? { window_from: iso(this.now + 10 * 60_000), window_to: iso(this.now + 40 * 60_000) } : {};
    const row = this.world.update("orders", id, { delivery_state: state, delivery_stage: stage, delivery_note: note, ...window, ...(stage > 3 ? { delivery_ended_at: iso(this.now) } : {}) });
    if (state === "on_way" && row["status"] === "ready") return this.updateOrder(id, { status: "on_way" }, VANS);
    const paid = ([, { paid_method: "online" }, { paid_method: "gift_card" }, { paid_method: "mixed", rest_paid_by: "cash" }, { paid_method: "mixed", rest_paid_by: "card" }, { paid_method: "cash" }, { paid_method: "card" }] as const)[Number(row["door_as"] ?? 0)];
    if (state === "delivered" && paid !== undefined && !handedOver(row)) return this.updateOrder(id, { status: "delivered", ...paid }, VANS);
    return row;
  }

  /**
   * The moves the clock makes: at closing, a ready order not collected; half
   * an hour on, an unfinished one cancelled; and an order still waiting for
   * its payment past the kitchen's hold, cancelled unpaid. (The demo's
   * payments land at once, so none is ever on its way when the hold ends.)
   */
  runTimed(): Row[] {
    const moved: Row[] = [];
    for (const order of this.world.all("orders")) {
      const status = String(order["status"]);
      const day = venueDay(String(order["pickup_at"]), this.world.zone);
      const h = this.dayHours(day);
      // A closed day ends at midnight.
      const closes = h.open || h.closure === null ? instantOf(day, h.closes, this.world.zone) : instantOf(addDays(day, 1), "00:00", this.world.zone);
      type Timed = { from: string; to: string; at: { column: string; time?: unknown; plus?: { minutes?: number | { column: string } } }; set?: Record<string, unknown> };
      for (const timed of MANIFEST_RULES.states.orders.timed as readonly Timed[]) {
        if (timed.from !== status) continue;
        const plus = timed.at.plus?.minutes;
        const minutes = typeof plus === "object" ? this.num(plus.column) : (plus ?? 0);
        // A moment of the row itself (when it was placed), or the day's closing.
        const base = timed.at.time === undefined ? (empty(order[timed.at.column]) ? null : toMs(String(order[timed.at.column]))) : closes;
        // Nobody was to collect an order to deliver: closing leaves it for a person to decide.
        if (timed.to === "not_collected" && order["way"] === "delivery") continue;
        if (base !== null && this.now >= base + minutes * 60_000) moved.push(this.updateOrder(order.id, { status: timed.to, ...timed.set }, CLOCK));
      }
    }
    this.sendDue();
    return moved;
  }

  // ── stamps ─────────────────────────────────────────────────────────────────

  /** The stamps a write fires: on create, or when a watched column changes. */
  stampsFor(table: Table, stored: Row | null, after: Record<string, unknown>, writer: Writer): Record<string, unknown> {
    const rules = ((MANIFEST_RULES.stamps as Record<string, Record<string, StampRule>>)[table] ?? {}) as Record<string, StampRule>;
    const out: Record<string, unknown> = {};
    for (const [column, rule] of Object.entries(rules)) {
      const triggers = (Array.isArray(rule.on) ? rule.on : [rule.on]) as Trigger[];
      const fires = triggers.some((trigger) => {
        if (trigger === "create") return stored === null;
        if ("columns" in trigger) return stored === null || trigger.columns.some((c) => after[c] !== stored[c]);
        if ("filled" in trigger) return empty(stored?.[trigger.column]) && !empty(after[trigger.column]);
        const changed = stored === null || after[trigger.column] !== stored[trigger.column];
        return changed && trigger.values.includes(after[trigger.column]);
      });
      if (fires) out[column] = this.stampValue(rule.set, after, writer);
    }
    return out;
  }

  private stampValue(set: unknown, row: Record<string, unknown>, writer: Writer): unknown {
    if (set === "now") return iso(this.now);
    if (set === "today") return this.today();
    // A public write never stamps a person: a browser key is nobody.
    if (set === "user-name") return writer.origin === "public" ? null : writer.name;
    const object = set as Record<string, Record<string, unknown>>;
    // One value for a diner's page, another for staff: a word of its own ("phone"), or who they are (`user-name`).
    if (object["byOrigin"] !== undefined) {
      if (writer.origin === "public") return object["byOrigin"]["public"];
      const staff = object["byOrigin"]["staff"];
      return staff === undefined || staff === "user-name" ? writer.name : staff;
    }
    if (set !== null && typeof (set as { copy?: unknown }).copy === "string") return row[(set as { copy: string }).copy] ?? null;
    if (object["moment"] !== undefined) {
      const moment = object["moment"] as { column: string; plus?: { days?: number } };
      const base = row[moment.column];
      return empty(base) ? null : iso(toMs(String(base)) + (moment.plus?.days ?? 0) * 86_400_000);
    }
    return null;
  }

  // ── emails ────────────────────────────────────────────────────────────────

  /** Queues what the producers queue for a write (a create when `before` is null). */
  produce(table: Table, before: Row | null, after: Row): void {
    // A row the sample added is sample data: no email is ever about it. The demo's kitchen is its sample, though,
    // and the board shows how a ready text went: those it plays as Juniper's own provider would send them.
    const sample = this.world.isSample(table, after.id);
    for (const producer of MANIFEST_RULES.producers as readonly Record<string, unknown>[]) {
      if (sample && !isText(String(producer["kind"]))) continue;
      const source = (producer["onCreate"] ?? producer["onChange"]) as { table: string; via?: string; column?: string; to?: unknown; where?: { column: string; eq: unknown } };
      if (source.table !== table) continue;
      if (producer["onCreate"] !== undefined && before !== null) continue;
      if (producer["onChange"] !== undefined && (before === null || before[source.column!] === after[source.column!] || after[source.column!] !== source.to)) continue;
      if (source.where !== undefined && after[source.where.column] !== source.where.eq) continue;
      // A gate names a setting, a feature or both; each it names must hold.
      const gate = producer["gate"] as { setting?: { column: string }; feature?: string } | undefined;
      if (gate?.setting !== undefined && this.setting(gate.setting.column) !== true) continue;
      if (gate?.feature !== undefined && !this.featureOn(gate.feature)) continue;
      const kind = String(producer["kind"]);
      const link = String(producer["link"]);
      // The row the message is about: this one, or (a child's, `via`) the order its link names.
      const about = source.via === undefined ? after : this.world.get("orders", Number(after[source.via]));
      if (about === undefined) continue;
      const aboutTable = source.via === undefined ? table : "orders";
      // One per row — or, with `repeatBy`, one per value of that column (a receipt per hand-over).
      const repeatBy = producer["repeatBy"] as string | undefined;
      const repeatKey = repeatBy === undefined || empty(about[repeatBy]) ? null : String(about[repeatBy]);
      const sent = (m: Row) => m["kind"] === kind && m[link] === about.id && m["status"] !== "skipped" && (repeatBy === undefined || m["repeat_key"] === repeatKey);
      if (this.world.where("messages", sent).length > 0) continue;
      const recipient = producer["recipient"] as { column: string } | undefined;
      const customer = aboutTable === "orders" && !empty(about["customer_id"]) ? this.world.get("customers", Number(about["customer_id"])) : undefined;
      // A text goes to the mobile typed on the order (`textPhone`), the number the diner's yes was given for; else their account's.
      const text = isText(kind);
      const to = text ? (empty(about["phone"]) ? customer?.["phone"] : about["phone"]) : recipient !== undefined ? about[recipient.column] : (customer?.["email"] ?? about["email"]);
      const hold = typeof producer["holdSeconds"] === "number" ? producer["holdSeconds"] * 1000 : 0;
      const message = this.world.insert("messages", {
        kind,
        status: empty(to) ? "skipped" : "queued",
        to_address: empty(to) ? null : to,
        language: about["language"] ?? null,
        order_id: aboutTable === "orders" ? about.id : null,
        enquiry_id: aboutTable === "enquiries" ? about.id : null,
        customer_id: customer?.id ?? null,
        due: iso(this.now + hold),
        created_at: iso(this.now),
        sent_at: null,
        // A text with no number to go to says so, as Adminium's sentence and code do.
        error: empty(to) && text ? "No mobile number on file" : null,
        skip_reason: empty(to) && !text ? "no-longer-needed" : null,
        text_reason: text ? (empty(to) ? "no-number" : null) : null,
        repeat_key: repeatKey,
      });
      if (text && !empty(to) && hold > 0) this.onHeldText?.(message.id, hold);
    }
    this.sendDue();
  }

  /**
   * The demo's clock stands still until its card moves it, so a text held for
   * the Undo would wait for ever: the browser's demo settles one when its wait
   * is over in real time (`settleText`). Tests leave it unset.
   */
  onHeldText: ((id: Id, ms: number) => void) | undefined;

  /** A held text whose wait is over: dropped if its "ready" was taken back, else sent by the demo's provider. */
  settleText(id: Id): void {
    const message = this.world.get("messages", id);
    if (message === undefined || message["status"] !== "queued") return;
    const order = message["order_id"] === null ? undefined : this.world.get("orders", Number(message["order_id"]));
    const producer = (MANIFEST_RULES.producers as readonly Record<string, unknown>[]).find((p) => p["kind"] === message["kind"]);
    const drop = order === undefined ? undefined : ((producer?.["dropWhen"] ?? []) as readonly DropWhen[]).find((d) => dropHolds(d, order));
    if (drop !== undefined) this.world.update("messages", id, { status: "skipped", skip_reason: drop.reason, text_reason: drop.reason });
    else this.world.update("messages", id, { status: "sent", sent_at: iso(this.now), text_reason: "sent" });
  }

  /** Sends what has come due; a waiting message whose row meets its producer's `dropWhen` is dropped. */
  sendDue(): void {
    for (const message of this.world.where("messages", (m) => m["status"] === "queued")) {
      const order = message["order_id"] === null ? undefined : this.world.get("orders", Number(message["order_id"]));
      const producer = (MANIFEST_RULES.producers as readonly Record<string, unknown>[]).find((p) => p["kind"] === message["kind"]);
      const drops = (producer?.["dropWhen"] ?? []) as readonly DropWhen[];
      const drop = order === undefined ? undefined : drops.find((d) => dropHolds(d, order));
      const text = isText(String(message["kind"]));
      if (drop !== undefined) {
        this.world.update("messages", message.id, { status: "skipped", skip_reason: drop.reason, ...(text ? { text_reason: drop.reason } : {}) });
        continue;
      }
      if (toMs(String(message["due"])) <= this.now) this.world.update("messages", message.id, { status: "sent", sent_at: iso(this.now), ...(text ? { text_reason: "sent" } : {}) });
    }
  }

  /**
   * Money paid online given back, as Adminium sends it back for a refund row
   * of the kitchen's: the row written (by a person, or by Adminium itself for
   * a cancellation), the payment's kept part and the order's figures lowered,
   * the refund's email queued. The demo's payment service answers at once.
   */
  refundOnline(paymentId: Id, amount: number, how: { automatic: boolean; reason: string | null; by: string | null }): Row {
    const payment = this.world.get("payments", paymentId);
    if (payment === undefined || payment["method"] !== "online") throw new ApiError(404, "NOT_FOUND", "No such payment.");
    const kept = Number(payment["kept"] ?? payment["amount"] ?? 0);
    if (amount <= 0 || amount > kept + 0.0001) throw new ApiError(409, "BALANCE_EXCEEDED", "More than is left.", { column: "may_return" });
    const at = iso(this.now);
    const row = this.world.insert("payment_refunds", {
      payment_id: paymentId,
      order_id: payment["order_id"],
      client_key: null,
      method: "online",
      amount,
      reason: how.reason,
      made_at: at,
      made_by: how.by,
      automatic: how.automatic,
      refund_state: "done",
      provider_ref: `demo_re_${String(paymentId)}_${String(this.now)}`,
      counted: amount,
    });
    const returned = round2(Number(payment["returned"] ?? 0) + amount);
    this.world.update("payments", paymentId, { returned, kept: round2(Number(payment["amount"] ?? 0) - returned) });
    const order = this.world.get("orders", Number(payment["order_id"]));
    if (order !== undefined) {
      this.world.update("orders", order.id, {
        paid: round2(Math.max(0, Number(order["paid"] ?? 0) - amount)),
        online_paid: round2(Math.max(0, Number(order["online_paid"] ?? 0) - amount)),
        online_refunded: round2(Number(order["online_refunded"] ?? 0) + amount),
        ...(handedOver(order) ? { refunded_after: round2(Number(order["refunded_after"] ?? 0) + amount) } : {}),
      });
      settleFormulas("orders", order);
    }
    this.produce("payment_refunds", null, row);
    return row;
  }

  /** Money the counter took, handed back: written down with the order alone, never more than is left of it. */
  giveBack(orderId: Id, method: "cash" | "card", amount: number, reason: string, by: string): Row {
    const order = this.world.get("orders", orderId);
    if (order === undefined) throw new ApiError(404, "NOT_FOUND", "No such order.");
    const left = round2(Number(order["rest_taken"] ?? 0) - Number(order["rest_back"] ?? 0));
    if (amount > left) throw new ApiError(409, "BALANCE_EXCEEDED", "More than the counter took.", { column: "rest_left" });
    const row = this.world.insert("payment_refunds", { payment_id: null, order_id: orderId, method, amount, reason, made_at: iso(this.now), made_by: by, automatic: false, refund_state: null, provider_ref: null, counted: amount, picked_at: order["picked_up_at"], after_pickup: 0, at_counter: amount });
    this.world.update("orders", orderId, { rest_back: round2(Number(order["rest_back"] ?? 0) + amount), rest_left: round2(left - amount) });
    settleFormulas("orders", order);
    return row;
  }

  /**
   * A paid order just cancelled: refunded by itself while the kitchen's
   * switch is on and the cancel was the diner's own, the clock's, or made by
   * someone who may refund. Otherwise the money waits as "Refund owed".
   */
  refundCancelled(id: Id, by: "customer" | "system" | "refund-right" | "other"): void {
    if (by === "other" || this.setting("auto_refund") === false) return;
    for (const payment of this.world.where("payments", (p) => p["order_id"] === id && p["method"] === "online")) {
      const kept = Number(payment["kept"] ?? 0);
      if (kept > 0) this.refundOnline(payment.id, kept, { automatic: true, reason: null, by: null });
    }
  }

  /** Every figure of a changed order, again (a line added or changed by staff). */
  settleOrder(id: Id): void {
    const order = this.world.get("orders", id)!;
    const lines = this.world.where("order_items", (l) => l["order_id"] === id);
    for (const line of lines) {
      const options = this.world.where("order_item_modifiers", (o) => o["order_item_id"] === line.id);
      line["options_total"] = round2(options.reduce((sum, o) => sum + Number(o["price_delta"]), 0));
      settleFormulas("order_items", line);
    }
    order["item_count"] = lines.reduce((n, l) => n + Number(l["qty"]), 0);
    order["subtotal"] = round2(lines.reduce((sum, l) => sum + Number(l["line_total"]), 0));
    settleFormulas("orders", order);
  }

  /** Minutes after the kitchen's midnight, now. */
  minutesNow(): number {
    return venueMinutes(this.now, this.world.zone);
  }
}

/** Whether an outbox kind is sent as a text (`outbox.channels`). */
const isText = (kind: string): boolean => (MANIFEST_RULES.channels as Record<string, string>)[kind] === "sms";

type DropWhen = { column: string; in?: readonly unknown[]; eq?: unknown; isNull?: boolean; gte?: number; lte?: number; reason: string };

/** Whether a row meets a producer's `dropWhen` condition, as the outbox judges it. */
function dropHolds(d: DropWhen, row: Row): boolean {
  const value = row[d.column];
  if (d.in !== undefined) return d.in.includes(value);
  if (d.eq !== undefined) return value === d.eq || (typeof d.eq === "number" && Number(value) === d.eq && !empty(value));
  if (d.isNull !== undefined) return empty(value) === d.isNull;
  if (d.gte !== undefined) return !empty(value) && Number(value) >= d.gte;
  if (d.lte !== undefined) return !empty(value) && Number(value) <= d.lte;
  return false;
}

/** Whether a row meets a move's or a create's condition. */
function meets(condition: { column: string; isNull?: boolean; eq?: unknown }, row: Record<string, unknown>): boolean {
  const value = row[condition.column];
  if (condition.isNull !== undefined) return empty(value) === condition.isNull;
  return typeof condition.eq === "number" ? Number(value) === condition.eq : value === condition.eq;
}

/** A table's formulas, worked out over the row in the order they read each other. */
export function settleFormulas(table: string, row: Record<string, unknown>): void {
  const own = RULES.formulas.filter((f) => f.table === table);
  for (let pass = 0; pass < own.length; pass += 1) {
    for (const formula of own) row[formula.column] = workOut(formula.expr, row, typeof formula.scale === "number" ? formula.scale : 2);
  }
}

/** A diner's value refused: which column, and why (the public API names no reason for a missing or not plain-text value). */
export function refusedValue(column: string, reason?: string): ApiError {
  return new ApiError(400, "PUBLIC_WRITE_REFUSED", `${column}: ${reason ?? "refused"}`, reason === undefined ? { column } : { column, reason });
}

/** A value a diner may not write at all: refused, naming nothing. */
export function refusedWrite(): ApiError {
  return new ApiError(400, "PUBLIC_WRITE_REFUSED", "That cannot be written here.");
}

/**
 * A row of an order's tree refused: its list, its place, and why — as the
 * public API says it to a diner, and as the data API says it to the kitchen
 * (422, the column's code under `fields`; the list and place as the
 * kitchen's door reads them back from the data API's relation and row).
 */
export function treeRefused(params: Record<string, unknown>, origin: Writer["origin"] = "public"): ApiError {
  if (origin === "public") return new ApiError(400, "PUBLIC_WRITE_REFUSED", `refused: ${String(params["reason"])}`, params);
  const column = typeof params["column"] === "string" ? params["column"] : "order_items";
  return new ApiError(422, "VALIDATION_FAILED", "Some values were refused.", { fields: { [column]: { code: params["reason"] } }, ...params });
}
