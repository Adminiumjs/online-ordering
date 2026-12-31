/**
 * The kitchen's door into a real Adminium: the data API as the person signed
 * in to it, the way the dashboard reads it — the app served by Adminium at
 * `/apps/ordering/staff/`, riding that person's session, their roles and
 * limits holding every read and write.
 *
 * Everything the kitchen needs to start is in the staff `surface-config.json`:
 * the connection, the tables' real names, the kitchen's zone and money, who is
 * signed in and the roles they hold, the add-ons attached. A kitchen person
 * may not read the dashboard's own routes, so nothing here asks them.
 *
 * Every figure is Adminium's: a phone order's price is its dry run, what a
 * slot or a dish holds the limit's own counts. A move is a change of
 * `status`, judged by the table's states; the status the screen saw goes with
 * it, so an order that moved on since is refused rather than moved twice. A
 * phone order's save carries the price the screen showed and a retry key.
 *
 * Each engine spells a moment and a yes/no its own way (SQLite: the server's
 * wall time with no zone, and 0 or 1); every row is read back here as the
 * screens expect it, an ISO instant and a boolean.
 */
import type { LegalNeedsFacts } from "@adminiumjs/legal-kit";

import type { CounterWay, KitchenPayments, KitchenPerson, KitchenPort, Menu, OrderWithLines, PaidBy, ReviewChange, ReviewSettings, SkinPackage } from "./ports.ts";
import { SessionPortError, type SessionTransport } from "@adminiumjs/app-kit/staff";
import { deleteReview, readHolds, type RvHold, type RvReason } from "../reviews-module/index.ts";
import type { StaffConfig } from "../staffConnection.ts";
import { MOMENTS, YES_NO, yesNo } from "./columnKinds.ts";
import { carriedRules, levelsOf, nextOf, pointsAddress, standsFor, takesRate, toCarry, type GuestPoints } from "./points.ts";
import { INVENTORY_FROM, olderThan } from "../lib/addOnFloors.ts";
import { addDays, instantOf, zoneOffsetMs, type Day } from "../lib/venueTime.ts";
import { ApiError, isApiError, type CardPayment, type Id, type KitchenStock, type LiveFrame, type OrderBody, type OrderReply, type QuoteReply, type Row, type SlotCount, type TreeRow } from "./wire.ts";

/** The app's key: its roles are named `ordering-<role>`, its tables `ordering_<table>` when the server does not say. */
const APP_KEY = "ordering";
const PAGE = 200;
/** The dishes' table as Inventory's links name it, and how many dishes one question may ask about. */
const STOCK_TABLE = "ordering:menu_items";
const WORDS_PAGE = 60;

type Table =
  | "settings" | "menu_categories" | "menu_items" | "modifier_groups" | "modifiers" | "hours" | "closures" | "slot_pauses"
  | "orders" | "order_items" | "order_item_modifiers" | "payments" | "payment_refunds" | "messages" | "points_rules" | "delivery_areas";

/** The tables whose changes the kitchen hears: every one it reads (a channel it may not read refuses the whole stream). */
const LIVE: readonly Table[] = ["orders", "order_items", "order_item_modifiers", "slot_pauses", "menu_items", "modifiers", "modifier_groups", "menu_categories", "settings", "hours", "closures", "payment_refunds", "messages", "delivery_areas"];

/** The outbox kind the board reads: the ready text, for the orders whose diner asked for one. */
const READY_TEXT = "order-ready-text";

/** The transport's refusal as the screens read one: its status, its code, what it said beside. */
function asApiError(error: unknown): unknown {
  if (error instanceof SessionPortError) {
    const details = error.details !== null && typeof error.details === "object" && !Array.isArray(error.details) ? (error.details as Record<string, unknown>) : {};
    return new ApiError(error.status, error.code, error.message, details);
  }
  return error;
}

const byPosition = (a: Row, b: Row) => Number(a["position"] ?? 0) - Number(b["position"] ?? 0) || Number(a.id) - Number(b.id);
const q = (value: unknown) => encodeURIComponent(JSON.stringify(value));

/**
 * A moment as SQLite hands it back — the server's wall time, `2026-07-28
 * 18:40:00[.123]`, no zone — as the instant it is, in ISO; any other spelling
 * (an ISO instant, a Date's JSON) as it came.
 */
export function momentOf(value: unknown, serverZone: string): unknown {
  if (typeof value !== "string") return value;
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?$/.exec(value);
  if (m === null) return value;
  const [y, mo, d, h, mi, s = "0", frac = "0"] = m.slice(1).map((part) => part ?? "0") as string[];
  const wall = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s), Number(frac.padEnd(3, "0").slice(0, 3)));
  const first = wall - zoneOffsetMs(serverZone, wall);
  const instant = wall - zoneOffsetMs(serverZone, first);
  return new Date(instant).toISOString();
}

/** A yes/no as MySQL or SQLite hands it back (0, 1, "1"), as a boolean. */

export interface KitchenDoorOptions {
  /** The live stream's connection: `EventSource` in a browser, a stand-in in a test. */
  stream?: (url: string) => EventSourceLike;
  /** Where signing in goes. */
  leave?: (url: string) => void;
  /** The staff config read again: whether this screen is still signed in. */
  reload?: () => Promise<StaffConfig | null>;
}

/** `EventSource.CLOSED`: the browser will not try again by itself. */
const CLOSED = 2;

export interface EventSourceLike {
  /** 0 connecting, 1 open, 2 closed for good. */
  readonly readyState?: number;
  onopen: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  addEventListener(type: string, listener: (event: { data: string }) => void): void;
  close(): void;
}

export class AdminiumKitchen implements KitchenPort {
  private readonly t: SessionTransport;
  private readonly cfg: StaffConfig;
  /** The add-ons as the config read last says them: Offers may be attached, or switched off, while a tablet stays open. */
  private addOns: StaffConfig["addOns"];
  private readonly opts: KitchenDoorOptions;
  private settingsId: Id | null = null;
  private dishIds: Id[] | null = null;

