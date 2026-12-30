/**
 * The order page's door into a real Adminium: the public API through the
 * kitchen's two browser keys, one client each — the `customer` key (the menu,
 * the hours, what is still free, placing an order, signing in, a large-order
 * enquiry) and the `link` key (the one order its own link opens). A session
 * belongs to the key that opened it, so each client holds its own.
 *
 * Every figure is Adminium's: an order's price is its dry run, a placed
 * order's total the row it wrote, what is free the availability answer.
 * Placing sends the total the diner was shown and a retry key; a retry of an
 * order already made answers that order.
 *
 * A session is kept for the tab (its own storage, one slot per key), so a
 * reload — and an emailed sign-in link always lands on a fresh page — keeps
 * the diner signed in. Signing out, a session ended elsewhere and a session
 * found gone all empty the slot: a tab never signs back in by itself.
 */
import { createPublicClient, pictureUrl, PublicApiError, type HeldSession, type PublicClient, type PublicConfig as ClientConfig } from "@adminiumjs/public-client";

import { EARS, isSurfaceRefusal, listenForSurface, type SurfaceEars } from "../app/gate.ts";
import { readPages, type PageEntry, type PagesAt, type ServedPage } from "../app/pages.ts";
import { mountKey } from "../lib/mountKey.ts";
import { withYesNo } from "./columnKinds.ts";
import type { DinerPort, Menu, OrderWithLines } from "./ports.ts";
import { venueDay } from "../lib/venueTime.ts";
import { levelsOf, myPointsOf, pointsKnown, rewardsOf, rulesOf, settingsRulesOf, type MyPoints, type PointsAct, type PointsProgram } from "./points.ts";
import { POINTS_REFS, publicRefs, REVIEW_REFS, type Refs } from "./publicRefs.ts";
import { reviewsSource, takenOf, type RvOpen, type RvSent, type RvSource, type RvTaken } from "../reviews-module/index.ts";
import type { OrderDoor } from "./ports.ts";
import { ApiError, LEGAL_KINDS, NO_LEGAL, type Applied, type ClaimReply, type DishState, type Id, type LegalTexts, type OnlinePayments, type OrderBody, type PaymentState, type OrderReply, type PublicConfig, type QuoteReply, type Row, type SlotTime, type StockWord } from "./wire.ts";

/** What the door needs to start: the address, the customer key, the tables' real names and the other keys. */
export interface DinerServed {
  baseUrl: string;
  publishableKey: string;
  tables?: Record<string, string>;
  publicKeys?: Record<string, string>;
  /** A rehearsal's staff token (see `publicConfig.ts`): only for someone who manages payments, rehearsing. */
  csrfToken?: string;
  /** Where this install's live Landing pages are read (the config's `pages`); absent: the order page shows none. */
  pages?: PagesAt;
  /** The add-ons in use for this install, as its public config names them: only that they are there. */
  addOns?: Record<string, unknown>;
}

export interface DinerDoorOptions {
  /** Test seam; `globalThis.fetch` otherwise. */
  fetch?: typeof fetch;
  /** The tab's storage, or none (a private window, a test). */
  storage?: Storage | null;
  clock?: () => number;
  /** What hears the customer surface's refusals (tests); the order page's own gate by default (`../app/gate.ts`). */
  ears?: SurfaceEars;
}

/** A sign-in session idles out after half an hour, sliding on use, and lasts twelve hours at most. */
const IDLE_MS = 30 * 60_000;
const CAP_MS = 12 * 60 * 60_000;
const PAGE = 200;

/** A session as the tab keeps it: the client's, and when it was opened (the wire never says). */
interface Kept extends HeldSession {
  at: number;
}

/** The tab's storage, or none. */
export function tabStorage(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

/**
 * The client's refusal as the screens read one: its status, its code, what it said beside. A moved legal texts
 * version carries the newest number as the client hands it on (`legalVersionMoved.latest`, 0.3.87+); a sign-in link
 * for another customer surface, that surface's address (`home`).
 */
function asApiError(error: unknown): unknown {
  if (error instanceof PublicApiError) {
    const moved = error.legalVersionMoved;
    // A sign-in link (or its code) for another customer surface: where the same link opens (`home`, 0.3.83+).
    const elsewhere = error.elsewhere;
    return new ApiError(error.status, error.code, error.message, { ...error.params, ...(moved === null ? {} : { latest: moved.latest }), ...(elsewhere === null || elsewhere === undefined ? {} : { home: elsewhere.home }) });
  }
  return error;
}

/** The add-on's gift cards, as its entries on the page's key are named. */
const OFFERS_CARDS = "offers_gift_cards";

async function answer<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw asApiError(error);
  }
}

