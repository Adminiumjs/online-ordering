/**
 * The order page's door into the demo's Adminium: the public API as the
 * kitchen's browser keys answer it — the `customer` key's entries (the menu,
 * the hours, the slots, placing an order, signing in, a large-order enquiry)
 * and the `link` key's (the one order its own link opens).
 *
 * Each entry reads only its `select`, through its filters, and writes only
 * its writable columns; the refusals are the public API's own codes. The
 * sign-in email is the demo's: its code is 284716 and its link opens at once.
 *
 * Paying online is the demo's too: "Pay now" places the order waiting for its
 * payment, as Adminium does, and the pay page is a moment's hand-off that
 * pays it at once (`demoPay`). No money moves, and no card is asked for.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { PageEntry, ServedPage } from "../app/pages.ts";
import type { DinerPort, Menu, OrderDoor, OrderWithLines } from "../data/ports.ts";
import { ApiError, type ClaimReply, type DishState, type Id, type LegalTexts, type OnlinePayments, type OrderBody, type PaymentState, type OrderReply, type QuoteReply, type Row, type SlotTime, type StockWord } from "../data/wire.ts";
import { DemoLegal } from "./legal.ts";
import { doorOf } from "../lib/delivery.ts";
import { toMs } from "../lib/venueTime.ts";
import { Engine, refusedValue, refusedWrite, treeRefused, type Writer } from "./engine.ts";
import { columnOf, LINE_NOTE_RULE, linkFreeText, ruleOf, type PlainTextColumn } from "../lib/plainText.ts";
import { DemoCards, priceDemoOrder, type DemoPriced } from "./offers.ts";
import { YES_NO_NAMES } from "../data/columnKinds.ts";
import { MANIFEST_RULES } from "./rules.ts";
import { demoPage, demoPageList, pagesAsked } from "./pages.ts";
import { DemoReviews } from "./reviews.ts";
import { DemoPoints } from "./points.ts";
import type { MyPoints, PointsAct, PointsProgram } from "../data/points.ts";
import type { RvOpen, RvSent, RvSource, RvTaken } from "../reviews-module/index.ts";

type Entry = (typeof MANIFEST_RULES.publicAccess)[number] & Record<string, unknown>;
const ENTRIES = MANIFEST_RULES.publicAccess as readonly Entry[];
/** The door an order to be brought goes through. */
const DELIVER = ENTRIES.find((e) => (e as { defaults?: Record<string, unknown> }).defaults?.["way"] === "delivery")!;
const GUEST: Writer = { origin: "public", name: null, roles: [] };

/** The code and link of the demo's sign-in email. */
export const DEMO_SIGN_IN = { code: "284716", token: "demo-sign-in-link" };

/** The demo's pay page: no page at all, a moment's hand-off that pays the order (`DemoDiner.demoPay`). */
export const DEMO_PAY_URL = "demo:pay";

/** Who records a payment made online: Adminium itself, as the payment. */
const PAYMENT: Writer = { origin: "automation", name: null, roles: [] };

/** The customer key's entry for a table and method (and the `link` key's with `key`). */
function entry(table: string, method: "GET" | "POST" | "PATCH", key?: string): Entry {
  const found = ENTRIES.find((e) => e.table === table && (e.methods as readonly string[]).includes(method) && (e as { key?: string }).key === key && (e as { kind?: string }).kind !== "availability");
  if (found === undefined) throw new Error(`no ${method} entry on ${table}${key === undefined ? "" : ` (${key})`}`);
  return found;
}

/** A row as an entry lets it out: its selected columns — its key only when the entry selects it. */
function project(row: Row, select: readonly string[] | undefined): Row {
  if (select === undefined) return { ...row };
  const out: Record<string, unknown> = {};
  for (const column of select) out[column] = row[column] ?? null;
  return out as Row;
}

/** Whether a row passes an entry's filters. */
function passes(row: Row, filters: readonly Record<string, unknown>[] | undefined, today: string): boolean {
  return (filters ?? []).every((f) => {
    const value = row[String(f["column"])];
    if (f["op"] === "eq") return value === f["value"];
    if (f["op"] === "from-today") return value !== null && value !== undefined && String(value) >= today;
    if (f["op"] === "today") return String(value) === today;
    return true;
  });
}

/** A refusal of the diner's own value (what the form already says): its charge on the caps is handed back. */
const OWN_VALUE: ReadonlySet<string> = new Set(["too-long", "format", "required", "invalid-character", "too-short", "too-small", "too-large", "unknown"]);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[0-9+()\-.\s]{6,32}$/;

/** A pause before an answer, so a page's "Checking prices…" is seen as it would be. */
export interface Latency {
  read: number;
  quote: number;
  write: number;
}
export const NO_LATENCY: Latency = { read: 0, quote: 0, write: 0 };
export const DEMO_LATENCY: Latency = { read: 120, quote: 450, write: 850 };