  constructor(transport: SessionTransport, config: StaffConfig, options: KitchenDoorOptions = {}) {
    this.t = transport;
    this.cfg = config;
    this.addOns = config.addOns;
    this.opts = options;
  }

  // ── the wire ──────────────────────────────────────────────────────────────

  /** The kitchen's zone: the connection's, else UTC — the zone the server works the kitchen's days in. */
  private get zone(): string {
    return this.cfg.timezone ?? "UTC";
  }
  /** The zone a moment without one is spelled in: the server's own. */
  private get serverZone(): string {
    return this.cfg.serverTimezone ?? "UTC";
  }
  private real(table: Table): string {
    return this.cfg.tables[table] ?? `${APP_KEY}_${table}`;
  }
  private async path(table: Table, rest = ""): Promise<string> {
    const conn = this.cfg.connectionId ?? (await this.t.connection());
    return `/api/v1/data/${encodeURIComponent(conn)}/${encodeURIComponent(this.real(table))}${rest}`;
  }
  /** A row as every screen reads it: moments in ISO, yes/no as booleans. */
  private row(table: Table, row: Row): Row {
    const out: Row = { ...row };
    for (const column of MOMENTS[table] ?? []) if (column in out) out[column] = momentOf(out[column], this.serverZone);
    for (const column of YES_NO[table] ?? []) if (column in out) out[column] = yesNo(out[column]);
    return out;
  }
  /** Whether this person's staff config says they may read a table (a config that says nothing: yes). */
  private mayRead(table: Table): boolean {
    return this.cfg.access === null || this.cfg.access.tables[table]?.includes("read") === true;
  }
  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw await this.refusal(asApiError(error));
    }
  }
  private async list(table: Table, query: { where?: unknown; order?: string } = {}): Promise<Row[]> {
    const rows: Row[] = [];
    const extra = `${query.where === undefined ? "" : `&where=${q(query.where)}`}${query.order === undefined ? "" : `&order=${encodeURIComponent(query.order)}`}`;
    for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
      const got = await this.t.get<{ data: Row[] }>(await this.path(table, `?limit=${String(PAGE)}&offset=${String(offset)}${extra}`));
      rows.push(...got.data.map((r) => this.row(table, r)));
      if (got.data.length < PAGE) break;
    }
    return rows;
  }
  /** Rows whose column is one of many values, a page of values at a time. */
  private async listIn(table: Table, column: string, values: readonly unknown[], order?: string): Promise<Row[]> {
    const rows: Row[] = [];
    for (let i = 0; i < values.length; i += PAGE) {
      rows.push(...(await this.list(table, { where: { column, op: "in", value: values.slice(i, i + PAGE) }, ...(order === undefined ? {} : { order }) })));
    }
    return rows;
  }
  private async one(table: Table, id: Id): Promise<Row> {
    return this.row(table, (await this.t.get<{ data: Row }>(await this.path(table, `/${encodeURIComponent(String(id))}`))).data);
  }
  private async create(table: Table, values: Record<string, unknown>): Promise<Row> {
    return this.row(table, (await this.t.mutate<{ data: Row }>(await this.path(table), "POST", { values })).data);
  }
  private async change(table: Table, id: Id, values: Record<string, unknown>, from?: string): Promise<Row> {
    const body = from === undefined ? { values } : { values, from };
    return this.row(table, (await this.t.mutate<{ data: Row }>(await this.path(table, `/${encodeURIComponent(String(id))}`), "PATCH", body)).data);
  }

  /**
   * A refusal as the screens read it. The data API names a refused row of a
   * write's tree by the relation it came in on and its place (`relation`,
   * `row`, and `under` for a row below a row); the screens read the list
   * and place by name (`path: ["order_items", 1, "order_item_modifiers", 0]`).
   */
  private async refusal(error: unknown): Promise<unknown> {
    if (!(error instanceof ApiError) || typeof error.params["relation"] !== "string") return error;
    const [lines, options] = await Promise.all([this.t.relation(this.real("order_items"), "order_id"), this.t.relation(this.real("order_item_modifiers"), "order_item_id")]);
    const relation = error.params["relation"];
    const row = error.params["row"];
    const under = error.params["under"] as { relation?: unknown; row?: unknown } | undefined;
    let place: Record<string, unknown> = {};
    if (relation === lines && typeof row === "number") place = { child: "order_items", index: row, path: ["order_items", row] };
    if (relation === options && typeof row === "number" && under?.relation === lines && typeof under.row === "number") {
      place = { child: "order_item_modifiers", index: row, path: ["order_items", under.row, "order_item_modifiers", row] };
    }
    return new ApiError(error.status, error.code, error.message, { ...error.params, ...place });
  }

  // ── who, and the kitchen ──────────────────────────────────────────────────

  /** The person from a staff config: their name, and the app's roles they hold (a manager is anyone who may change the hours). */
  private personOf(cfg: StaffConfig): KitchenPerson {
    const prefix = `${APP_KEY}-`;
    const roles = (cfg.access?.roles ?? []).map((r) => r.slug).filter((slug) => slug.startsWith(prefix)).map((slug) => slug.slice(prefix.length));
    if (!roles.includes("manager") && cfg.access?.tables["hours"]?.includes("update") === true) roles.push("manager");
    return { name: cfg.user?.name ?? "", roles };
  }

  async me(): Promise<KitchenPerson> {
    // Asked every minute: the config read again says whether this screen is still signed in.
    const cfg = this.opts.reload === undefined ? this.cfg : await this.opts.reload();
    if (cfg === null || cfg.user === null) throw new ApiError(401, "UNAUTHENTICATED", "Sign in again.");
    this.addOns = cfg.addOns;
    return this.personOf(cfg);
  }

  async config(): Promise<{ timezone: string | null; currency: string | null; zoneSet: boolean }> {
    // The transport takes the session's write token here: a move made before any read still goes.
    await this.t.port.config();
    return { timezone: this.zone, currency: this.cfg.currency, zoneSet: this.cfg.timezone !== null && this.cfg.timezoneSource !== "host" && this.cfg.timezoneSource !== "fallback" };
  }

  settings(): Promise<Row> {
    return this.run(async () => {
      const row = (await this.list("settings"))[0];
      if (row === undefined) throw new ApiError(404, "NOT_FOUND", "The kitchen has no settings row.");
      this.settingsId = row.id;
      return row;
    });
  }

  hours(): Promise<Row[]> {
    return this.run(() => this.list("hours"));
  }

  closures(): Promise<Row[]> {
    return this.run(() => this.list("closures"));
  }

  menu(): Promise<Menu & { all: true }> {
    return this.run(async () => {
      const [categories, items, groups, options] = await Promise.all(
        (["menu_categories", "menu_items", "modifier_groups", "modifiers"] as const).map((table) => this.list(table, { order: "position.asc,id.asc" })),
      );
      this.dishIds = items!.map((d) => d.id);
      return { categories: categories!.sort(byPosition), items: items!.sort(byPosition), groups: groups!.sort(byPosition), options: options!.sort(byPosition), all: true as const };
    });
  }

  // ── the orders ────────────────────────────────────────────────────────────

  private async withLines(orders: Row[]): Promise<OrderWithLines[]> {
    const lines = await this.listIn("order_items", "order_id", orders.map((o) => o.id), "position.asc");
    const options = await this.listIn("order_item_modifiers", "order_item_id", lines.map((l) => l.id));
    // What gift cards and online payments paid: read only for the orders that say something was paid (or ever paid online).
    const carded = orders.filter((o) => Number(o["paid"] ?? 0) > 0 || Number(o["online_taken"] ?? 0) > 0).map((o) => o.id);
    const payments = carded.length === 0 ? [] : await this.listIn("payments", "order_id", carded, "made_at.asc");
    // …and what went back of them, or of what the counter took.
    const given = orders.filter((o) => Number(o["rest_back"] ?? 0) > 0 || carded.includes(o.id)).map((o) => o.id);
    const refunds = given.length === 0 ? [] : await this.listIn("payment_refunds", "order_id", given, "made_at.asc").catch(() => [] as Row[]);
    // …and how each ready text went, for the orders whose diner asked for one. A role that may not read the outbox sees none.
    const texting = orders.filter((o) => yesNo(o["texts_ok"]) === true && o["status"] !== "placed" && o["status"] !== "paying").map((o) => o.id);
    const readable = this.mayRead("messages");
    const texts = texting.length === 0 || !readable ? [] : ((await this.listIn("messages", "order_id", texting).catch(() => null)) ?? null)?.filter((m) => m["kind"] === READY_TEXT) ?? null;
    return orders.map((order) => ({
      order,
      payments: payments.filter((p) => p["order_id"] === order.id),
      refunds: refunds.filter((r) => r["order_id"] === order.id),
      // Unread (a role without the outbox, or a read that failed): the board says nothing of the text.
      ...(!readable || texts === null ? {} : { texts: texts.filter((m) => m["order_id"] === order.id) }),
      lines: lines
        .filter((l) => l["order_id"] === order.id)
        .sort(byPosition)
        .map((line) => Object.assign(line, { options: options.filter((o) => o["order_item_id"] === line.id) })),
    }));
  }

  orders(from: string, to: string): Promise<OrderWithLines[]> {
    return this.run(async () => {
      const start = new Date(instantOf(from, "00:00", this.zone)).toISOString();
      const end = new Date(instantOf(addDays(to, 1), "00:00", this.zone)).toISOString();
      const days = { and: [{ column: "pickup_at", op: "gte", value: start }, { column: "pickup_at", op: "lt", value: end }] };
      // A delivery that is ready or with the driver is on the board until somebody closes it, whatever its day.
      const open = { and: [{ column: "way", op: "eq", value: "delivery" }, { column: "status", op: "in", value: ["ready", "on_way"] }] };
      const orders = await this.list("orders", { where: this.keepsAreas ? { or: [days, open] } : days, order: "pickup_at.asc" });
      return this.withLines(orders);
    });
  }

  order(id: Id): Promise<OrderWithLines> {
    return this.run(async () => (await this.withLines([await this.one("orders", id)]))[0]!);
  }

  orderNumbered(number: string): Promise<OrderWithLines | null> {
    return this.run(async () => {
      const [found] = await this.list("orders", { where: { column: "number", op: "eq", value: number } });
      return found === undefined ? null : (await this.withLines([found]))[0]!;
    });
  }

  /** Whether this Deliveries puts an order on the next round when it is asked: found out by asking, once. */
  private putsOnRounds = true;

  move(id: Id, from: string, to: string, brought = false): Promise<Row> {
    // A hand-over taken back is unpaid again: the move empties how it was paid.
    // Not ready after all: it asks again when it is.
    if (brought && from === "ready" && to === "preparing") return this.run(() => this.change("orders", id, { status: to, next_round: false }, from));
    if (!brought || from !== "preparing" || to !== "ready") return this.run(() => this.change("orders", id, { status: to }, from));
    return this.run(async () => {
      if (!this.putsOnRounds) return this.change("orders", id, { status: to }, from);
      try {
        return await this.change("orders", id, { status: to, next_round: true }, from);
      } catch (thrown) {
        const error = asApiError(thrown);
        // A Deliveries from before it could be asked: the order is ready all the same, and its stop waits for the office.
        if (!isApiError(error) || error.code !== "POSTING_REFUSED" || error.params["reason"] !== "add-on-unavailable") throw error;
        const order = await this.change("orders", id, { status: to }, from);
        this.putsOnRounds = false;
        return order;
      }
    });
  }

  cancel(id: Id, from: string, code: string, dish: string | null, note: string | null): Promise<Row> {
    return this.run(() => this.change("orders", id, { status: "cancelled", cancel_code: code, cancel_dish: dish, cancel_note: note }, from));
  }

  handOff(id: Id, paid: PaidBy, rest?: "cash" | "card"): Promise<Row> {
    // How it was paid is said; whether that agrees with what gift cards paid is Adminium's to judge.
    return this.run(() => this.change("orders", id, { status: "picked_up", paid_method: paid, ...(paid === "mixed" && rest !== undefined ? { rest_paid_by: rest } : {}) }, "ready"));
  }

  delivered(id: Id, from: string, paid: PaidBy, rest?: "cash" | "card"): Promise<Row> {
    return this.run(() => this.change("orders", id, { status: "delivered", paid_method: paid, ...(paid === "mixed" && rest !== undefined ? { rest_paid_by: rest } : {}) }, from));
  }

  // ── delivery ──────────────────────────────────────────────────────────────

  /** An install from before delivery, served this build, has no table for the areas. */
  private get keepsAreas(): boolean {
    return this.cfg.tables["delivery_areas"] !== undefined && this.mayRead("delivery_areas");
  }

  async deliveries(): Promise<boolean> {
    return this.keepsAreas && this.addOns["deliveries"] !== undefined;
  }

  areas(): Promise<Row[]> {
    return this.run(async () => (this.keepsAreas ? (await this.list("delivery_areas", { order: "position.asc,id.asc" })).sort(byPosition) : []));
  }

  saveDelivery(values: { delivery_on?: boolean; door_cash?: boolean; door_card?: boolean; tax_on_fee?: boolean }): Promise<Row> {
    return this.run(async () => {
      const id = this.settingsId ?? (await this.settings()).id;
      return this.change("settings", id, values);
    });
  }

  saveArea(id: Id | null, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => (id === null ? this.create("delivery_areas", values) : this.change("delivery_areas", id, values)));
  }

  putAddress(orderId: Id, values: Record<string, string | null>): Promise<Row> {
    return this.run(() => this.change("orders", orderId, values));
  }

  tellDriver(orderId: Id, turn: number): Promise<Row> {
    return this.run(() => this.change("orders", orderId, { door_asked: turn }));
  }

  async giftCards(): Promise<boolean> {
    return this.cfg.addOns?.["offers"] !== undefined;
  }

  /** A gift card's payment of an order, asked or made: what it takes and what is left, never what the card holds. */
  private async cardPayment(orderId: Id, code: string, more: { dryRun: boolean; clientKey?: string; paidAt?: string }): Promise<CardPayment & { at: string | null }> {
    const reply = await this.t.mutate<{ data: Row; payment?: { amount: string | number; due: string | number } | null }>(await this.path("payments", more.dryRun ? "/dry-run" : ""), "POST", {
      values: { order_id: orderId, card_code: code, ...(more.clientKey === undefined ? {} : { client_key: more.clientKey }), ...(more.paidAt === undefined ? {} : { paid_at: more.paidAt }) },
    });
    // What the card took and what is then left, as Adminium said them: never worked out here.
    if (reply.payment === undefined || reply.payment === null) throw new ApiError(409, "POSTING_REFUSED", "The card paid nothing.", { ledger: "value", reason: "not-valid" });
    const at = momentOf(reply.data["made_at"], this.serverZone);
    return { amount: String(reply.payment.amount), due: String(reply.payment.due), at: typeof at === "string" ? at : null };
  }

  cardCheck(orderId: Id, code: string): Promise<CardPayment> {
    return this.run(async () => {
      const { amount, due } = await this.cardPayment(orderId, code, { dryRun: true });
      return { amount, due };
    });
  }

  cardUse(orderId: Id, code: string, clientKey: string): Promise<CardPayment> {
    return this.run(async () => {
      // The money came in now, not when the order was placed. Adminium's own clock says when, never this tablet's: it is asked
      // by a try that keeps nothing. Without an answer the payment still goes in, or is refused, by itself.
      const at = await this.cardPayment(orderId, code, { dryRun: true }).then((tried) => tried.at, () => null);
      const pay = (paidAt?: string) => this.cardPayment(orderId, code, { dryRun: false, clientKey, ...(paidAt === undefined ? {} : { paidAt }) });
      const { amount, due } = await (at === null ? pay() : pay(at).catch((error: unknown) => {
        // A role somebody changed by hand may not say when: the order's own moment stands then, and Adminium takes it on that day only.
        if (error instanceof SessionPortError && error.code === "COLUMN_FORBIDDEN") return pay();
        throw error;
      }));
      return { amount, due };
    });
  }

  // ── points ────────────────────────────────────────────────────────────────

  /** Rows of one of Offers & gift cards' tables, by its real name where the config says one. */
  private async offersRows(table: string, where?: unknown, limit = PAGE): Promise<Row[]> {
    const conn = this.cfg.connectionId ?? (await this.t.connection());
    const stored = (this.addOns["offers"] as { tables?: Record<string, string> } | undefined)?.tables?.[table] ?? this.cfg.tables[`offers:${table}`] ?? `offers_${table}`;
    return (await this.t.get<{ data: Row[] }>(`/api/v1/data/${encodeURIComponent(conn)}/${encodeURIComponent(stored)}?limit=${String(limit)}${where === undefined ? "" : `&where=${q(where)}`}`)).data;
  }

  carryPoints(): Promise<void> {
    return this.run(async () => {
      // An install from before points has no row to keep the rules in, and a role that may not write it leaves it to another.
      if (this.cfg.tables["points_rules"] === undefined || (this.cfg.access !== null && this.cfg.access.tables["points_rules"]?.includes("update") !== true)) return;
      const settings = this.addOns["offers"] === undefined ? null : ((await this.offersRows("settings", undefined, 1))[0] ?? null);
      const wanted = carriedRules(settings, takesRate(this.addOns["offers"] as { tables?: Record<string, string> } | undefined));
      // Twice at most: a first row is made, then read again for what it has a place for.
      for (let turn = 0; turn < 2; turn += 1) {
        const [kept] = await this.list("points_rules");
        const change = toCarry(kept, wanted);
        if (change === null) return;
        if (kept !== undefined) return void (await this.change("points_rules", kept.id, change));
        // Two tablets opening at once: the row is one, and the one that comes second finds it at its next look.
        await this.create("points_rules", change).catch(async (error: unknown) => {
          if ((await this.list("points_rules")).length === 0) throw error;
        });
      }
    });
  }

  guestPoints(email: string): Promise<GuestPoints | null> {
    return this.run(async () => {
      const address = pointsAddress(email);
      if (address === null || this.addOns["offers"] === undefined || (await this.offersRows("settings", undefined, 1))[0]?.["points_state"] !== "on") return null;
      for (const found of await this.offersRows("points_members", { column: "email", op: "eq", value: address }, 20)) {
        let row: Row | undefined = found;
        // Joined into another member: that one stands for them now.
        for (let step = 0; row !== undefined && !standsFor(row) && step < 5; step += 1) {
          const next = nextOf(row);
          row = next === null ? undefined : (await this.offersRows("points_members", { column: "id", op: "eq", value: next }, 1))[0];
        }
        if (row === undefined || !standsFor(row)) continue;
        const level = levelsOf(await this.offersRows("points_levels")).find((one) => one.id === String(row["level_id"] ?? ""));
        return { name: (row["name"] as string | null) ?? null, balance: Number(row["balance"] ?? 0), level: level?.name ?? null };
      }
      return null;
    });
  }

  // ── slots, portions, pauses ───────────────────────────────────────────────

  /** A day's paused slots, by their instant. */
  private async pausesOn(date: Day): Promise<Map<number, Row>> {
    const start = new Date(instantOf(date, "00:00", this.zone)).toISOString();
    const end = new Date(instantOf(addDays(date, 1), "00:00", this.zone)).toISOString();
    const rows = await this.list("slot_pauses", { where: { and: [{ column: "slot_at", op: "gte", value: start }, { column: "slot_at", op: "lt", value: end }] } });
    return new Map(rows.filter((r) => r["active"] === true).map((r) => [Date.parse(String(r["slot_at"])), r]));
  }

  slotCounts(date: string): Promise<SlotCount[]> {
    return this.run(async () => {
      const [counts, pauses] = await Promise.all([
        this.t.get<{ data: { rows: { time: string; size: number; taken: number; closed?: boolean }[] } }>(await this.path("orders", `/capacity-counts?rule=0&date=${encodeURIComponent(date)}`)),
        this.pausesOn(date),
      ]);
      // A closed day still lists its grid on the server: it has no slots to take.
      return counts.data.rows
        .filter((row) => row.closed !== true)
        .map((row) => {
          const at = instantOf(date, row.time, this.zone);
          const pause = pauses.get(at);
          return { time: row.time, at: new Date(at).toISOString(), taken: row.taken, size: row.size, pause: pause === undefined ? null : { id: pause.id, by: (pause["paused_by"] as string | null) ?? null, at: (pause["paused_at"] as string | null) ?? null } };
        });
    });
  }

  dishCounts(date: string): Promise<Record<string, number>> {
    return this.run(async () => {
      const ids = this.dishIds ?? (await this.menu()).items.map((d) => d.id);
      const out: Record<string, number> = {};
      // The ids go in the address: a page of them at a time.
      for (let i = 0; i < ids.length; i += PAGE) {
        const page = ids.slice(i, i + PAGE).join(",");
        const got = await this.t.get<{ data: { rows: { id: string; taken: number }[] } }>(await this.path("order_items", `/capacity-counts?rule=0&date=${encodeURIComponent(date)}&ids=${encodeURIComponent(page)}`));
        for (const row of got.data.rows) out[row.id] = row.taken;
      }
      return out;
    });
  }

  oldInventory(): string | null {
    // As the config read last says it: updated in Adminium, the word goes within a minute.
    return olderThan(this.addOns?.["inventory"]?.version, INVENTORY_FROM);
  }

  stockWords(dishIds: readonly Id[]): Promise<KitchenStock[]> {
    return this.run(async () => {
      if (this.cfg.addOns?.["inventory"] === undefined || dishIds.length === 0) return [];
      type Line = { id: string; state: string; exact?: string | number; cause?: string; first?: { item: string; unit: string } };
      const out: KitchenStock[] = [];
      try {
        for (let i = 0; i < dishIds.length; i += WORDS_PAGE) {
          const ids = encodeURIComponent(dishIds.slice(i, i + WORDS_PAGE).join(","));
          const got = await this.t.get<{ data: Line[] }>(`/api/v1/words/inventory/stock?table=${encodeURIComponent(STOCK_TABLE)}&ids=${ids}`);
          for (const line of got.data) {
            const exact = line.exact === undefined ? undefined : Number(line.exact);
            out.push({
              id: String(line.id),
              state: line.state === "out" ? "out" : line.state === "low" ? "low" : "in",
              ...(exact === undefined || !Number.isFinite(exact) ? {} : { exact }),
              ...(line.cause === "stock" || line.cause === "portions" ? { cause: line.cause } : {}),
              ...(line.first === undefined ? {} : { first: line.first.item }),
            });
          }
        }
      } catch (error) {
        // Signed out is for the screen to say; anything else: Inventory cannot answer, and the menu says nothing of stock.
        if (isApiError(error) && error.status === 401) throw error;
        return [];
      }
      return out;
    });
  }

  pause(at: string): Promise<Row> {
    return this.run(async () => {
      // No two rows for one slot: an old pause is switched back on, a new one made only when none is there.
      const [found] = await this.list("slot_pauses", { where: { column: "slot_at", op: "eq", value: at } });
      if (found === undefined) return this.create("slot_pauses", { slot_at: at, active: true });
      if (found["active"] === true) return found;
      return this.change("slot_pauses", found.id, { active: true });
    });
  }

  reopen(pauseId: Id): Promise<Row> {
    return this.run(async () => {
      const row = await this.change("slot_pauses", pauseId, { active: false });
      // Two tablets pausing at once can leave two rows for one time: every one of them is switched off.
      const same = await this.list("slot_pauses", { where: { column: "slot_at", op: "eq", value: row["slot_at"] } });
      for (const other of same) if (other.id !== pauseId && other["active"] === true) await this.change("slot_pauses", other.id, { active: false });
      return row;
    });
  }

  setDish(id: Id, values: { available?: boolean; stock_today?: number | null; stock_on?: string | null; online?: boolean }): Promise<Row> {
    return this.run(() => this.change("menu_items", id, values));
  }

  setOption(id: Id, available: boolean): Promise<Row> {
    return this.run(() => this.change("modifiers", id, { available }));
  }

  // ── a phone order ─────────────────────────────────────────────────────────

  /** The screen's order as the data API takes a tree: its lists named by the relation each comes in on. */
  private async tree(body: OrderBody): Promise<{ values: Record<string, unknown>; children: Record<string, unknown[]> }> {
    const [lines, options] = await Promise.all([this.t.relation(this.real("order_items"), "order_id"), this.t.relation(this.real("order_item_modifiers"), "order_item_id")]);
    const line = (row: TreeRow) => {
      const below = row.children?.["order_item_modifiers"];
      return { values: row.values, ...(below === undefined || below.length === 0 ? {} : { children: { [options]: below.map((o) => ({ values: o.values })) } }) };
    };
    // Its channel is Adminium's: a staff create is stamped a phone order, so none is sent.
    return { values: { ...body.values }, children: { [lines]: body.children.order_items.map(line) } };
  }

  /** A tree's reply with its lists named as the screens name them. */
  private async named(children: Record<string, { data: Row; children?: Record<string, { data: Row }[]> }[]> | undefined): Promise<QuoteReply["children"]> {
    if (children === undefined) return {};
    const [lines, options] = await Promise.all([this.t.relation(this.real("order_items"), "order_id"), this.t.relation(this.real("order_item_modifiers"), "order_item_id")]);
    return {
      order_items: (children[lines] ?? []).map((l) => ({
        data: this.row("order_items", l.data),
        children: { order_item_modifiers: (l.children?.[options] ?? []).map((o) => ({ data: o.data })) },
      })),
    };
  }

  phoneQuote(body: OrderBody): Promise<QuoteReply> {
    return this.run(async () => {
      const tree = await this.tree(body);
      // The quote asks what a save would write: a name stands in until the caller's is typed.
      const values = { name: "—", ...tree.values };
      const name = typeof values["name"] === "string" && values["name"].trim() !== "" ? values["name"] : "—";
      const reply = await this.t.mutate<{ data: Row; children?: Record<string, { data: Row; children?: Record<string, { data: Row }[]> }[]> }>(await this.path("orders", "/dry-run"), "POST", {
        values: { ...values, name },
        children: tree.children,
      });
      // Staff are judged by every limit a save is; a quote that answers holds.
      return { data: this.row("orders", reply.data), children: await this.named(reply.children), capacity: [], exact: true };
    });
  }

  phoneOrder(body: OrderBody, clientKey: string): Promise<OrderReply> {
    return this.run(async () => {
      const tree = await this.tree(body);
      const made = await this.t.mutate<{ data: Row; replayed?: boolean }>(await this.path("orders"), "POST", {
        ...tree,
        clientKey,
        ...(body.expect === undefined ? {} : { expect: { total: body.expect.total, column: "total" } }),
      });
      return { data: this.row("orders", made.data), ...(made.replayed === true ? { replayed: true as const } : {}) };
    });
  }

  // ── signing in and out ────────────────────────────────────────────────────

  signOut(): Promise<void> {
    return this.run(async () => {
      await this.t.mutate("/api/v1/auth/logout", "POST", {});
    });
  }

  async signIn(): Promise<void> {
    const to = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    (this.opts.leave ?? ((url: string) => window.location.assign(url)))(to);
  }

  // ── a manager's ───────────────────────────────────────────────────────────

  setHours(id: Id, values: { open?: boolean; opens?: string; closes?: string }): Promise<Row> {
    return this.run(() => this.change("hours", id, values));
  }

  addClosure(values: { from_date: string; to_date: string; reason: string | null }): Promise<Row> {
    return this.run(() => this.create("closures", values));
  }

  setClosure(id: Id, active: boolean): Promise<Row> {
    return this.run(() => this.change("closures", id, { active }));
  }

  setOnline(on: boolean): Promise<Row> {
    return this.run(async () => {
      const id = this.settingsId ?? (await this.settings()).id;
      return this.change("settings", id, { online_on: on });
    });
  }

  // ── the add-ons ───────────────────────────────────────────────────────────

  /** A receipt is drawn by Invoices & Receipts: on while it is attached (the feature `receipts`). */
  async receipts(): Promise<boolean> {
    return this.cfg.addOns["invoices"] !== undefined;
  }

  // ── paying online ─────────────────────────────────────────────────────────

  /** Whether a text can go at all (`GET /texts/ready`, 0.3.76): the board says how a ready text went only then. */
  async textsReady(): Promise<boolean> {
    try {
      return (await this.t.get<{ data: { ready: boolean } }>("/api/v1/texts/ready")).data.ready === true;
    } catch {
      return false;
    }
  }

  /**
   * What this install's legal texts still need, as Adminium tells whoever may write them (`GET /legal/apps/ordering`,
   * 0.3.86+, Studio › Legal texts): the needed texts with none published, and whether a business is named. Null where
   * Adminium says this install reads no texts of it (one still on 0.3.4, served this build), tells this person nothing,
   * or does not answer: the kitchen screen then warns of nothing.
   */
  async legalNeeds(): Promise<LegalNeedsFacts | null> {
    try {
      type Needs = { missing?: string[]; identityMissing?: boolean; importFailed?: boolean };
      const conn = this.cfg.connectionId ?? (await this.t.connection());
      const reply = await this.t.get<{ data?: { reads?: boolean; needs?: Needs | null } }>(`/api/v1/legal/apps/${APP_KEY}?connectionId=${encodeURIComponent(conn)}`);
      const needs = reply.data?.needs;
      if (reply.data?.reads !== true || needs === undefined || needs === null) return null;
      return { missing: needs.missing ?? [], identityMissing: needs.identityMissing === true, importFailed: needs.importFailed === true };
    } catch {
      return null;
    }
  }

  /** Whether the app takes payments (switched on in Payments) and whether this person may refund: the staff config says. */
  async payments(): Promise<KitchenPayments> {
    const said = this.cfg.payments ?? null;
    const counter = this.cfg.access === null || this.cfg.access.tables["payment_refunds"]?.includes("create") === true;
    return { on: said?.on === true, refund: said?.on === true && said.refund === true, counter };
  }

  refund(payment: { id: Id; orderId: Id }, amount: string, reason: string, clientKey: string): Promise<Row> {
    // The refund says which payment, how much and why, and that it goes back online: Adminium sends it, and stamps where it stands.
    return this.run(() => this.create("payment_refunds", { payment_id: payment.id, order_id: payment.orderId, method: "online", amount, reason, client_key: clientKey }));
  }

  giveBack(orderId: Id, how: CounterWay, amount: string, reason: string, clientKey: string): Promise<Row> {
    // What the counter took is no payment row: the refund names the order, and Adminium holds it to what was taken.
    return this.run(() => this.create("payment_refunds", { order_id: orderId, method: how, amount, reason, client_key: clientKey }));
  }

  setAutoRefund(on: boolean): Promise<Row> {
    return this.run(async () => {
      const id = this.settingsId ?? (await this.settings()).id;
      return this.change("settings", id, { auto_refund: on });
    });
  }

  saveLaw(values: { home_country?: string; tax_mode?: "included" | "added"; vat_convert?: string | null }): Promise<Row> {
    return this.run(async () => {
      const id = this.settingsId ?? (await this.settings()).id;
      return this.change("settings", id, values);
    });
  }

  saveLook(values: Record<string, string | boolean | null>): Promise<Row> {
    return this.run(async () => {
      const id = this.settingsId ?? (await this.settings()).id;
      return this.change("settings", id, values);
    });
  }

  // ── reviews ───────────────────────────────────────────────────────────────

  /** Forms & surveys' reviews table, by its real name: Adminium's when it says one, else the add-on's own. */
  private reviewsTable(): string {
    return this.cfg.tables["forms:reviews"] ?? "forms_reviews";
  }

  async reviews(): Promise<Row[] | null> {
    if (this.cfg.addOns["forms"] === undefined) return null;
    try {
      const rows: Row[] = [];
      const where = q({ column: "app", op: "eq", value: APP_KEY });
      const conn = this.cfg.connectionId ?? (await this.t.connection());
      for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
        const got = await this.t.get<{ data: Row[] }>(`/api/v1/data/${encodeURIComponent(conn)}/${encodeURIComponent(this.reviewsTable())}?limit=${String(PAGE)}&offset=${String(offset)}&where=${where}&order=${encodeURIComponent("submitted_at.desc")}`);
        rows.push(...got.data.map((r) => this.reviewRow(r)));
        if (got.data.length < PAGE) break;
      }
      return rows;
    } catch (error) {
      // Not this person's to read, or not there (Forms switched off meanwhile): no reviews, said as none.
      if (error instanceof SessionPortError && (error.status === 403 || error.status === 404 || error.status === 412)) return null;
      throw await this.refusal(asApiError(error));
    }
  }

  /** A review as the tab reads it: its moments in ISO. */
  private reviewRow(row: Row): Row {
    const out: Row = { ...row };
    for (const column of ["submitted_at", "replied_at"]) if (column in out) out[column] = momentOf(out[column], this.serverZone);
    return out;
  }

  setReview(id: Id, values: ReviewChange): Promise<Row> {
    return this.run(async () => {
      const conn = this.cfg.connectionId ?? (await this.t.connection());
      const got = await this.t.mutate<{ data: Row }>(`/api/v1/data/${encodeURIComponent(conn)}/${encodeURIComponent(this.reviewsTable())}/${encodeURIComponent(String(id))}`, "PATCH", { values });
      return this.reviewRow(got.data);
    });
  }

  saveReviews(values: ReviewSettings): Promise<Row> {
    return this.run(async () => {
      const id = this.settingsId ?? (await this.settings()).id;
      return this.change("settings", id, { ...values });
    });
  }

  /** Why each waits (`GET /reviews/<connection>/<reviews table>/holds`): an engine before it, or a reader it tells nothing, gives none. */
  async reviewHolds(ids: readonly string[]): Promise<Map<string, RvHold>> {
    if (this.cfg.addOns["forms"] === undefined || ids.length === 0) return new Map();
    const conn = this.cfg.connectionId ?? (await this.t.connection());
    try {
      return await readHolds((path) => this.t.get(path), conn, this.reviewsTable(), ids);
    } catch {
      // Advice only: a read that fails leaves the tab as it was before the filter.
      return new Map();
    }
  }

  /** The bootstrap's `reviews.delete`: the Super Admin and the Admin, unless the owner granted it to someone else. */
  async mayDeleteReviews(): Promise<boolean> {
    try {
      const boot = await this.t.get<{ data?: { systemActions?: unknown } }>("/api/v1/bootstrap");
      const actions = boot.data?.systemActions;
      return Array.isArray(actions) && actions.includes("reviews.delete");
    } catch {
      return false;
    }
  }

  deleteReview(id: Id, reason: RvReason): Promise<void> {
    return this.run(async () => {
      const conn = this.cfg.connectionId ?? (await this.t.connection());
      await deleteReview((path, body) => this.t.mutate(path, "POST", body), conn, this.reviewsTable(), String(id), reason);
    });
  }

  /** The order page beside the kitchen's screens: Adminium serves an app's two sides as `/apps/<key>[/<slug>]/staff/` and `…/customer/`. */
  customerAddress(): string | null {
    if (typeof window === "undefined") return null;
    const m = /^(\/apps\/[^/]+\/(?:[^/]+\/)?)staff\//.exec(window.location.pathname);
    return m === null ? null : `${window.location.origin}${m[1]!}customer/`;
  }

  /**
   * The install's own skin package the order page wears, by its name: what a diner's page reads (`surface-config.json`),
   * and whether the server's admin chose it for every install (its skin entry's `set: "server"`, Adminium 0.3.93).
   */
  async skinPackage(): Promise<SkinPackage | null> {
    const at = this.customerAddress();
    if (at === null) return null;
    try {
      const res = await fetch(`${at}surface-config.json`, { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return null;
      const skin = ((await res.json()) as { skin?: { key?: unknown; name?: unknown; set?: unknown } | null }).skin;
      const name = typeof skin?.name === "string" && skin.name !== "" ? skin.name : skin?.key;
      return typeof name === "string" && name !== "" ? { name, server: skin?.set === "server" } : null;
    } catch {
      return null;
    }
  }

  /**
   * Whether this person may open Studio's Skins: the dashboard's bootstrap names `manifests.manage` among their system
   * actions. Discovery only, for a link; a session that can't read the bootstrap (a screens-only one) may not.
   */
  async mayOpenStudioSkins(): Promise<boolean> {
    try {
      const boot = await this.t.get<{ data?: { systemActions?: unknown } }>("/api/v1/bootstrap");
      const actions = boot.data?.systemActions;
      return Array.isArray(actions) && actions.includes("manifests.manage");
    } catch {
      return false;
    }
  }

  setPrice(table: "menu_items" | "modifiers", id: Id, column: "price" | "price_delta", value: string): Promise<Row> {
    return this.run(() => this.change(table, id, { [column]: value }));
  }

  /** The menu shared with another app on the same database (Point of Sale's): Adminium says so (0.3.8). */
  async menuShared(): Promise<boolean> {
    return (this.cfg.sharedTables["menu_items"]?.length ?? 0) > 0;
  }

  /** The public holidays Holiday Calendars hands this app's screens, when it is attached. */
  async holidays(): Promise<{ date: string; name: string }[] | null> {
    const attached = this.cfg.addOns["holiday-calendars"];
    if (attached === undefined) return null;
    const days = attached.settings["days"];
    return (Array.isArray(days) ? days : []).flatMap((day) => {
      const d = day as { date?: unknown; name?: unknown };
      return typeof d.date === "string" && typeof d.name === "string" ? [{ date: d.date, name: d.name }] : [];
    });
  }

  // ── what changes ──────────────────────────────────────────────────────────

  subscribe(listener: (frame: LiveFrame) => void, onState?: (state: "live" | "reconnecting") => void): () => void {
    let source: EventSourceLike | null = null;
    let closed = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    /**
     * A browser gives a stream up for good on any reply but a 200 (a deploy's 502, a 503): the
     * stream is opened again, waiting longer each time up to half a minute, and so is one whose
     * setting up failed. The board shows it is reconnecting the whole while.
     */
    const again = () => {
      if (closed) return;
      onState?.("reconnecting");
      const wait = Math.min(30_000, 1_000 * 2 ** attempt);
      attempt += 1;
      retry = setTimeout(() => void open(), wait);
    };
    const open = async () => {
      try {
        const conn = this.cfg.connectionId ?? (await this.t.connection());
        // Only the tables this person may read: one channel refused refuses the stream.
        const readable = LIVE.filter((table) => this.cfg.access === null || this.cfg.access.tables[table]?.includes("read") === true);
        const ids = await Promise.all(readable.map(async (table) => [await this.t.tableId(this.real(table)), table] as const));
        const byChannel = new Map(ids.map(([id, table]) => [`widget-data:${conn}:${id}`, table]));
        if (closed || byChannel.size === 0) return;
        const url = `/api/v1/events?channels=${[...byChannel.keys()].map(encodeURIComponent).join(",")}`;
        const opened = (this.opts.stream ?? ((u: string) => new EventSource(u, { withCredentials: true }) as unknown as EventSourceLike))(url);
        source = opened;
        opened.onopen = () => {
          attempt = 0;
          onState?.("live");
        };
        opened.onerror = () => {
          if (opened.readyState === CLOSED) {
            opened.close();
            again();
          } else onState?.("reconnecting");
        };
        const hear = (op: LiveFrame["op"]) => (event: { data: string }) => {
          try {
            const frame = JSON.parse(event.data) as { channel?: string; data?: { pk?: { id?: unknown } } };
            const table = byChannel.get(String(frame.channel));
            if (table === undefined) return;
            // A frame's row is masked for everyone: it says what changed, and the screens read it again.
            listener({ table, id: Number(frame.data?.pk?.id ?? 0), op });
          } catch {
            // not a frame
          }
        };
        opened.addEventListener("record.create", hear("insert"));
        opened.addEventListener("record.update", hear("update"));
        opened.addEventListener("record.delete", hear("delete"));
        opened.addEventListener("record.bulk-create", hear("insert"));
      } catch {
        again();
      }
    };
    void open();
    return () => {
      closed = true;
      if (retry !== null) clearTimeout(retry);
      source?.close();
    };
  }
}