const byPosition = (a: Row, b: Row) => Number(a["position"] ?? 0) - Number(b["position"] ?? 0) || Number(a.id) - Number(b.id);
const gone = () => new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such record.");

export class AdminiumDiner implements DinerPort {
  private readonly served: DinerServed;
  private readonly refs: Refs;
  private readonly storage: Storage | null;
  private readonly clock: () => number;
  private readonly customer: PublicClient;
  private readonly link: PublicClient | null;
  private config$: Promise<ClientConfig> | null = null;
  /** The kitchen's live Landing pages, read beside the order page as plain data (`../app/pages.ts`); null: none served. */
  private readonly pagesRead: ReturnType<typeof readPages> | null;

  /** The fetch every call goes through, heard by the customer surface's gate. */
  private readonly fetchImpl: typeof fetch;

  constructor(served: DinerServed, options: DinerDoorOptions = {}) {
    this.served = served;
    // Every answer heard for the customer surface's own reasons (`../app/gate.ts`): a refusal moves the gate. The
    // answer reaches the client untouched.
    const fetchImpl = listenForSurface(options.fetch ?? ((input, init) => globalThis.fetch(input, init)), options.ears ?? EARS);
    this.fetchImpl = fetchImpl;
    this.pagesRead = served.pages === undefined ? null : readPages(served.pages, fetchImpl);
    this.refs = publicRefs(served.tables);
    this.storage = options.storage === undefined ? tabStorage() : options.storage;
    this.clock = options.clock ?? Date.now;
    const client = (name: string, publishableKey: string, humanCheck: PublicClientHumanCheck) =>
      createPublicClient({
        baseUrl: served.baseUrl,
        publishableKey,
        fetch: fetchImpl,
        humanCheck,
        ...(served.csrfToken === undefined ? {} : { csrfToken: served.csrfToken }),
        ...this.seed(name),
        onSessionChange: (session) => this.keep(name, session),
        onSessionEnded: () => this.keep(name, null),
      });
    const customer = client("customer", served.publishableKey, { refs: [this.refs.place, this.refs.placeToPay, this.refs.deliver, this.refs.deliverToPay, this.refs.enquire], claim: true });
    if (customer === null) throw new Error("The order page's key could not be used.");
    this.customer = customer;
    const linkKey = served.publicKeys?.["link"] ?? null;
    // The link's key reads its order with no check; starting its payment owes one, which the client asks for itself.
    this.link = linkKey === null ? null : client("link", linkKey, { refs: [] });
  }

  // ── the tab's sessions ──────────────────────────────────────────────────────

  private slot(name: string): string {
    // Per install, as the cart is: a later install's claim is not this one's.
    return mountKey(`ordering.session.${name}`);
  }
  private kept(name: string): Kept | null {
    try {
      const raw = this.storage?.getItem(this.slot(name)) ?? null;
      if (raw === null) return null;
      const value = JSON.parse(raw) as Partial<Kept>;
      return typeof value.token === "string" && typeof value.expiresAt === "number" && typeof value.at === "number" && (value.level === "lookup" || value.level === "verified")
        ? { token: value.token, expiresAt: value.expiresAt, level: value.level, at: value.at }
        : null;
    } catch {
      return null;
    }
  }
  /** The kept session a client starts with, while it has not run out. */
  private seed(name: string): { session?: HeldSession } {
    const held = this.kept(name);
    return held === null || held.expiresAt <= this.clock() ? {} : { session: { token: held.token, expiresAt: held.expiresAt, level: held.level } };
  }
  private keep(name: string, session: HeldSession | null): void {
    try {
      if (session === null) {
        this.storage?.removeItem(this.slot(name));
        return;
      }
      const before = this.kept(name);
      const at = before !== null && before.token === session.token ? before.at : this.clock();
      this.storage?.setItem(this.slot(name), JSON.stringify({ ...session, at }));
    } catch {
      // storage refused (full, blocked): the client's own copy lasts until the page goes
    }
  }
  /**
   * A sign-in session slides on the server with every use, up to its cap; the
   * client keeps the half hour it was opened with. After a use, the kept one
   * slides too — the server still decides, and a session it has ended reads as gone.
   */
  private slide(): void {
    const held = this.kept("customer");
    if (held === null) return;
    const expiresAt = Math.min(this.clock() + IDLE_MS, held.at + CAP_MS);
    try {
      this.storage?.setItem(this.slot("customer"), JSON.stringify({ ...held, expiresAt }));
    } catch {
      // as above
    }
  }
  private dropAll(): void {
    this.keep("customer", null);
    this.keep("link", null);
  }