export class DemoDiner implements DinerPort {
  private linkSession: { orderId: Id } | null = null;
  private signIn: { customerId: Id; at: number } | null = null;
  /** The code emailed last: five tries, then it has expired. */
  private challenge: { email: string; tries: number } | null = null;
  /** Wrong codes per address, by when: ten in a day lock the code path (the emailed link still opens). */
  private wrongCodes: { email: string; at: number }[] = [];
  /** What the caps on an order nobody signed in for have been charged: every save, by address and when. */
  private charged: { email: string; at: number }[] = [];
  private readonly keys = new Map<string, Id>();
  /** A fault the demo card arms for the next placing (the network drops, the slot fills, a price moves). */
  fault: "offline" | null = null;
  /** Whether the demo's kitchen takes payments online: on, so Pay now shows (no money moves). */
  payOnline = true;
  /** Where the kitchen drives; and the signed-in diner's own addresses, as the entries let them read and write. */
  async areas(): Promise<Row[]> {
    await this.wait(this.latency.read);
    if (!this.engine.vansOn()) return [];
    const e = entry("delivery_areas", "GET");
    return this.world.where("delivery_areas", (row) => passes(row, e.filters as readonly Record<string, unknown>[], this.today())).sort(byPosition).map((row) => project(row, e.select as readonly string[]));
  }
  async myAddresses(): Promise<Row[]> {
    await this.wait(this.latency.read);
    const [customer, e] = [this.mine(), entry("customer_addresses", "GET")];
    return this.world.where("customer_addresses", (row) => row["customer_id"] === customer && row["kept"] === true).sort((a, b) => b.id - a.id).map((row) => project(row, e.select as readonly string[]));
  }
  async saveAddress(values: Record<string, string>): Promise<Row> {
    await this.wait(this.latency.write);
    const blank = Object.fromEntries(["address_line1", "address_line2", "postcode", "town", "door_note"].map((column) => [column, values[column] ?? null]));
    return this.world.insert("customer_addresses", { ...blank, customer_id: this.mine(), kept: true, created_at: new Date(this.engine.now).toISOString() });
  }
  async dropAddress(id: Id): Promise<void> {
    await this.wait(this.latency.write);
    const customer = this.mine();
    if (this.world.get("customer_addresses", id)?.["customer_id"] !== customer) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such address.");
    this.world.update("customer_addresses", id, { address_line1: null, address_line2: null, postcode: null, town: null, door_note: null, kept: false });
  }

  /** Something the demo card makes happen just before the next placing lands (another diner takes the time, a price moves). */
  beforePlace: ((body: OrderBody) => void) | null = null;

  /** The demo's gift cards, and what each still holds. */
  readonly cards = new DemoCards();
  /** The kitchen's legal texts, as Adminium keeps them for the demo's install (shared with the kitchen's door). */
  readonly legalTexts: DemoLegal;
  /** The kitchen's reviews, shared with the kitchen's door: one published there shows here. */
  readonly reviews: DemoReviews;
  /** The guests' points, shared with the kitchen's door. */
  readonly points: DemoPoints;
  /** The reductions each order was placed with, by name: what Offers & gift cards would keep for it. */
  private readonly appliedBy = new Map<Id, DemoPriced["applied"]>();
  readonly engine: Engine;
  readonly latency: Latency;
  constructor(engine: Engine, latency: Latency = NO_LATENCY) {
    this.engine = engine;
    this.latency = latency;
    this.legalTexts = new DemoLegal(() => engine.now);
    this.reviews = new DemoReviews(engine);
    this.points = new DemoPoints(() => engine.now, () => engine.today(), () => engine.world.all("orders"));
    // A cancelled order's gift card money goes back: each payment's kept part to its card, and the order owes its total again.
    engine.onCancelled = (id) => {
      let back = 0;
      for (const payment of this.world.all("payments")) {
        const kept = Number(payment["kept"] ?? 0);
        // What was paid online goes back through the payment service, not to a card (`Engine.refundCancelled`).
        if (payment["order_id"] !== id || kept <= 0 || payment["method"] === "online") continue;
        this.cards.giveBack(String(payment["card_code"]), kept);
        this.world.update("payments", payment.id, { returned: Number(payment["returned"] ?? 0) + kept, kept: 0 });
        back += kept;
      }
      if (back === 0) return;
      const order = this.world.get("orders", id);
      // What was paid online stays paid until it is refunded.
      const online = Number(order?.["online_paid"] ?? 0);
      if (order !== undefined) this.world.update("orders", id, { paid: online, paid_in: Number(order["online_taken"] ?? 0), due: Number(order["total"] ?? 0) - online, to_pay: Number(order["total"] ?? 0) - online, prepaid: 0, card_paid: 0 });
    };
  }