  // ── reading ─────────────────────────────────────────────────────────────────

  /** The kitchen's live Landing pages, in Adminium's order; none while Adminium serves none to this install. */
  landingPages(): Promise<PageEntry[]> {
    return this.pagesRead === null ? Promise.resolve([]) : this.pagesRead.list();
  }

  /** One live Landing page by its address; null for any that isn't (a draft, switched off, never made). */
  landingPage(address: string): Promise<ServedPage | null> {
    return this.pagesRead === null ? Promise.resolve(null) : this.pagesRead.page(address);
  }

  private async list(client: PublicClient, ref: string): Promise<Row[]> {
    const rows: Row[] = [];
    for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
      const page = await client.list<Row>(ref, { limit: PAGE, offset });
      /*
       * Yes/no columns as booleans. On SQLite and MySQL the public API
       * answered 0 and 1 (before Adminium 0.3.9, and after it for an install
       * not yet updated), and the page tests `!== false`: "Taking online
       * orders" off and a closed weekday never reached the diner.
       */
      rows.push(...page.data.map(withYesNo));
      if (page.data.length < PAGE) break;
    }
    return rows;
  }

  private clientConfig(): Promise<ClientConfig> {
    this.config$ ??= this.customer.config().catch((error: unknown) => {
      this.config$ = null;
      throw error;
    });
    return this.config$;
  }

  /** A picture column's address, through the public pictures route; null when the row has none. */
  private async picture(ref: string, row: Row, column: string): Promise<string | null> {
    const id = row["id"];
    if (id === undefined || id === null) return null;
    return pictureUrl(this.served.baseUrl, await this.clientConfig(), ref, String(id), column, row[column]);
  }

  config(): Promise<PublicConfig> {
    return answer(async () => {
      const c = await this.customer.config();
      this.config$ = Promise.resolve(c);
      // Offers & gift cards joins the page's key with its own entry while it is in use for the app: that is how the page knows.
      const offers = Object.keys(c.refs).some((ref) => ref.startsWith(OFFERS_CARDS));
      return { timezone: c.timezone, currency: c.currency, ...(c.now === undefined ? {} : { now: c.now }), offers, deliveries: this.served.addOns?.["deliveries"] !== undefined && this.refs.deliver in c.refs };
    });
  }

  settings(): Promise<Row> {
    return answer(async () => {
      const row = (await this.list(this.customer, this.refs.settings))[0];
      if (row === undefined) throw gone();
      const out: Row = { ...row };
      for (const column of ["photo_hero", "photo_street", "photo_closed", "photo_store"]) out[column] = await this.picture(this.refs.settings, row, column);
      return out;
    });
  }

  /**
   * A read the customer surface may keep from this visitor: behind its gate it is none, and the order page draws the
   * gate with the kitchen's name, phone and look (the settings are open on every surface). Any other refusal stands.
   */
  private gated<T>(run: () => Promise<T>, none: T): Promise<T> {
    return answer(run).catch((error: unknown) => {
      if (isSurfaceRefusal(error)) return none;
      throw error;
    });
  }

  menu(): Promise<Menu> {
    return this.gated(async () => {
      const [categories, items, groups, options] = await Promise.all(
        [this.refs.categories, this.refs.dishes, this.refs.groups, this.refs.options].map((ref) => this.list(this.customer, ref)),
      );
      const pictured = await Promise.all(items!.map(async (item) => ({ ...item, image: await this.picture(this.refs.dishes, item, "image") })));
      return { categories: categories!.sort(byPosition), items: pictured.sort(byPosition), groups: groups!.sort(byPosition), options: options!.sort(byPosition) };
    }, { categories: [], items: [], groups: [], options: [] });
  }

  hours(): Promise<Row[]> {
    return this.gated(() => this.list(this.customer, this.refs.hours), []);
  }

  closures(): Promise<Row[]> {
    return this.gated(() => this.list(this.customer, this.refs.closures), []);
  }

  slots(date: string): Promise<SlotTime[]> {
    return this.gated(async () => (await this.customer.availability(this.refs.slots, date, 1)).map((slot) => ({ time: slot.time, state: slot.state })), []);
  }

  dishes(date: string, qty?: number): Promise<DishState[]> {
    return this.gated(async () =>
      (await this.customer.parentAvailability(this.refs.portions, { date, ...(qty === undefined ? {} : { qty }) })).map((dish) => ({
        id: dish.id,
        state: dish.state,
        ...(dish.left === undefined ? {} : { left: dish.left }),
      })),
    [],
    );
  }

  stock(dishIds: readonly Id[]): Promise<StockWord[]> {
    return answer(async () => {
      if (dishIds.length === 0) return [];
      try {
        const rows = await this.customer.parentAvailability(this.refs.stock, { under: dishIds.slice(0, 60).map(String) } as never);
        return rows.map((row) => {
          const said = row as unknown as { id: string; state: string; left?: number | string };
          const state: StockWord["state"] = said.state === "out" ? "out" : said.state === "low" ? "low" : "in";
          return { id: String(said.id), state, ...(said.left === undefined ? {} : { left: Number(said.left) }) };
        });
      } catch {
        // Inventory is not in use here (or cannot answer): the page says nothing of stock, and the save is what judges.
        return [];
      }
    });
  }

  // ── the legal texts ─────────────────────────────────────────────────────────

  /**
   * The kitchen's legal texts (`client.legal()`, never cached): the newest version, its texts by kind, the business. A
   * read refused or not answered reads as none kept, and the page says what it can without them.
   */
  async legal(): Promise<LegalTexts> {
    try {
      const got = await this.customer.legal();
      const texts: LegalTexts["texts"] = {};
      for (const kind of LEGAL_KINDS) {
        const body = got.texts[kind]?.body;
        if (typeof body === "string" && body.trim() !== "") texts[kind] = body;
      }
      const who = got.identity;
      const business = who === null ? null : { ...(who.name === undefined ? {} : { name: who.name }), ...(who.address === undefined ? {} : { address: who.address }), ...(who.email === undefined ? {} : { email: who.email }), ...(who.phone === undefined ? {} : { phone: who.phone }) };
      return { version: typeof got.version === "number" ? got.version : null, texts, business };
    } catch {
      return NO_LEGAL;
    }
  }

  /**
   * The column an order placed through `ref` sends the version of the texts it showed in, as this install's own config
   * names it; null where it names none (an install still on 0.3.4, served this build), so nothing is sent.
   */
  private async legalColumn(ref: string): Promise<string | null> {
    try {
      const column = (await this.clientConfig()).legal?.legalVersion?.[ref];
      return typeof column === "string" && column !== "" ? column : null;
    } catch {
      return null;
    }
  }

  // ── placing an order ────────────────────────────────────────────────────────

  async areas(): Promise<Row[]> {
    try {
      if (!(this.refs.areas in (await this.clientConfig()).refs)) return [];
      return (await this.list(this.customer, this.refs.areas)).sort(byPosition);
    } catch {
      return [];
    }
  }

  myAddresses(): Promise<Row[]> {
    return answer(async () => (await this.list(this.customer, this.refs.addresses)).sort((a, b) => Number(b.id) - Number(a.id)));
  }

  saveAddress(values: Record<string, string>): Promise<Row> {
    return answer(() => this.customer.create<Row>(this.refs.addresses, values));
  }

  dropAddress(id: Id): Promise<void> {
    // Taken off the list and emptied in one save: nothing of it stays.
    return answer(async () => void (await this.customer.update<Row>(this.refs.addresses, String(id), { address_line1: null, address_line2: null, postcode: null, town: null, door_note: null, kept: false })));
  }

  quote(body: OrderBody, opts: { deliver?: boolean; paidFirst?: boolean } = {}): Promise<QuoteReply> {
    // A price the diner was shown goes with the save alone: a dry run carrying one is refused.
    return answer(async () => {
      const quote = await this.customer.quote(opts.deliver !== true ? this.refs.place : opts.paidFirst === true ? this.refs.deliverToPay : this.refs.deliver, { values: body.values, children: body.children });
      return { data: quote.data, children: quote.children as QuoteReply["children"], capacity: quote.capacity, exact: quote.exact, applied: quote.applied, told: quote.told, payment: quote.payment, postings: quote.postings };
    });
  }

  place(body: OrderBody, clientKey: string, opts: { payNow?: boolean; deliver?: boolean; paidFirst?: boolean } = {}): Promise<OrderReply> {
    return answer(async () => {
      const ref = opts.deliver === true ? (opts.payNow === true || opts.paidFirst === true ? this.refs.deliverToPay : this.refs.deliver) : opts.payNow === true ? this.refs.placeToPay : this.refs.place;
      // The version of the legal texts the page showed, only where this install's config names its column for this door.
      const column = body.legalVersion === undefined ? null : await this.legalColumn(ref);
      const made = await this.customer.createTree<Row>(ref, {
        values: { ...body.values, client_key: clientKey, ...(column === null ? {} : { [column]: String(body.legalVersion) }) },
        children: body.children,
        ...(body.expect === undefined ? {} : { expect: body.expect }),
      });
      // The order's own link, and a session on it already open: the confirmation follows the order at once.
      if (made.link !== null && this.link !== null && made.link.session !== null && made.link.expiresAt !== null) {
        this.link.adoptSession({ token: made.link.session, expiresAt: made.link.expiresAt, level: "verified" });
      }
      // It had to wait for its payment, and gift cards paid all of it: nothing is left for a pay page, so it is new now.
      const waits = made.data["status"] === "paying" && Number(made.payment?.due ?? made.data["to_pay"] ?? 1) <= 0;
      if (opts.payNow !== true && waits) made.data = { ...made.data, ...(await this.payAtPickup(made.link === null ? "account" : "link", made.data.id)) };
      return {
        data: made.data,
        children: made.children as OrderReply["children"],
        ...(made.replayed ? { replayed: true as const } : {}),
        ...(made.link === null ? {} : { link: { key: made.link.key, token: made.link.token } }),
        // From the save, never from the quote before it.
        applied: made.applied,
        told: made.told,
        payment: made.payment,
        ...(opts.payNow === true ? { payUrl: made.payUrl } : {}),
      };
    });
  }

  // ── texts ───────────────────────────────────────────────────────────────────

  /** Whether a text can come at all, as Adminium says it (`client.texts.ready()`): the box for the ready text is drawn only then. */
  async textsReady(): Promise<boolean> {
    try {
      return (await this.customer.texts.ready()) === true;
    } catch {
      return false;
    }
  }

  // ── paying online ───────────────────────────────────────────────────────────

  async payments(): Promise<OnlinePayments> {
    try {
      const said = await this.customer.payments.available();
      return { online: said.online === true, test: said.test === true };
    } catch {
      return { online: false, test: false };
    }
  }

  /** The door an order was read through: its client, and its entry. */
  private door(door: OrderDoor): { client: PublicClient; ref: string } {
    return door === "link" ? { client: this.linkClient(), ref: this.refs.linkOrder } : { client: this.customer, ref: this.refs.myOrders };
  }

  payLink(door: OrderDoor, id: Id): Promise<string> {
    return answer(async () => {
      const { client, ref } = this.door(door);
      return (await client.payments.start(ref, String(id))).payUrl;
    });
  }

  async paymentState(door: OrderDoor, id: Id): Promise<PaymentState | null> {
    try {
      const { client, ref } = this.door(door);
      return (await client.payments.state(ref, String(id))).state;
    } catch {
      // No answer (the connection, a limit): the page says what it last knew, and asks again.
      return null;
    }
  }

  payAtPickup(door: OrderDoor, id: Id): Promise<Row> {
    return answer(() => {
      const { client, ref } = this.door(door);
      return client.update<Row>(ref, String(id), { status: "placed" });
    });
  }

  // ── the order's own link ────────────────────────────────────────────────────

  private linkClient(): PublicClient {
    if (this.link === null) throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "This page cannot open an order's own link.");
    return this.link;
  }

  openLink(token: string): Promise<ClaimReply> {
    return answer(async () => {
      const link = this.linkClient();
      const opened = await link.openShared(token);
      if (opened === "unknown") throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "No such link.");
      if (opened === "closed") throw new ApiError(410, "LINK_EXPIRED", "This link has been stopped or has expired.");
      const session = link.session();
      return { session: session?.token ?? "", expiresAt: session?.expiresAt ?? 0 };
    });
  }

  /**
   * An order with its lines, from three lists read through one key — and what
   * gift cards paid of it (`payments`, a fourth list) and, for one order
   * (`priced`), the reductions it was saved with as Adminium names them.
   */
  private async withLines(client: PublicClient, refs: [string, string, string], only?: Id, more: { payments?: string; priced?: boolean } = {}): Promise<OrderWithLines[]> {
    const [orders, lines, options] = await Promise.all(refs.map((ref) => this.list(client, ref)));
    const optionsOf = (lineId: unknown) => options!.filter((o) => o["order_item_id"] === lineId);
    // A door from before gift cards has no such list: the order is still read.
    const payments = more.payments === undefined ? [] : await this.list(client, more.payments).catch(() => [] as Row[]);
    const kept = orders!.filter((order) => only === undefined || order.id === only);
    const applied = new Map<Id, Applied[]>();
    if (more.priced === true) {
      for (const order of kept) {
        const read = await client.getPriced<Row>(refs[0], String(order.id)).catch(() => null);
        if (read?.applied != null) applied.set(order.id, read.applied);
      }
    }
    return kept
      .map((order) => ({
        order,
        payments: payments.filter((payment) => payment["order_id"] === order.id),
        ...(applied.has(order.id) ? { applied: applied.get(order.id)! } : {}),
        lines: lines!
          .filter((line) => line["order_id"] === order.id)
          .sort(byPosition)
          .map((line) => Object.assign({ ...line }, { options: optionsOf(line.id) })),
      }));
  }

  linkedOrder(): Promise<OrderWithLines> {
    return answer(async () => {
      const link = this.linkClient();
      if (link.session() === null) throw gone();
      const [order] = await this.withLines(link, [this.refs.linkOrder, this.refs.linkLines, this.refs.linkOptions], undefined, { payments: this.refs.linkPayments, priced: true });
      if (order === undefined) throw gone();
      return order;
    });
  }

  cardBalance(by: { code: string } | { token: string }): Promise<{ balance: string; expiresOn: string | null } | null> {
    return answer(async () => {
      // The emailed link opens the card through Offers & gift cards' own key, which this page is handed by its purpose.
      if ("token" in by) return null;
      const config = await this.clientConfig();
      const ref = Object.keys(config.refs).find((name) => name.startsWith(OFFERS_CARDS));
      if (ref === undefined) return null;
      try {
        const [card] = (await this.customer.list<Row>(ref, { limit: 1, code: by.code })).data;
        // Any state but "active" reads as no card at all; a balance of nothing is a balance.
        if (card === undefined || (card["status"] !== undefined && card["status"] !== "active")) return null;
        const expires = card["expires_on"] ?? card["expires_at"] ?? null;
        return { balance: String(card["balance"] ?? "0"), expiresOn: expires === null ? null : String(expires).slice(0, 10) };
      } catch (error) {
        const refused = asApiError(error) as ApiError;
        if (refused.code === "PUBLIC_REF_NOT_FOUND" || refused.status === 404) return null;
        throw refused;
      }
    });
  }

  cancelLinked(id: Id): Promise<Row> {
    // The reason is the diner's own: said with the cancel, as the entry allows only that one.
    return answer(() => this.linkClient().update<Row>(this.refs.linkOrder, String(id), { status: "cancelled", cancel_code: "self" }));
  }

  // ── signing in ──────────────────────────────────────────────────────────────

  requestSignIn(email: string, lang?: string): Promise<{ sentTo: string }> {
    return answer(async () => {
      return { sentTo: (await this.customer.requestLink({ email: email.trim(), ...(lang === undefined ? {} : { lang }) })).sentTo };
    });
  }

  verifyLink(token: string): Promise<ClaimReply> {
    return answer(async () => {
      const firstName = await this.customer.peekLink(token);
      if (!(await this.customer.openLink(token))) throw new ApiError(410, "LINK_EXPIRED", "This link has expired. Ask for a new one.");
      const session = this.customer.session();
      return { session: session?.token ?? "", expiresAt: session?.expiresAt ?? 0, ...(firstName === null ? {} : { firstName }) };
    });
  }

  verifyCode(email: string, code: string): Promise<ClaimReply> {
    return answer(async () => {
      const result = await this.customer.verifyLinkCode({ email: email.trim(), code });
      if (!result.ok) throw new ApiError(403, "PUBLIC_CODE_WRONG", "That code isn't right.", { triesLeft: result.triesLeft });
      const session = this.customer.session();
      return { session: session?.token ?? "", expiresAt: session?.expiresAt ?? result.expiresAt };
    });
  }

  async signedIn(): Promise<{ email: string; name: string | null; at: string } | null> {
    if (this.customer.session() === null) return null;
    try {
      const row = (await this.list(this.customer, this.refs.account))[0];
      if (row === undefined) {
        this.keep("customer", null);
        return null;
      }
      this.slide();
      const email = row["email"] as string | null;
      if (email === null) return null;
      const at = this.kept("customer")?.at ?? this.clock();
      return { email, name: (row["name"] as string | null) ?? null, at: new Date(at).toISOString() };
    } catch (error) {
      const refused = asApiError(error);
      if (refused instanceof ApiError && refused.status === 404) {
        this.keep("customer", null);
        return null;
      }
      throw refused;
    }
  }

  myOrders(): Promise<OrderWithLines[]> {
    return answer(async () => {
      if (this.customer.session() === null) throw gone();
      const orders = await this.withLines(this.customer, [this.refs.myOrders, this.refs.myLines, this.refs.myOptions]);
      this.slide();
      return orders.sort((a, b) => Date.parse(String(b.order["placed_at"])) - Date.parse(String(a.order["placed_at"])));
    });
  }

  cancelMine(id: Id): Promise<Row> {
    return answer(() => this.customer.update<Row>(this.refs.myOrders, String(id), { status: "cancelled", cancel_code: "self" }));
  }

  signOut(): Promise<void> {
    return answer(async () => {
      try {
        await this.customer.signOut();
      } finally {
        this.keep("customer", null);
      }
    });
  }

  signOutEverywhere(): Promise<void> {
    return answer(async () => {
      try {
        await this.customer.signOutEverywhere();
      } finally {
        this.keep("customer", null);
      }
    });
  }

  forget(): Promise<void> {
    return answer(async () => {
      await this.customer.forgetMe();
      // Their orders' own links were made afresh: the one this tab followed opens nothing now.
      this.dropAll();
    });
  }

  // ── points ─────────────────────────────────────────────────────────────────

  async pointsProgram(): Promise<PointsProgram | null> {
    try {
      const refs = (await this.clientConfig()).refs;
      // Offers brings its entries to the page's key while it is in use for the app (those for a signed-in guest alone are
      // not named to a visitor, so the ones anybody may know of are looked for). The rules are Offers' own; from one that
      // shows them to no page, this app's row has them. The row also says whether an order hands its points over at all.
      if (![POINTS_REFS.rewards, POINTS_REFS.lots, this.refs.pointsRules].every((ref) => ref in refs)) return null;
      const own = (await this.list(this.customer, this.refs.pointsRules))[0];
      if (!pointsKnown(own)) return null;
      const rules = POINTS_REFS.settings in refs ? settingsRulesOf((await this.list(this.customer, POINTS_REFS.settings))[0]) : rulesOf(own);
      if (rules === null) return null;
      const [levels, rewards] = await Promise.all([this.list(this.customer, POINTS_REFS.levels), this.list(this.customer, POINTS_REFS.rewards)]);
      return { rules, rated: Number(own?.["points_rated"] ?? 0) === 1, levels: levelsOf(levels), rewards: rewardsOf(rewards) };
    } catch {
      return null;
    }
  }

  myPoints(program: PointsProgram, now: number): Promise<MyPoints> {
    return answer(async () => {
      if (this.customer.session() === null) throw gone();
      const [members, lots, entries, vouchers] = await Promise.all([POINTS_REFS.member, POINTS_REFS.lots, POINTS_REFS.entries, POINTS_REFS.vouchers].map((ref) => this.list(this.customer, ref)));
      const today = venueDay(now, (await this.clientConfig()).timezone);
      this.slide();
      return myPointsOf({ members: members!, lots: lots!, entries: entries!, vouchers: vouchers! }, program, today);
    });
  }

  pointsAct(act: PointsAct, clientKey: string): Promise<void> {
    const values =
      act.kind === "join" ? { ...(act.name === null || act.name.trim() === "" ? {} : { name: act.name.trim().slice(0, 80) }), language: act.language }
      : act.kind === "swap" ? { reward_id: Number(act.reward) }
      : act.kind === "undo" ? { voucher_id: Number(act.voucher) }
      : {};
    return answer(async () => {
      await this.customer.createTree<Row>(POINTS_REFS.act, { values: { kind: act.kind, ...values, client_key: clientKey } });
      this.slide();
    });
  }

  // ── a large order ───────────────────────────────────────────────────────────

  // ── reviews ────────────────────────────────────────────────────────────────

  /**
   * A call on the customer key with the page's own fetch, its JSON answered. Never the client's `list()` for a
   * counted list (its rows come back lost); the review link's two calls are no entry of the client's either.
   */
  private async raw<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = { authorization: `Bearer ${this.served.publishableKey}`, ...(init.body === undefined ? {} : { "content-type": "application/json" }) };
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.served.baseUrl}${path}`, { ...init, headers });
    } catch (cause) {
      throw new ApiError(0, "PUBLIC_NETWORK_UNAVAILABLE", `could not reach ${this.served.baseUrl}: ${String(cause)}`);
    }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; params?: Row; details?: Row } } | null;
    if (!res.ok) {
      const err = body?.error ?? {};
      throw new ApiError(res.status, err.code ?? "PUBLIC_QUERY_REFUSED", err.message ?? "refused", err.params ?? err.details ?? {});
    }
    return body as T;
  }

  private reviewSource$: RvSource | null = null;

  reviewSource(): RvSource {
    this.reviewSource$ ??= reviewsSource((path) => this.raw(path), REVIEW_REFS);
    return this.reviewSource$;
  }

  async readReviewLink(token: string): Promise<RvOpen> {
    return (await this.raw<{ data: RvOpen }>("/api/v1/public/review-link", { method: "POST", body: JSON.stringify({ token }) })).data;
  }

  async sendReviewLink(token: string, review: RvSent): Promise<RvTaken> {
    return takenOf(await this.raw("/api/v1/public/review-link/take", { method: "POST", body: JSON.stringify({ token, stars: review.stars, ...(review.title === null ? {} : { title: review.title }), body: review.body }) }));
  }

  enquire(values: Record<string, unknown>, clientKey: string): Promise<Row> {
    return answer(async () => (await this.customer.createTree<Row>(this.refs.enquire, { values: { ...values, client_key: clientKey } })).data);
  }

  // ── what the owner's Visitors tab counts (Adminium 0.3.98) ──────────────────

  seen(screen: string): void {
    this.customer.pageSeen(screen);
  }

  visits(): PublicClient {
    return this.customer;
  }

  looked(dishId: Id): void {
    // The dish's one row, read by its key: Adminium counts that as a look at it. What it answers is not needed.
    void this.customer.get(this.refs.dishes, String(dishId)).catch(() => undefined);
  }
}

type PublicClientHumanCheck = boolean | { refs?: readonly string[]; claim?: boolean };