  private get world() {
    return this.engine.world;
  }
  private wait(ms: number): Promise<void> {
    return ms <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));
  }
  /** The signed-in diner's address; null for a guest. */
  private address(): string | null {
    const email = this.signIn === null ? null : this.world.get("customers", this.signIn.customerId)?.["email"];
    return typeof email === "string" ? email : null;
  }
  private today(): string {
    return this.engine.today();
  }

  // ── reads ───────────────────────────────────────────────────────────────────

  async config() {
    await this.wait(this.latency.read);
    // The demo plays Offers & gift cards too, with its own offer, codes and card.
    return { timezone: this.world.zone, currency: this.world.currency, now: new Date(this.engine.now).toISOString(), offers: true, deliveries: this.engine.vansOn() };
  }

  async settings(): Promise<Row> {
    await this.wait(this.latency.read);
    return project(this.world.settings(), entry("settings", "GET").select as readonly string[]);
  }

  private readable(table: "menu_items" | "modifiers" | "menu_categories" | "modifier_groups") {
    const e = entry(table, "GET");
    return (row: Row) => passes(row, e.filters as readonly Record<string, unknown>[] | undefined, this.today());
  }

  async menu(): Promise<Menu> {
    await this.wait(this.latency.read);
    const list = (table: "menu_categories" | "menu_items" | "modifier_groups" | "modifiers") => {
      const e = entry(table, "GET");
      return this.world.where(table, this.readable(table)).sort(byPosition).map((row) => project(row, e.select as readonly string[]));
    };
    return { categories: list("menu_categories"), items: list("menu_items"), groups: list("modifier_groups"), options: list("modifiers") };
  }

  async hours(): Promise<Row[]> {
    await this.wait(this.latency.read);
    const e = entry("hours", "GET");
    return this.world.all("hours").map((row) => project(row, e.select as readonly string[]));
  }

  async closures(): Promise<Row[]> {
    await this.wait(this.latency.read);
    const e = entry("closures", "GET");
    return this.world.where("closures", (row) => passes(row, e.filters as readonly Record<string, unknown>[], this.today())).map((row) => project(row, e.select as readonly string[]));
  }

  async slots(date: string): Promise<SlotTime[]> {
    await this.wait(this.latency.read);
    return this.engine.slotAnswer(date);
  }

  async dishes(date: string, qty = 1): Promise<DishState[]> {
    await this.wait(this.latency.read);
    return this.engine.dishAnswer(date, qty, this.readable("menu_items"));
  }

  // ── placing an order ─────────────────────────────────────────────────────────

  /**
   * The order's own values as the entry lets a diner write them, judged. A
   * quote fills a placeholder for a value it needs and was not sent yet (the
   * cart is priced before anyone types a name), as Adminium's dry run does.
   */
  private orderValues(body: OrderBody, dry = false, deliver = false): Record<string, unknown> {
    const e = deliver ? DELIVER : entry("orders", "POST");
    if (deliver && (!this.engine.vansOn() || this.world.settings()["delivery_on"] !== true)) throw new ApiError(403, "PUBLIC_SWITCHED_OFF", "This is switched off.");
    const writable = new Set(e.writable as readonly string[]);
    const values: Record<string, unknown> = {};
    for (const [column, value] of Object.entries(body.values)) {
      if (!writable.has(column)) throw refusedWrite();
      values[column] = typeof value === "string" ? value.trim() : value;
    }
    for (const column of e.requires as readonly string[]) {
      if (values[column] !== undefined && values[column] !== null && values[column] !== "") continue;
      if (!dry || column === "area_id" || column === "deliver_at") throw refusedValue(column);
      if (column === "phone") continue;
      values[column] = column === "email" ? "quote@placeholder.invalid" : "Quote";
    }
    if (!EMAIL.test(String(values["email"]))) throw refusedValue("email", "format");
    if (values["phone"] !== undefined && values["phone"] !== null && values["phone"] !== "" && !PHONE.test(String(values["phone"]))) throw refusedValue("phone", "format");
    if (values["phone"] === "") values["phone"] = null;
    if (values["note"] === "") values["note"] = null;
    // Plain text is asked of a stranger only: a signed-in diner's own words are theirs.
    const anonymous = e.anonymous as { plainText: readonly PlainTextColumn[] };
    if (this.signIn === null) for (const entry of anonymous.plainText) if (!linkFreeText(values[columnOf(entry)], ruleOf(entry))) throw refusedValue(columnOf(entry));
    if (deliver) values["way"] = "delivery";
    return values;
  }

  private lines(body: OrderBody) {
    return body.children.order_items.map((line, i) => {
      // A line's note reaches the kitchen's screen and the diner's email: plain, and naming no place to go.
      if (!linkFreeText(line.values["note"] === "" ? null : line.values["note"], LINE_NOTE_RULE)) {
        throw treeRefused({ child: "order_items", index: i, path: ["order_items", i], column: "note" });
      }
      return { values: line.values, options: (line.children?.["order_item_modifiers"] ?? []).map((o) => o.values) };
    });
  }

  private judged(body: OrderBody, dry: boolean, deliver = false) {
    if (this.world.settings()["online_on"] !== true) throw new ApiError(403, "PUBLIC_SWITCHED_OFF", "This is not open online right now.");
    const tree = this.engine.orderTree(this.orderValues(body, dry, deliver), this.lines(body), GUEST, {
      dry,
      readableDish: this.readable("menu_items"),
      readableOption: this.readable("modifiers"),
    });
    // What the demo's offers, the codes typed and the gift card make of it: the order's own figures, as the save would write them.
    const priced: DemoPriced = priceDemoOrder(tree.order, tree.lines, body, { signedIn: this.signIn !== null, cards: this.cards, reward: (typed) => this.points.reward(this.address(), typed) });
    Object.assign(tree.order, priced.figures);
    tree.lines.forEach((one, i) => (one.line["discount"] = priced.lineDiscounts[i] === 0 ? null : priced.lineDiscounts[i]));
    return { ...tree, priced };
  }

  async quote(body: OrderBody, opts: { deliver?: boolean; paidFirst?: boolean } = {}): Promise<QuoteReply> {
    await this.wait(this.latency.quote);
    const tree = this.judged(body, true, opts.deliver);
    return {
      data: quoted(tree.order),
      children: { order_items: tree.lines.map((l) => ({ data: l.line, children: { order_item_modifiers: l.options.map((o) => ({ data: o })) } })) },
      capacity: [{ pool: "orders", state: "available" }],
      exact: true,
      applied: tree.priced.applied,
      told: tree.priced.told,
      payment: tree.priced.payment,
      postings: [],
    };
  }

  async place(body: OrderBody, clientKey: string, opts: { payNow?: boolean; deliver?: boolean; paidFirst?: boolean } = {}): Promise<OrderReply> {
    await this.wait(this.latency.write);
    if (this.fault === "offline") {
      // The request went, the answer did not: the order may be in.
      this.fault = null;
      throw new ApiError(0, "PUBLIC_NETWORK_UNAVAILABLE", "could not reach the kitchen");
    }
    // The pay-now door is open only while the kitchen takes payments online.
    if (opts.payNow === true && !this.payOnline) throw new ApiError(403, "PUBLIC_SWITCHED_OFF", "This is switched off.");
    const first = this.beforePlace;
    this.beforePlace = null;
    first?.(body);
    // A retry of an order already made answers that order, whatever it sends now — without its link.
    const replayed = this.keys.get(clientKey);
    if (replayed !== undefined) return { ...this.reply(replayed), replayed: true };
    // The version of the legal texts the page showed: the newest, or the one before it for two hours after a publish.
    this.legalTexts.check(body.legalVersion);
    // The caps on an order nobody signed in for count every save, refused ones too: only a refusal
    // of the diner's own value (a line's option, a quantity) gives its charge back.
    const charge = this.signIn === null ? this.charge(String(body.values["email"] ?? "").trim().toLowerCase()) : null;
    let tree: ReturnType<DemoDiner["judged"]>;
    try {
      tree = this.judged(body, false, opts.deliver);
    } catch (error) {
      if (charge !== null && error instanceof ApiError && error.code === "PUBLIC_WRITE_REFUSED" && error.params["column"] !== undefined && OWN_VALUE.has(String(error.params["reason"]))) {
        this.charged = this.charged.filter((c) => c !== charge);
      }
      throw error;
    }
    const email = String(tree.order["email"]).toLowerCase();
    if (body.expect !== undefined && Number(body.expect.total).toFixed(2) !== Number(tree.order["total"]).toFixed(2)) {
      throw new ApiError(409, "PUBLIC_PRICE_CHANGED", "The price changed.", {
        total: Number(tree.order["total"]).toFixed(2),
        lines: { order_items: tree.lines.map((l) => ({ data: l.line, children: { order_item_modifiers: l.options.map((o) => ({ data: o })) } })) },
        applied: tree.priced.applied,
      });
    }
    // The person the order is for, found by the address typed, or made with the order's name, language and mobile.
    let customer = this.world.all("customers").find((c) => String(c["email"] ?? "").toLowerCase() === email);
    if (customer === undefined) {
      const language = tree.order["language"];
      const phone = tree.order["phone"];
      customer = this.world.insert("customers", { email, name: tree.order["name"], phone: phone === undefined || phone === "" ? null : phone, language: language === undefined || language === "" ? null : language, opt_in: false, forgotten_at: null, created_at: new Date(this.engine.now).toISOString() });
    }
    // The tick is the diner's yes to the kitchen's news, as Adminium keeps it (here with no consent log); unticked takes nothing back.
    if (tree.order["opt_in"] === true) this.world.update("customers", customer.id, { opt_in: true });
    const token = mintToken();
    // Placed to pay now: made waiting for its payment, as the pay entry's own default makes it.
    const starts = opts.payNow === true ? { status: "paying" } : {};
    // Brought, and nothing is taken at the door: only an order paid in full is the kitchen's.
    if (opts.deliver === true && opts.payNow !== true && doorOf(this.world.settings()) === "none" && Number(tree.priced.payment?.due ?? tree.order["total"]) > 0) throw new ApiError(409, "PUBLIC_WRITE_REFUSED", "It has to be paid first.");
    const { order } = this.engine.writeOrder(tree, GUEST, { customer_id: customer.id, email, link_token: token, ...starts });
    this.keys.set(clientKey, order.id);
    this.linkSession = { orderId: order.id };
    // The codes the order keeps, and the card's payment: taken off the card now, as the save takes it.
    if (tree.priced.applied.length > 0) this.appliedBy.set(order.id, tree.priced.applied);
    for (const typed of tree.priced.codes) this.points.use(this.address() ?? "", typed, order.id);
    for (const typed of tree.priced.codes) this.world.insert("order_codes", { order_id: order.id, typed, code_id: null, voucher_id: null, removed_at: null });
    const card = tree.priced.card;
    if (card !== null) {
      this.cards.spend(card.code, card.amount);
      this.world.insert("payments", { order_id: order.id, card_code: card.code, card_id: null, card_last4: card.code.replace(/[^0-9A-Za-z]/g, "").slice(-4).toUpperCase(), amount: card.amount, card_balance_after: this.cards.balance(card.code), returned: null, kept: card.amount, made_at: new Date(this.engine.now).toISOString(), paid_at: order["placed_at"], made_by: "customer", client_key: null });
    }
    return {
      ...this.reply(order.id),
      link: { key: "link", token },
      applied: tree.priced.applied,
      told: tree.priced.told,
      payment: tree.priced.payment,
      ...(opts.payNow === true ? { payUrl: this.payOnline ? DEMO_PAY_URL : null } : {}),
    };
  }

  /** The demo's Landing pages (`pages.ts`): served only with `?pages=on` (or a preset's), "Our story" live. */
  async landingPages(): Promise<PageEntry[]> {
    await this.wait(this.latency.read);
    return pagesAsked() ? demoPageList() : [];
  }

  async landingPage(address: string): Promise<ServedPage | null> {
    await this.wait(this.latency.read);
    return pagesAsked() ? demoPage(address) : null;
  }

  /** The kitchen's legal texts as the order page reads them (`GET /public/legal`). */
  async legal(): Promise<LegalTexts> {
    await this.wait(this.latency.read);
    return this.legalTexts.read();
  }

  /** The demo's kitchen has texts set up: its provider is the demo's own, and nothing leaves the page. */
  textsOn = true;

  async textsReady(): Promise<boolean> {
    await this.wait(this.latency.read);
    return this.textsOn;
  }

  // ── paying online ───────────────────────────────────────────────────────────

  async payments(): Promise<OnlinePayments> {
    await this.wait(this.latency.read);
    return { online: this.payOnline, test: false };
  }

  /** The order an order door reaches: its own link's, or one of the signed-in diner's. */
  private reached(door: OrderDoor, id: Id): Row {
    const order = this.world.get("orders", id);
    const mine = door === "link" ? this.linkSession?.orderId === id : this.signIn !== null && order?.["customer_id"] === this.signIn.customerId;
    if (order === undefined || !mine) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such order.");
    return order;
  }

  async payLink(door: OrderDoor, id: Id): Promise<string> {
    await this.wait(this.latency.write);
    const order = this.reached(door, id);
    if (order["status"] !== "paying" || !this.payOnline) throw new ApiError(409, "PUBLIC_PAY_REFUSED", "This order cannot be paid now.", { reason: order["status"] !== "paying" ? "not-now" : "off" });
    return DEMO_PAY_URL;
  }

  /** The demo's payments land at once: an order paid online is paid, one still waiting started none. */
  async paymentState(door: OrderDoor, id: Id): Promise<PaymentState | null> {
    await this.wait(this.latency.read);
    const order = this.reached(door, id);
    return this.world.where("payments", (p) => p["order_id"] === order.id && p["method"] === "online").length > 0 ? "paid" : "none";
  }

  async payAtPickup(door: OrderDoor, id: Id): Promise<Row> {
    await this.wait(this.latency.write);
    const order = this.reached(door, id);
    const e = entry("orders", "PATCH", door === "link" ? "link" : undefined);
    const when = (e.writableWhen as Record<string, readonly string[]>)["status"]!;
    // The window rides in the change: an order paid meanwhile, or let go, matches nothing.
    if (order["status"] !== "paying" || !when.includes("paying")) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such order.");
    return project(this.engine.updateOrder(id, { status: "placed" }, GUEST), e.select as readonly string[]);
  }

  /**
   * The demo's pay page: the order waiting for its payment is paid what is
   * left of it, at once, and made new — as Adminium records a payment made
   * online and moves the order. Nothing else is asked, and no money moves.
   */
  demoPay(id: Id): void {
    const order = this.world.get("orders", id);
    if (order === undefined || order["status"] !== "paying") return;
    const due = Number(order["due"] ?? order["total"] ?? 0);
    const at = new Date(this.engine.now).toISOString();
    const ref = `demo_${String(id)}_${String(this.engine.now)}`;
    this.world.insert("payments", { order_id: id, method: "online", card_code: null, card_id: null, card_last4: null, amount: due, card_balance_after: null, returned: 0, refunded_elsewhere: null, kept: due, made_at: at, made_by: null, paid_at: at, payment_ref: ref, provider: "Stripe", client_key: null });
    const paid = Number(order["paid"] ?? 0) + due;
    const cards = Math.max(0, paid - due);
    this.world.update("orders", id, {
      paid,
      paid_in: Number(order["paid_in"] ?? 0) + due,
      due: 0,
      to_pay: 0,
      online_taken: due,
      online_paid: due,
      online_refunded: 0,
      card_paid: cards,
      online_used: 1,
      paid_as: 2,
      prepaid: 0,
      card_used: cards > 0 ? 1 : 0,
      confirm_as: 3,
    });
    this.engine.updateOrder(id, { status: "placed" }, PAYMENT);
  }

  /** Charges the caps for one save by a stranger: an address's rolling day, and one visitor's hour on this entry. */
  private charge(email: string): { email: string; at: number } {
    const anonymous = entry("orders", "POST").anonymous as { perValue: { n: number }; perIpHour: number };
    const now = this.engine.now;
    const day = this.charged.filter((c) => c.email === email && c.at > now - 24 * 3_600_000).length;
    const hour = this.charged.filter((c) => c.at > now - 3_600_000).length;
    if (day >= anonymous.perValue.n || hour >= anonymous.perIpHour) throw new ApiError(409, "PUBLIC_LIMIT_REACHED", "You already have as many of these as can be made online.");
    const charge = { email, at: now };
    this.charged.push(charge);
    return charge;
  }

  /** An order as a create's reply carries it. */
  private reply(id: Id): OrderReply {
    const post = entry("orders", "POST");
    const child = (post.children as Record<string, { select: readonly string[]; children: Record<string, { select: readonly string[] }> }>)["order_items"]!;
    const order = this.world.get("orders", id)!;
    return {
      data: project(order, post.select as readonly string[]),
      children: {
        order_items: this.world
          .where("order_items", (l) => l["order_id"] === id)
          .map((line) => ({
            data: project(line, child.select),
            children: {
              order_item_modifiers: this.world.where("order_item_modifiers", (o) => o["order_item_id"] === line.id).map((o) => ({ data: project(o, child.children["order_item_modifiers"]!.select) })),
            },
          })),
      },
    };
  }

  // ── the order's own link ──────────────────────────────────────────────────────

  async openLink(token: string): Promise<ClaimReply> {
    await this.wait(this.latency.read);
    const order = this.world.all("orders").find((o) => o["link_token"] === token);
    if (order === undefined) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such link.");
    if (order["link_stopped"] === true || (order["link_expires"] !== null && order["link_expires"] !== undefined && toMs(String(order["link_expires"])) < this.engine.now)) {
      throw new ApiError(410, "LINK_EXPIRED", "This link has been stopped or has expired.");
    }
    this.linkSession = { orderId: order.id };
    return { session: `link-${String(order.id)}`, expiresAt: this.engine.now + 30 * 60_000 };
  }

  /** The demo keeps no ingredient stock: its dishes run out by the kitchen's own portions alone. */
  async stock(): Promise<StockWord[]> {
    return [];
  }

  async cardBalance(by: { code: string } | { token: string }): Promise<{ balance: string; expiresOn: string | null } | null> {
    await this.wait(this.latency.read);
    if ("token" in by) return null;
    const balance = this.cards.balance(by.code);
    return balance === null ? null : { balance: balance.toFixed(2), expiresOn: null };
  }

  /** Follow an order placed in this browser, as the confirmation page does. */
  followPlaced(id: Id): void {
    this.linkSession = { orderId: id };
  }

  async linkedOrder(): Promise<OrderWithLines> {
    await this.wait(this.latency.read);
    // No session held (or it lapsed): the order reads as nobody's.
    if (this.linkSession === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such order.");
    return this.withLines(this.linkSession.orderId, "link");
  }

  async cancelLinked(id: Id): Promise<Row> {
    await this.wait(this.latency.write);
    if (this.linkSession?.orderId !== id) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such order.");
    return this.ownCancel(id, entry("orders", "PATCH", "link"));
  }

  /** A diner's own cancel: only to cancelled, only while it is new; the reason is theirs. */
  private ownCancel(id: Id, e: Entry): Row {
    const order = this.world.get("orders", id)!;
    const when = (e.writableWhen as Record<string, readonly string[]>)["status"]!;
    // The window rides in the change itself: an order the kitchen took, or one already cancelled, matches nothing.
    if (!when.includes(String(order["status"]))) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such order.");
    const row = this.engine.updateOrder(id, { status: "cancelled", cancel_code: "self" }, GUEST);
    // The diner's own cancel of a paid order is refunded by itself, unless the kitchen turned that off.
    this.engine.refundCancelled(id, "customer");
    return project(row, e.select as readonly string[]);
  }

  private withLines(id: Id, key?: string): OrderWithLines {
    const e = entry("orders", "GET", key);
    const lineEntry = ENTRIES.find((x) => x.table === "order_items" && (x as { key?: string }).key === key)!;
    const optionEntry = ENTRIES.find((x) => x.table === "order_item_modifiers" && (x as { key?: string }).key === key)!;
    const order = this.world.get("orders", id)!;
    const paymentEntry = ENTRIES.find((x) => x.table === "payments" && (x as { key?: string }).key === key);
    const applied = this.appliedBy.get(id);
    return {
      order: project(order, e.select as readonly string[]),
      payments: this.world.where("payments", (p) => p["order_id"] === id).map((p) => project(p, paymentEntry?.select as readonly string[] | undefined)),
      ...(applied === undefined ? {} : { applied }),
      lines: this.world
        .where("order_items", (l) => l["order_id"] === id)
        .sort(byPosition)
        .map((line) =>
          Object.assign(project(line, lineEntry.select as readonly string[]), {
            options: this.world.where("order_item_modifiers", (o) => o["order_item_id"] === line.id).map((o) => project(o, optionEntry.select as readonly string[])),
          }),
        ),
    };
  }

  // ── signing in ──────────────────────────────────────────────────────────────

  async requestSignIn(email: string): Promise<{ sentTo: string }> {
    await this.wait(this.latency.write);
    if (!EMAIL.test(email.trim())) throw new ApiError(400, "PUBLIC_WRITE_REFUSED", "That address cannot be used.");
    this.challenge = { email: email.trim().toLowerCase(), tries: 0 };
    return { sentTo: maskAddress(email.trim()) };
  }

  private open(customer: Row): ClaimReply {
    this.signIn = { customerId: customer.id, at: this.engine.now };
    this.challenge = null;
    const name = String(customer["name"] ?? "").trim();
    return { session: `person-${String(customer.id)}`, expiresAt: this.engine.now + 30 * 60_000, ...(name === "" ? {} : { firstName: name.split(/\s+/)[0]! }) };
  }

  private person(email: string): Row | undefined {
    return this.world.all("customers").find((c) => String(c["email"] ?? "").toLowerCase() === email.toLowerCase());
  }

  async verifyLink(token: string): Promise<ClaimReply> {
    await this.wait(this.latency.write);
    // The demo's email always went to Kwame, whatever address was typed.
    const customer = token === DEMO_SIGN_IN.token ? this.person(this.challenge?.email ?? "kwame.b@mail.example") ?? this.person("kwame.b@mail.example") : undefined;
    if (customer === undefined) throw new ApiError(410, "LINK_EXPIRED", "This link has expired. Ask for a new one.");
    return this.open(customer);
  }

  async verifyCode(email: string, code: string): Promise<ClaimReply> {
    await this.wait(this.latency.write);
    const address = email.trim().toLowerCase();
    // Ten wrong codes in a day lock the address's code path (its emailed link still opens).
    const now = this.engine.now;
    if (this.wrongCodes.filter((w) => w.email === address && w.at > now - 24 * 3_600_000).length >= 10) throw new ApiError(403, "PUBLIC_CLAIM_LOCKED", "Too many tries today. Use the link in the email instead.");
    const c = this.challenge;
    // A code lasts five tries: then it has expired, as one never sent has.
    if (c === null || c.email !== address || c.tries >= 5) throw new ApiError(410, "PUBLIC_CODE_EXPIRED", "That code has expired. Ask for a new link.");
    if (code !== DEMO_SIGN_IN.code) {
      c.tries += 1;
      this.wrongCodes.push({ email: address, at: now });
      throw new ApiError(403, "PUBLIC_CODE_WRONG", "That code isn't right.", { triesLeft: Math.max(0, 5 - c.tries) });
    }
    const customer = this.person(c.email) ?? this.person("kwame.b@mail.example")!;
    return this.open(customer);
  }

  async pointsProgram(): Promise<PointsProgram | null> {
    await this.wait(this.latency.read);
    return this.points.program;
  }
  async myPoints(): Promise<MyPoints> {
    await this.wait(this.latency.read);
    const email = this.address();
    if (email === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such record.");
    const mine = this.points.mine(email);
    // As an Offers that tells a guest the reason of a change by hand says it; none was made here.
    return { ...mine, entries: mine.entries.map((entry) => ({ said: null, ...entry })) };
  }
  async pointsAct(act: PointsAct): Promise<void> {
    await this.wait(this.latency.write);
    const email = this.address();
    if (email === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such record.");
    this.points.act(email, act);
  }

  async signedIn() {
    if (this.signIn === null) return null;
    const customer = this.world.get("customers", this.signIn.customerId);
    if (customer === undefined || customer["email"] === null) return null;
    return { email: String(customer["email"]), name: (customer["name"] as string | null) ?? null, at: new Date(this.signIn.at).toISOString() };
  }

  private mine(): Id {
    // No session held (or it lapsed): the diner's own rows read as nobody's.
    if (this.signIn === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such record.");
    return this.signIn.customerId;
  }

  async myOrders(): Promise<OrderWithLines[]> {
    await this.wait(this.latency.read);
    const customer = this.mine();
    return this.world
      .where("orders", (o) => o["customer_id"] === customer)
      .sort((a, b) => toMs(String(b["placed_at"])) - toMs(String(a["placed_at"])))
      .map((o) => this.withLines(o.id));
  }

  async cancelMine(id: Id): Promise<Row> {
    await this.wait(this.latency.write);
    const customer = this.mine();
    const order = this.world.get("orders", id);
    if (order === undefined || order["customer_id"] !== customer) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such order.");
    return this.ownCancel(id, entry("orders", "PATCH"));
  }

  async signOut(): Promise<void> {
    this.signIn = null;
  }

  async signOutEverywhere(): Promise<void> {
    await this.wait(this.latency.write);
    this.mine();
    this.signIn = null;
  }

  async forget(): Promise<void> {
    await this.wait(this.latency.write);
    const customer = this.mine();
    // Deleting is asked of a fresh sign-in only.
    if (this.engine.now - this.signIn!.at > 10 * 60_000) throw new ApiError(403, "PUBLIC_CODE_STEP_UP", "Sign in again to do this.");
    const e = entry("customers", "GET");
    const forget = (e as { forget: { columns: readonly string[]; stamp: string; links?: true } }).forget;
    // A yes/no is emptied to no: the newsletter taken back with the rest.
    this.world.update("customers", customer, { ...Object.fromEntries(forget.columns.map((c) => [c, YES_NO_NAMES.has(c) ? false : null])), [forget.stamp]: new Date(this.engine.now).toISOString() });
    // Every link their orders were emailed with is made afresh, so the old ones open nothing.
    if (forget.links === true) {
      for (const order of this.world.where("orders", (o) => o["customer_id"] === customer && o["link_token"] !== null)) this.world.update("orders", order.id, { link_token: mintToken() });
      this.linkSession = null;
    }
    this.signIn = null;
  }

  // ── a large order ─────────────────────────────────────────────────────────────

  reviewSource(): RvSource {
    return this.reviews.source();
  }

  readReviewLink(token: string): Promise<RvOpen> {
    return this.reviews.readLink(token);
  }

  sendReviewLink(token: string, review: RvSent): Promise<RvTaken> {
    return this.reviews.send(token, review);
  }

  async enquire(values: Record<string, unknown>, clientKey: string): Promise<Row> {
    await this.wait(this.latency.write);
    const e = entry("enquiries", "POST");
    const known = this.keys.get(`enquiry:${clientKey}`);
    if (known !== undefined) return project(this.world.get("enquiries", known)!, e.select as readonly string[]);
    const writable = new Set(e.writable as readonly string[]);
    const row: Record<string, unknown> = {};
    for (const [column, value] of Object.entries(values)) {
      if (column === "client_key") continue;
      if (!writable.has(column)) throw refusedWrite();
      row[column] = typeof value === "string" ? value.trim() : value;
    }
    for (const column of e.requires as readonly string[]) if (row[column] === undefined || row[column] === null || row[column] === "") throw refusedValue(column);
    const heads = Number(row["heads"]);
    const range = MANIFEST_RULES.validation.enquiries.heads;
    if (!Number.isInteger(heads) || heads < range.min || heads > range.max) throw refusedValue("heads", heads < range.min ? "too-small" : "too-large");
    if (!EMAIL.test(String(row["email"]))) throw refusedValue("email", "format");
    if (!PHONE.test(String(row["phone"]))) throw refusedValue("phone", "format");
    for (const entry of (e.anonymous as { plainText: readonly PlainTextColumn[] }).plainText) {
      const column = columnOf(entry);
      if (!linkFreeText(row[column] === "" ? null : row[column], ruleOf(entry))) throw refusedValue(column);
    }
    const seq = this.world.nextNumber("enquiries", "ref_seq");
    const written = this.world.insert("enquiries", {
      ...row,
      heads,
      ref_seq: seq,
      ref: `${MANIFEST_RULES.formats.enquiries.ref.prefix}${String(seq).padStart(MANIFEST_RULES.formats.enquiries.ref.pad, "0")}`,
      status: "new",
      staff_note: null,
      handled_by: null,
      created_at: new Date(this.engine.now).toISOString(),
    });
    this.engine.produce("enquiries", null, written);
    this.keys.set(`enquiry:${clientKey}`, written.id);
    return project(written, e.select as readonly string[]);
  }
}

const byPosition = (a: Row, b: Row) => Number(a["position"] ?? 0) - Number(b["position"] ?? 0) || a.id - b.id;

/** A dry run shows figures only: no key, no number, no code. */
function quoted(order: Record<string, unknown>): Record<string, unknown> {
  const { number: _n, number_seq: _s, link_token: _t, client_key: _k, ...figures } = order;
  return figures;
}

/** `kwame.b@mail.example` → `k…@mail.example`: enough to recognise, no more. */
/** The big mail providers, whose name tells nobody where a person works: shown whole. */
const PROVIDERS = new Set(
  "gmail.com googlemail.com outlook.com hotmail.com hotmail.co.uk live.com msn.com yahoo.com yahoo.co.uk yahoo.fr icloud.com me.com mac.com aol.com proton.me protonmail.com gmx.de gmx.net web.de t-online.de orange.fr free.fr laposte.net seznam.cz qq.com 163.com 126.com yandex.ru".split(" "),
);

/** The address as the page may show it, as Adminium masks it: its first letter, and the domain's. */
function maskAddress(address: string): string {
  const [local = "", domain = ""] = address.trim().toLowerCase().split("@");
  const head = `${local.slice(0, 1)}•••`;
  if (PROVIDERS.has(domain)) return `${head}@${domain}`;
  const dot = domain.lastIndexOf(".");
  return `${head}@${domain.slice(0, 1)}•••${dot === -1 ? "" : domain.slice(dot)}`;
}

/** An unguessable code for an order's own link (16 characters, Crockford base 32). */
function mintToken(): string {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => alphabet[b % 32]).join("");
}
