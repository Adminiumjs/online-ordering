/**
 * The kitchen's side: who is signed in, the orders of the next seven days
 * with their lines, today's and tomorrow's slots and portions, the menu with
 * everything switched off too, the hours and closures — and every write the
 * kitchen makes, each answered by Adminium and read back.
 *
 * The screen never trusts a live frame's contents: a frame names a table,
 * and the page reads that table's queries again, gathered for half a second
 * so a burst of changes costs one read.
 */
import type { LegalNeedsFacts } from "@adminiumjs/legal-kit";
import { create } from "zustand";

import type { CounterWay, KitchenPayments, KitchenPerson, Menu, OrderWithLines, PaidBy, SkinPackage } from "../data/ports.ts";
import type { ApiError, CardPayment, Id, KitchenStock, OrderBody, QuoteReply, Row, SlotCount } from "../data/wire.ts";
import { isApiError } from "../data/wire.ts";
import { sources } from "../data/sources.ts";
import { ADDRESS_FIELDS, areaFor, areaOfRow, atDoor, isDelivery, type Area } from "../lib/delivery.ts";
import { buildPlan, doneText, minorDigits, nowOf, planText, readPlan, stepOf, type Plan } from "../lib/convert.ts";
import { lineKey, menuModel, type MenuModel } from "../lib/menu.ts";
import { addDays, instantOf, minutesOf, venueDay, venueMinutes, type Day } from "../lib/venueTime.ts";

/** The kitchen screen's tabs; `skin` is a manager's (the order page's skin and the owner's theme over it). */
export type KitchenTab = "queue" | "slots" | "shelf" | "menu" | "hours" | "skin" | "reviews";
export const BOARD = ["placed", "confirmed", "preparing", "ready"] as const;
export type BoardState = (typeof BOARD)[number];

/** The move each column's button makes. */
export const NEXT: Record<BoardState, string> = { placed: "confirmed", confirmed: "preparing", preparing: "ready", ready: "picked_up" };
/** …and an order's: one that is brought goes to the driver, not over the counter. */
export const nextOf = (order: Row, column: BoardState): string => (column === "ready" && isDelivery(order) ? "on_way" : NEXT[column]);

export interface PhoneLine {
  key: string;
  dishId: Id;
  qty: number;
  options: Id[];
}

export interface PhoneDraft {
  day: "today" | "tomorrow";
  time: string | null;
  lines: PhoneLine[];
  name: string;
  phone: string;
  email: string;
  note: string;
  /** Fetched, or brought: then where to, and the area (found by the postcode, or picked). */
  way: "pickup" | "delivery";
  line1: string;
  line2: string;
  postcode: string;
  town: string;
  doorNote: string;
  areaId: Id | null;
  category: Id | "all";
  sheet: { dishId: Id; options: Id[]; qty: number } | null;
  quote: { key: string; state: "busy" | "ok" | "err"; reply: QuoteReply | null } | null;
  placing: boolean;
  error: string | null;
  /** Minted with the draft and kept until it is placed: a retried Confirm lands on the same order. */
  clientKey: string;
  /** A try went unanswered: the draft stays as it was sent until pressing again says what happened. */
  pending?: boolean;
}

export interface CancelDraft {
  id: Id;
  reason: "ran_out" | "too_busy" | "customer_asked" | "other" | null;
  dish: string | null;
  dishId: Id | null;
  note: string;
  markSold: boolean;
  busy: boolean;
}

interface KitchenState {
  load: "busy" | "ok" | "err";
  signedOut: boolean;
  person: KitchenPerson | null;
  zone: string;
  /** No time zone chosen for the kitchen: its times read on the server's, and the board says so. */
  zoneUnset: boolean;
  currency: string;
  settings: Row | null;
  hours: Row[];
  closures: Row[];
  menuRows: Menu | null;
  menu: MenuModel | null;
  orders: OrderWithLines[];
  slots: Record<Day, SlotCount[] | undefined>;
  dishCounts: Record<Day, Record<string, number> | undefined>;
  /** What Inventory says of each dish today, by the dish; empty where it is not in use. */
  stockWords: Record<string, KitchenStock>;
  /** An Inventory too old for this app, by its version: no order holds stock until it is updated. */
  oldInventory: string | null;
  holidays: { date: string; name: string }[] | null;
  receipts: boolean;
  /** Whether the kitchen can bring orders (Deliveries is there), and every area it keeps, one out of use too. */
  deliveries: boolean;
  areaRows: Row[];
  /** An order's address being put right. */
  addressDraft: AddressDraft | null;
  /** "Close as not delivered?" is being asked of this order. */
  askNotDelivered: Id | null;
  /** The menu is another app's too (the till's). */
  menuShared: boolean;
  conn: "live" | "reconnecting";
  tab: KitchenTab;
  slotDay: "today" | "tomorrow";
  /** Orders that just arrived: their cards pulse. */
  pulse: Id[];
  ticket: Id | null;
  /** An order of another day, opened by its number: the board holds none of those. */
  found: OrderWithLines | null;
  cancel: CancelDraft | null;
  /**
   * The hand-over sheet: how what is left is paid (`gift` opens the card field),
   * and the gift card being asked about — its code as typed, what Adminium
   * said it would pay, and why it was refused.
   */
  handoff: { id: Id; paid: "cash" | "card" | "gift" | null; busy: boolean; card: HandoffCard } | null;
  /** Whether gift cards are taken here (Offers & gift cards is in use for the app). */
  giftCards: boolean;
  /** Whether a text can go at all (Adminium has texts set up): the board speaks of ready texts only then. */
  textsReady: boolean;
  /**
   * What the kitchen's legal texts still need, as Adminium tells a person who may write them; null where it tells this
   * person nothing (the kitchen role), reads none (an install still on 0.3.4), or does not answer.
   */
  legalNeeds: LegalNeedsFacts | null;
  /** Whether the kitchen takes payments online, and whether this person may give money back. */
  payments: KitchenPayments;
  /** Giving back what a diner paid online: the amount and why (step 1), then the one sentence (step 2). */
  refund: RefundDraft | null;
  tomorrow: boolean;
  phone: PhoneDraft | null;
  askStop: boolean;
  askOnlineOff: boolean;
  /** Stop for today stopped part-way: the slots from here on are still open. */
  stopFailed: { until: string } | null;
  menuOpen: Record<string, boolean>;
  personMenu: boolean;
  closureDraft: { from: string; to: string; reason: string };
  /** A manager's price conversion to prices with VAT inside: its preview, then its run. */
  lawSheet: LawSheet | null;
}

/** The conversion's sheet: the plan previewed (or being finished), whether it runs, and how it ended. */
export interface LawSheet {
  plan: Plan;
  /** Finishing a conversion stopped half way, rather than starting one. */
  resume: boolean;
  busy: boolean;
  failed: boolean;
  /** The prices changed by hand since the plan was made: left as they are, by name. */
  kept: string[];
  /** Done: the sheet stays open only to name the prices left as they were. */
  done: boolean;
}

export const useKitchen = create<KitchenState>(() => ({
  load: "busy",
  signedOut: false,
  person: null,
  zone: "UTC",
  zoneUnset: false,
  currency: "USD",
  settings: null,
  hours: [],
  closures: [],
  menuRows: null,
  menu: null,
  orders: [],
  slots: {},
  dishCounts: {},
  stockWords: {},
  oldInventory: null,
  holidays: null,
  receipts: false,
  deliveries: false,
  areaRows: [],
  addressDraft: null,
  askNotDelivered: null,
  menuShared: false,
  conn: "live",
  tab: "queue",
  slotDay: "today",
  pulse: [],
  ticket: null,
  found: null,
  cancel: null,
  handoff: null,
  giftCards: false,
  textsReady: false,
  legalNeeds: null,
  payments: { on: false, refund: false },
  refund: null,
  tomorrow: false,
  phone: null,
  askStop: false,
  askOnlineOff: false,
  stopFailed: null,
  menuOpen: {},
  personMenu: false,
  closureDraft: { from: "", to: "", reason: "" },
  lawSheet: null,
}));

const get = useKitchen.getState;
const set = useKitchen.setState;
const port = () => sources().kitchen;
const now = () => sources().clock.now();

export const kToday = (at: number = now()): Day => venueDay(at, get().zone);
export const isManager = (): boolean => get().person?.roles.includes("manager") === true;

/** A number a column holds, whatever the engine spelled it as. */
export const num = (value: unknown, fallback = 0): number => (value === null || value === undefined || value === "" ? fallback : Number(value));
export const dayOf = (o: OrderWithLines): Day => venueDay(String(o.order["pickup_at"]), get().zone);

// ── reading ─────────────────────────────────────────────────────────────────

let arrived = new Set<Id>();
/** Phone orders this screen just put in: no "New" chime for what the cook typed. */
const ownPhone = new Set<Id>();
let onArrival: ((order: OrderWithLines) => void) | null = null;

/** Called when a new online order reaches the board (the sound and the toast live with the screen). */
export function whenOrderArrives(listener: ((order: OrderWithLines) => void) | null): void {
  onArrival = listener;
}

function signedOutBy(error: unknown): boolean {
  if (isApiError(error) && error.status === 401) {
    set({ signedOut: true, personMenu: false });
    return true;
  }
  return false;
}

export async function loadKitchen(): Promise<void> {
  set({ load: "busy" });
  try {
    const p = port();
    const [person, config, settings, hours, closures, menu, holidays, receipts, menuShared] = await Promise.all([p.me(), p.config(), p.settings(), p.hours(), p.closures(), p.menu(), p.holidays(), p.receipts(), p.menuShared()]);
    // Whether gift cards are taken here; a door that cannot say takes none. Likewise payments, and the right to refund them.
    set({ giftCards: await p.giftCards().catch(() => false), payments: await p.payments().catch(() => ({ on: false, refund: false })), textsReady: await p.textsReady().catch(() => false) });
    // Delivery is read apart: an install from before it, or a door that cannot say, brings nothing.
    set({ deliveries: await p.deliveries().catch(() => false), areaRows: await p.areas().catch(() => []) });
    void readLegalNeeds();
    set({ person, zoneUnset: config.zoneSet === false, zone: config.timezone ?? sources().zone, currency: config.currency ?? sources().currency, settings, hours, closures, menuRows: menu, menu: menuModel(menu), holidays, receipts, menuShared, oldInventory: p.oldInventory(), signedOut: false });
    await Promise.all([readOrders(true), readSlots(), readCounts()]);
    set({ load: "ok" });
    void carryPoints();
  } catch (error) {
    if (!signedOutBy(error)) set({ load: "err" });
  }
}

/** The next seven days' orders: today's board, tomorrow's pre-orders, and what a closure would cover. */
let ordersAsked = 0;
let ordersShown = 0;
async function readOrders(first = false): Promise<void> {
  const today = kToday();
  const asked = ++ordersAsked;
  // An order waiting for its diner's payment is not the kitchen's yet: it reaches the board when the payment makes it new.
  // One day back too, and every delivery that is ready or with the driver: it stays on the board until it is closed.
  const orders = (await port().orders(addDays(today, -1), addDays(today, 6))).filter((o) => o.order["status"] !== "paying");
  // An older read that answers last is never shown over a newer one.
  if (asked < ordersShown) return;
  ordersShown = asked;
  const fresh = orders.filter((o) => !arrived.has(o.order.id));
  arrived = new Set(orders.map((o) => o.order.id));
  set({ orders });
  void tellDrivers(orders);
  if (first) return;
  for (const order of fresh) {
    if (order.order["status"] !== "placed" || dayOf(order) !== today || ownPhone.has(order.order.id)) continue;
    // A phone order is confirmed a moment after it is written: no other tablet chimes for it meanwhile.
    if (order.order["channel"] === "phone" && sources().clock.now() - Date.parse(String(order.order["placed_at"] ?? 0)) < 10_000) continue;
    set({ pulse: [...get().pulse.filter((id) => id !== order.order.id), order.order.id] });
    onArrival?.(order);
  }
}

/** A kitchen that may not say it, or a Deliveries that takes no change: asking again changes nothing. */
const refusedForGood = (error: unknown): boolean => isApiError(error) && (error.status === 403 || error.status === 409);
/** The amounts already sent for an order: none is sent twice, and one that was refused is not asked again and again. */
const driverTold = new Map<Id, string>();
/**
 * What is to pay at the door can change once the food is ready: a gift card
 * pays a part, a manager gives money back. That is written beside the order,
 * so the driver's stop still says the old sum — until the order itself is
 * saved. The board does it, for every order it finds so. A message that did
 * not get through (the wifi gone for a second) is sent again at the board's
 * next read, and within the minute (`checkSession`).
 */
export async function tellDrivers(orders: readonly OrderWithLines[], tell = (id: Id, turn: number): Promise<unknown> => port().tellDriver(id, turn)): Promise<void> {
  for (const { order } of orders) {
    if (order["way"] !== "delivery" || !["ready", "on_way"].includes(String(order["status"])) || order["door_told"] === undefined) continue;
    const [asks, told] = [Number(order["door_amount"] ?? 0), Number(order["door_told"] ?? 0)];
    const mark = `${String(told)}>${String(asks)}`;
    if (asks === told || driverTold.get(order.id) === mark) continue;
    driverTold.set(order.id, mark);
    await tell(order.id, Number(order["door_asked"] ?? 0) + 1).catch((error: unknown) => {
      if (!refusedForGood(error) && driverTold.get(order.id) === mark) driverTold.delete(order.id);
    });
  }
}

async function readSlots(): Promise<void> {
  const today = kToday();
  const days = [today, addDays(today, 1)];
  const answers = await Promise.all(days.map((d) => port().slotCounts(d)));
  set({ slots: Object.fromEntries(days.map((d, i) => [d, answers[i]])) });
}

async function readCounts(): Promise<void> {
  const today = kToday();
  const days = [today, addDays(today, 1)];
  const answers = await Promise.all(days.map((d) => port().dishCounts(d)));
  set({ dishCounts: Object.fromEntries(days.map((d, i) => [d, answers[i]])) });
  // What is ordered moves what is held: Inventory is asked again with the counts.
  const ids = (get().menuRows?.items ?? []).map((dish) => dish.id);
  const words = await port().stockWords(ids).catch(() => []);
  set({ stockWords: Object.fromEntries(words.map((one) => [one.id, one])) });
}

async function readMenu(): Promise<void> {
  const menu = await port().menu();
  set({ menuRows: menu, menu: menuModel(menu) });
}

const QUERIES: Record<string, (() => Promise<void>)[]> = {
  orders: [() => readOrders(), readSlots, readCounts],
  order_items: [() => readOrders(), readCounts],
  order_item_modifiers: [() => readOrders()],
  // Money given back of an order (by a manager, or by itself for a cancellation): its card reads again.
  payment_refunds: [() => readOrders()],
  // A ready text sent, or not: the card says how it went.
  messages: [() => readOrders()],
  slot_pauses: [readSlots],
  delivery_areas: [async () => set({ areaRows: await port().areas() })],
  menu_items: [readMenu, readCounts],
  modifiers: [readMenu],
  modifier_groups: [readMenu],
  menu_categories: [readMenu],
  settings: [async () => set({ settings: await port().settings() }), readSlots],
  hours: [async () => set({ hours: await port().hours() }), readSlots],
  closures: [async () => set({ closures: await port().closures() }), readSlots],
};

let pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

/** Reads again what a set of tables feeds, once: at most half a second after the first frame of a burst. */
export function refresh(tables: readonly string[], wait = 500): void {
  for (const table of tables) pending.add(table);
  if (timer !== null) return;
  timer = setTimeout(() => void flush(), wait);
}

async function flush(): Promise<void> {
  timer = null;
  const tables = [...pending];
  pending = new Set();
  const reads = new Set<() => Promise<void>>();
  for (const table of tables) for (const read of QUERIES[table] ?? []) reads.add(read);
  try {
    await Promise.all([...reads].map((read) => read()));
  } catch (error) {
    signedOutBy(error);
  }
}

/** Whether the board speaks of ready texts: Adminium has texts set up, and the kitchen offers its ready text. */
export function textsOffered(s: Pick<KitchenState, "settings" | "textsReady"> = get()): boolean {
  const on = s.settings?.["ready_text_on"];
  return s.textsReady && (on === true || on === 1);
}

/** Every read again: on reconnecting, on coming back to the tab, when the day turns. */
export async function refreshAll(): Promise<void> {
  try {
    const p = port();
    const [settings, hours, closures, textsReady, deliveries, areaRows] = await Promise.all([p.settings(), p.hours(), p.closures(), p.textsReady().catch(() => false), p.deliveries().catch(() => false), p.areas().catch(() => []), readOrders(), readSlots(), readCounts(), readMenu()]);
    set({ settings, hours, closures, textsReady, deliveries, areaRows });
    void readLegalNeeds();
    void carryPoints();
  } catch (error) {
    signedOutBy(error);
  }
}

/**
 * Finds out whether the Offers & gift cards in use keeps points, and carries the program over for an order page an older
 * one does not show it to: while a manager's screen is open. Never in the way: no answer is tried again later.
 */
export async function carryPoints(): Promise<void> {
  pointsAt = Date.now();
  await port().carryPoints().catch(() => undefined);
}
const CARRY_EVERY_MS = 10 * 60_000;
let pointsAt = 0;

/** What the kitchen's legal texts still need, asked of Adminium (a door that cannot ask, or no answer: nothing). */
export async function readLegalNeeds(): Promise<void> {
  const p = port();
  const needs = p.legalNeeds === undefined ? null : await p.legalNeeds().catch(() => null);
  set({ legalNeeds: needs });
}

/**
 * Listens to the live stream while the kitchen is open. Each time it opens — the first time too —
 * the board is read once, so nothing that changed before the stream was there is missed.
 */
export function goLive(): () => void {
  set({ conn: "reconnecting" });
  return port().subscribe(
    (frame) => refresh([frame.table]),
    (state) => {
      const was = get().conn;
      set({ conn: state });
      if (was === "reconnecting" && state === "live") void refreshAll();
    },
  );
}

// ── the session ─────────────────────────────────────────────────────────────

/** A cheap check that the staff session still holds (every minute while the board is open). */
export async function checkSession(): Promise<void> {
  try {
    await port().me();
    if (get().oldInventory !== port().oldInventory()) set({ oldInventory: port().oldInventory() });
    // Signed in after all (a check that could not be answered is never a sign-out): the board again.
    if (get().signedOut) {
      set({ signedOut: false });
      void refreshAll();
    } else {
      void tellDrivers(get().orders);
      if (Date.now() - pointsAt > CARRY_EVERY_MS) void carryPoints();
    }
  } catch (error) {
    signedOutBy(error);
  }
}

export async function signOut(): Promise<void> {
  await port().signOut();
  set({ signedOut: true, personMenu: false });
}

export async function signIn(): Promise<void> {
  await port().signIn();
  await loadKitchen();
}

// ── moves ───────────────────────────────────────────────────────────────────

/** A gift card on the hand-over sheet. `error` is the reason Adminium gave, in its own word. */
export interface HandoffCard {
  draft: string;
  state: "idle" | "checking" | "using";
  would: CardPayment | null;
  error: string | null;
  /** What makes a second press the same payment: kept from the first press until the card is taken or typed again. */
  key: string | null;
}
export const NO_CARD: HandoffCard = { draft: "", state: "idle", would: null, error: null, key: null };

export type MoveResult =
  | { ok: true; order: Row }
  /** "Paid by" does not agree with what a gift card paid (it paid more meanwhile, on another screen). */
  | { ok: false; kind: "disagrees" }
  | { ok: false; kind: "unchanged"; state: string; at: string | null; by: string | null }
  | { ok: false; kind: "cancelled"; at: string | null }
  /** Another screen moved it on: this is where it stands. */
  | { ok: false; kind: "moved"; state: string }
  /** An undo past its minute. */
  | { ok: false; kind: "late" }
  | { ok: false; kind: "failed" };

function refused(error: unknown, id: Id): MoveResult {
  if (signedOutBy(error)) return { ok: false, kind: "failed" };
  if (isApiError(error) && error.code === "STATE_UNCHANGED") {
    return { ok: false, kind: "unchanged", state: String(error.params["state"] ?? ""), at: (error.params["at"] as string | null) ?? null, by: (error.params["by"] as string | null) ?? null };
  }
  if (isApiError(error) && error.code === "STATE_MOVE_REFUSED" && error.params["from"] === "cancelled") {
    const order = get().orders.find((o) => o.order.id === id);
    return { ok: false, kind: "cancelled", at: (order?.order["cancelled_at"] as string | null) ?? null };
  }
  if (isApiError(error) && error.code === "STATE_MOVE_REFUSED" && error.params["requires"] === "time") return { ok: false, kind: "late" };
  if (isApiError(error) && error.code === "STATE_MOVE_REFUSED" && (error.params["requires"] === "method_ok" || error.params["column"] === "method_ok")) return { ok: false, kind: "disagrees" };
  if (isApiError(error) && error.code === "STATE_MOVE_REFUSED" && typeof error.params["from"] === "string" && error.params["named"] !== undefined && error.params["named"] !== error.params["from"]) {
    return { ok: false, kind: "moved", state: error.params["from"] };
  }
  return { ok: false, kind: "failed" };
}

/** Moves an order on, from the state this screen showed. */
export async function moveOrder(id: Id, from: string, to: string): Promise<MoveResult> {
  try {
    const brought = get().orders.find((one) => one.order.id === id)?.order["way"] === "delivery";
    const order = await port().move(id, from, to, brought);
    return { ok: true, order };
  } catch (error) {
    return refused(error, id);
  } finally {
    await refreshNow(["orders"]);
  }
}

/** Reads the tables again at once (after this screen's own write). */
async function refreshNow(tables: readonly string[]): Promise<void> {
  for (const table of tables) pending.add(table);
  if (timer !== null) clearTimeout(timer);
  await flush();
}

export async function handOff(): Promise<{ ok: true; order: OrderWithLines; paid: PaidBy; collected: number } | { ok: false; result: MoveResult }> {
  const h = get().handoff;
  const order = get().orders.find((o) => o.order.id === h?.id);
  if (h === null || order === undefined) return { ok: false, result: { ok: false, kind: "failed" } };
  // What was paid before decides the word, never the sheet: all of it, part of it (the rest as chosen), or none.
  const cards = everPaid(order.order);
  const left = owed(order.order);
  const rest = h.paid === "cash" || h.paid === "card" ? h.paid : null;
  // How it was paid is said by a person unless gift cards paid all of it: also for an order that comes to nothing.
  if ((left > 0 || cards <= 0) && rest === null) return { ok: false, result: { ok: false, kind: "failed" } };
  // Paid in full before the counter with something of it online: "paid online", whatever a gift card paid beside it.
  const online = Number(order.order["online_taken"] ?? 0);
  const paid: PaidBy = cards > 0 ? (left > 0 ? "mixed" : online > 0 ? "online" : "gift_card") : (rest ?? "cash");
  set({ handoff: { ...h, busy: true } });
  try {
    const second = paid === "mixed" ? (rest ?? undefined) : undefined;
    // Brought: written down as delivered, from wherever it stood (the driver may never have said that they set off).
    if (isDelivery(order.order)) await port().delivered(h.id, String(order.order["status"]), paid, second);
    else await port().handOff(h.id, paid, second);
    set({ handoff: null, ticket: null });
    return { ok: true, order, paid, collected: left };
  } catch (error) {
    set({ handoff: { ...h, busy: false } });
    return { ok: false, result: refused(error, h.id) };
  } finally {
    await refreshNow(["orders"]);
  }
}

// ── orders that are brought ─────────────────────────────────────────────────

export interface AddressDraft {
  id: Id;
  line1: string;
  line2: string;
  postcode: string;
  town: string;
  note: string;
  busy: boolean;
}
export interface AreaValues {
  name?: string;
  postcodes?: string | null;
  fee?: string;
  free_from?: string | null;
  least?: string | null;
  minutes?: number;
  position?: number;
  active?: boolean;
}

const filled = (values: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value !== ""));

export const addressDraftOf = (order: Row): AddressDraft => ({ id: order.id, ...(Object.fromEntries(Object.entries(ADDRESS_FIELDS).map(([field, column]) => [field, String(order[column] ?? "")])) as Record<keyof typeof ADDRESS_FIELDS, string>), busy: false });

/** The address as it was put right: only what changed is sent. True once it is saved. */
export async function saveAddressDraft(): Promise<boolean> {
  const draft = get().addressDraft;
  const order = get().orders.find((o) => o.order.id === draft?.id) ?? get().found ?? undefined;
  if (draft === null || draft.busy || order === undefined) return false;
  const values: Record<string, string | null> = {};
  for (const [field, column] of Object.entries(ADDRESS_FIELDS) as [keyof typeof ADDRESS_FIELDS, string][]) {
    const said = draft[field].trim();
    if (said !== String(order.order[column] ?? "")) values[column] = said === "" ? null : said;
  }
  if (Object.keys(values).length === 0) {
    set({ addressDraft: null });
    return true;
  }
  set({ addressDraft: { ...draft, busy: true } });
  try {
    await port().putAddress(draft.id, values);
    set({ addressDraft: null });
    return true;
  } catch (error) {
    signedOutBy(error);
    set({ addressDraft: { ...draft, busy: false } });
    return false;
  } finally {
    await refreshNow(["orders"]);
  }
}

/** Closed as not delivered: the driver brought it back, and nobody tries again. The money stays until a person gives it back. */
export const closeNotDelivered = (id: Id): Promise<MoveResult> => moveOrder(id, "on_way", "not_collected");

/** What is still to collect of an order: its total, less what gift cards paid. An order from before gift cards owes its total. */
/** What was ever paid of an order before the counter, whatever of it was given back since: money given back is not asked for again. */
export function everPaid(order: Row): number {
  return num(order["paid_in"] ?? order["paid"]);
}

/** What an order costs in the end: its total less what was given back before its pickup. */
export function costs(order: Row): number {
  return num(order["charged"] ?? order["total"]);
}

/** What is still to collect of an order: its total, less what was ever paid of it. An order from before gift cards owes its total. */
export function owed(order: Row): number {
  const left = order["to_pay"] ?? order["due"];
  return left === null || left === undefined ? Number(order["total"] ?? 0) : Number(left);
}

/** Why a card was not taken, in Adminium's word: the ledger's reason, "not valid" for a code that is no card's, or that it cannot be asked. */
const cardReason = (error: unknown): string =>
  !isApiError(error)
    ? "other"
    : error.code === "POSTING_REFUSED" && typeof error.params["reason"] === "string"
      ? error.params["reason"]
      : error.code === "VALIDATION_FAILED"
        ? "not-valid"
        : error.code === "FEATURE_OFF"
          ? "add-on-unavailable"
          : "other";

export function setHandoffCard(draft: string): void {
  const h = get().handoff;
  if (h !== null) set({ handoff: { ...h, card: { ...NO_CARD, draft } } });
}

/** Asks what the typed card would pay of what is left: nothing is written. */
export async function checkHandoffCard(): Promise<void> {
  const h = get().handoff;
  if (h === null || h.card.draft.trim() === "" || h.card.state !== "idle") return;
  set({ handoff: { ...h, card: { ...h.card, state: "checking", error: null, would: null } } });
  try {
    const would = await port().cardCheck(h.id, h.card.draft.trim());
    const now = get().handoff;
    if (now?.id === h.id) set({ handoff: { ...now, card: { ...now.card, state: "idle", would } } });
  } catch (error) {
    const now = get().handoff;
    if (now?.id === h.id) set({ handoff: { ...now, card: { ...now.card, state: "idle", error: signedOutBy(error) ? "other" : cardReason(error) } } });
  }
}

/** The card pays: its own save. What is left is then paid another way — or nothing is. */
export async function takeHandoffCard(): Promise<void> {
  const h = get().handoff;
  if (h === null || h.card.would === null || h.card.state !== "idle") return;
  const key = h.card.key ?? mintKey();
  set({ handoff: { ...h, card: { ...h.card, state: "using", error: null, key } } });
  try {
    await port().cardUse(h.id, h.card.draft.trim(), key);
    await refreshNow(["orders"]);
    const now = get().handoff;
    if (now?.id === h.id) set({ handoff: { ...now, paid: null, card: NO_CARD } });
  } catch (error) {
    const now = get().handoff;
    if (now?.id === h.id) set({ handoff: { ...now, card: { ...now.card, state: "idle", would: null, error: cardReason(error) } } });
    await refreshNow(["orders"]);
  }
}

/**
 * Cancels an order with its reason; then, as a second write once the cancel
 * is in, marks the dish that ran out sold out for today.
 */
export async function cancelOrder(): Promise<{ ok: true; soldOut: string | null; soldFailed: boolean } | { ok: false; result: MoveResult }> {
  const c = get().cancel;
  const order = get().orders.find((o) => o.order.id === c?.id);
  if (c === null || c.reason === null || order === undefined) return { ok: false, result: { ok: false, kind: "failed" } };
  set({ cancel: { ...c, busy: true } });
  try {
    await port().cancel(c.id, String(order.order["status"]), c.reason, c.reason === "ran_out" ? c.dish : null, c.reason === "other" ? c.note.trim() || null : null);
  } catch (error) {
    set({ cancel: { ...c, busy: false } });
    await refreshNow(["orders"]);
    return { ok: false, result: refused(error, c.id) };
  }
  set({ cancel: null, ticket: null });
  let soldFailed = false;
  const mark = c.reason === "ran_out" && c.markSold && c.dishId !== null;
  if (mark) soldFailed = !(await markSoldOut(c.dishId!, dayOf(order)));
  await refreshNow(["orders", "menu_items"]);
  return { ok: true, soldOut: mark && !soldFailed ? c.dish : null, soldFailed };
}

/** Sold out today: no more portions today, whatever a later cancel frees. */
export async function markSoldOut(dishId: Id, day: Day = kToday()): Promise<boolean> {
  try {
    await port().setDish(dishId, { stock_today: 0, stock_on: day });
    return true;
  } catch (error) {
    signedOutBy(error);
    return false;
  }
}

// ── slots ───────────────────────────────────────────────────────────────────

export const slotAt = (day: Day, time: string): string => new Date(instantOf(day, time, get().zone)).toISOString();

export async function pauseSlot(day: Day, time: string): Promise<boolean> {
  try {
    await port().pause(slotAt(day, time));
    return true;
  } catch (error) {
    signedOutBy(error);
    return false;
  } finally {
    await refreshNow(["slot_pauses"]);
  }
}

export async function reopenSlot(pauseId: Id): Promise<boolean> {
  try {
    await port().reopen(pauseId);
    return true;
  } catch (error) {
    signedOutBy(error);
    return false;
  } finally {
    await refreshNow(["slot_pauses"]);
  }
}

/** Pauses several slots one by one, each tried twice; answers the last one it paused. */
export async function pauseMany(day: Day, times: readonly string[]): Promise<{ done: string[]; failedAt: string | null }> {
  const done: string[] = [];
  for (const time of times) {
    let ok = false;
    for (let attempt = 0; attempt < 2 && !ok; attempt += 1) {
      try {
        await port().pause(slotAt(day, time));
        ok = true;
      } catch (error) {
        if (signedOutBy(error)) break;
      }
    }
    if (!ok) {
      await refreshNow(["slot_pauses"]);
      return { done, failedAt: time };
    }
    done.push(time);
  }
  await refreshNow(["slot_pauses"]);
  return { done, failedAt: null };
}

export async function reopenMany(ids: readonly Id[]): Promise<boolean> {
  try {
    await Promise.all(ids.map((id) => port().reopen(id)));
    set({ stopFailed: null });
    return true;
  } catch (error) {
    signedOutBy(error);
    return false;
  } finally {
    await refreshNow(["slot_pauses"]);
  }
}

// ── today's menu ────────────────────────────────────────────────────────────

export async function setDish(id: Id, values: { available?: boolean; stock_today?: number | null; stock_on?: string | null }): Promise<boolean> {
  try {
    await port().setDish(id, values);
    return true;
  } catch (error) {
    signedOutBy(error);
    return false;
  } finally {
    await refreshNow(["menu_items"]);
  }
}

export async function setOption(id: Id, available: boolean): Promise<boolean> {
  try {
    await port().setOption(id, available);
    return true;
  } catch (error) {
    signedOutBy(error);
    return false;
  } finally {
    await refreshNow(["modifiers"]);
  }
}

// ── hours (a manager's) ─────────────────────────────────────────────────────

async function managerWrite(write: () => Promise<unknown>, tables: string[]): Promise<boolean> {
  try {
    await write();
    return true;
  } catch (error) {
    signedOutBy(error);
    return false;
  } finally {
    await refreshNow(tables);
  }
}

export const setHours = (id: Id, values: { open?: boolean; opens?: string; closes?: string }) => managerWrite(() => port().setHours(id, values), ["hours"]);
export const addClosure = (values: { from_date: string; to_date: string; reason: string | null }) => managerWrite(() => port().addClosure(values), ["closures"]);
export const setClosure = (id: Id, active: boolean) => managerWrite(() => port().setClosure(id, active), ["closures"]);
export const setOnline = (on: boolean) => managerWrite(() => port().setOnline(on), ["settings"]);
export const saveDelivery = (values: Parameters<ReturnType<typeof port>["saveDelivery"]>[0]) => managerWrite(() => port().saveDelivery(values), ["settings"]);
export const saveArea = (id: Id | null, values: AreaValues) => managerWrite(() => port().saveArea(id, { ...values }), ["delivery_areas"]);
export const setAutoRefund = (on: boolean) => managerWrite(() => port().setAutoRefund(on), ["settings"]);

// ── the order page's skin (a manager's: the Skin tab) ─────────────────────────

/** "Make it live": the changed columns of the order page's skin and the owner's theme, then the settings read again. */
export const saveLook = (values: Record<string, string | boolean | null>) => managerWrite(() => port().saveLook(values), ["settings"]);
/** Where the order page is, for the Skin pane's Preview; null where it can't be told (the demo previews on its own page). */
export const customerAddress = (): string | null => port().customerAddress();
/** The install's own skin package the order page wears, by its name, and whether the server's admin chose it. */
export const skinPackage = (): Promise<SkinPackage | null> => port().skinPackage();
/** Whether this person may open Studio's Skins, for the Skin pane's link. */
export const mayOpenStudioSkins = (): Promise<boolean> => port().mayOpenStudioSkins();

// ── the law in force (a manager's) ─────────────────────────────

/** The kitchen's country, as a two-letter code. */
export const saveCountry = (code: string) => managerWrite(() => port().saveLaw({ home_country: code.trim().toUpperCase() }), ["settings"]);
/** Whether the menu's prices include VAT ("included"), or have tax added on top ("added"). */
export const answerVat = (mode: "included" | "added") => managerWrite(() => port().saveLaw({ tax_mode: mode }), ["settings"]);

/** The conversion's preview: every price on the menu as it reads now, and what it becomes at the kitchen's rate. */
export async function previewConversion(): Promise<boolean> {
  try {
    const menu = await port().menu();
    set({ menuRows: menu, menu: menuModel(menu), lawSheet: { plan: buildPlan(menu, get().settings?.["tax_rate"], get().currency), resume: false, busy: false, failed: false, kept: [], done: false } });
    return true;
  } catch (error) {
    signedOutBy(error);
    return false;
  }
}

/** Finishing a conversion stopped half way: its plan, as the settings row keeps it. */
export function openResume(): void {
  const plan = readPlan(get().settings?.["vat_convert"]);
  if (plan !== null) set({ lawSheet: { plan, resume: true, busy: false, failed: false, kept: [], done: false } });
}

/**
 * Converts the menu's prices, or finishes a conversion stopped half way. First, in one write, the plan and "prices
 * include VAT": from then on every order reads the prices as including VAT, so no diner is ever charged tax on top of
 * a price already converted (a price not yet converted is, for those moments, read as including it: the diner pays
 * less, never more). Then each price still at its old figure; one already at its new figure is done, and one changed
 * by hand since is left as it is and named. Last, the plan gives way to the mark that the prices were converted, so the
 * kitchen screen never offers it again. Stopped part way, the plan stays on the settings row and the kitchen screen
 * offers to finish it: no price is ever converted twice.
 */
export async function runConversion(): Promise<boolean> {
  const sheet = get().lawSheet;
  if (sheet === null || sheet.busy || sheet.done) return false;
  set({ lawSheet: { ...sheet, busy: true, failed: false } });
  const digits = minorDigits(get().currency);
  const kept: string[] = [];
  try {
    const p = port();
    if (!sheet.resume) await p.saveLaw({ vat_convert: planText(sheet.plan), tax_mode: "included" });
    const menu = await p.menu();
    for (const line of sheet.plan.lines) {
      const now = nowOf(menu, line);
      if (now === undefined) continue;
      const step = stepOf(line, now, digits);
      if (step === "todo") await p.setPrice(line.table, line.id, line.column, line.to);
      else if (step === "changed") kept.push(line.option === undefined ? line.name : `${line.name}: ${line.option}`);
    }
    await p.saveLaw({ vat_convert: doneText(sheet.plan.rate, new Date(now()).toISOString()) });
    // Every price converted: the sheet closes. Some changed by hand since: it stays, naming them.
    set({ lawSheet: kept.length === 0 ? null : { ...sheet, busy: false, failed: false, kept, done: true } });
    return true;
  } catch (error) {
    signedOutBy(error);
    set({ lawSheet: { ...sheet, busy: false, failed: true, kept } });
    return false;
  } finally {
    await refreshNow(["settings", "menu_items", "modifiers"]);
  }
}

export const closeLawSheet = () => {
  if (get().lawSheet?.busy !== true) set({ lawSheet: null });
};

// ── money paid online ───────────────────────────────────────────────────────

export interface RefundDraft {
  orderId: Id;
  /** The payment made online it is of; null for what the counter took, with how it is handed back. */
  paymentId: Id | null;
  way: CounterWay;
  /** As typed; what may be given back is the payment's kept part, or what is left of the counter's. */
  amount: string;
  reason: string;
  step: 1 | 2;
  busy: boolean;
  /** Step 1's refusals, by field; step 2's, the server's. */
  error: { amount?: boolean; reason?: boolean; refused?: string } | null;
  /** Minted at the confirm for that amount: pressing Refund again after a lost answer is the same refund. */
  key: string | null;
}

/** The payment made online that still holds money, of an order: what a refund gives back. */
export function onlinePayment(order: OrderWithLines): Row | null {
  return (order.payments ?? []).find((p) => p["method"] === "online" && num(p["kept"], num(p["amount"])) > 0) ?? null;
}

/** What a cancelled order paid online still holds: "Refund owed" until someone gives it back. Nothing for any other order. */
export function refundOwed(order: OrderWithLines): number {
  return String(order.order["status"]) === "cancelled" ? num(order.order["online_paid"]) : 0;
}

/** Today's cancelled orders that still hold money paid online: the board's band. */
export function owedOrders(orders: readonly OrderWithLines[], today: Day): OrderWithLines[] {
  return orders.filter((o) => dayOf(o) === today && refundOwed(o) > 0).sort((a, b) => num(a.order["number"]) - num(b.order["number"]));
}

export function startRefund(order: OrderWithLines): void {
  const payment = onlinePayment(order);
  if (payment === null) return;
  const kept = num(payment["kept"], num(payment["amount"]));
  set({ refund: { orderId: order.order.id, paymentId: payment.id, way: "cash", amount: kept.toFixed(2), reason: "", step: 1, busy: false, error: null, key: null } });
}

/** Opens the ticket of an order of any day by its number, as typed (`#2041`, ` 2041 `). */
export async function openNumbered(typed: string): Promise<"open" | "none" | "failed"> {
  const number = typed.replace(/[#\s]/g, "");
  if (number === "") return "none";
  try {
    const found = await port().orderNumbered(number);
    // One still waiting for its diner's payment is not the kitchen's yet.
    if (found === null || found.order["status"] === "paying") return "none";
    set({ found, ticket: found.order.id });
    return "open";
  } catch (error) {
    signedOutBy(error);
    return "failed";
  }
}

/** What the counter took for an order handed over and has not given back; nothing for any other order. */
export const atCounter = (order: OrderWithLines): number => (["picked_up", "delivered"].includes(String(order.order["status"])) ? num(order.order["rest_left"], 0) : 0);

/** Money the counter took, given back: by the way it came, unless said otherwise. */
export function startGiveBack(order: OrderWithLines): void {
  const left = atCounter(order);
  if (left <= 0) return;
  const paidBy = String(order.order["rest_paid_by"] ?? order.order["paid_method"] ?? "");
  set({ refund: { orderId: order.order.id, paymentId: null, way: paidBy === "card" ? "card" : "cash", amount: left.toFixed(2), reason: "", step: 1, busy: false, error: null, key: null } });
}

export function editRefund(patch: Partial<Pick<RefundDraft, "amount" | "reason" | "step" | "way">>): void {
  const r = get().refund;
  if (r !== null) set({ refund: { ...r, ...patch, error: null, ...((patch.amount !== undefined && patch.amount !== r.amount) || (patch.way !== undefined && patch.way !== r.way) ? { key: null } : {}) } });
}

/** Step 1 to step 2: an amount from a cent to what the payment holds, and a line of why. */
export function nextRefundStep(max: number): boolean {
  const r = get().refund;
  if (r === null) return false;
  const amount = Number(r.amount.replace(",", "."));
  const badAmount = !Number.isFinite(amount) || amount < 0.01 || amount > max + 0.0001;
  const badReason = r.reason.trim() === "";
  if (badAmount || badReason) {
    set({ refund: { ...r, error: { ...(badAmount ? { amount: true } : {}), ...(badReason ? { reason: true } : {}) } } });
    return false;
  }
  set({ refund: { ...r, step: 2, error: null } });
  return true;
}

/** The refund made: a refund row of the kitchen's, which Adminium sends back through the service the payment came by; one of what the counter took is written down alone. */
export async function confirmRefund(): Promise<{ ok: true; amount: number } | { ok: false }> {
  const r = get().refund;
  if (r === null || r.busy) return { ok: false };
  const key = r.key ?? mintKey();
  const amount = Number(r.amount.replace(",", "."));
  set({ refund: { ...r, busy: true, key, error: null } });
  try {
    if (r.paymentId === null) await port().giveBack(r.orderId, r.way, amount.toFixed(2), r.reason.trim(), key);
    else await port().refund({ id: r.paymentId, orderId: r.orderId }, amount.toFixed(2), r.reason.trim(), key);
    set({ refund: null });
    return { ok: true, amount };
  } catch (error) {
    signedOutBy(error);
    const code = isApiError(error) ? error.code : "failed";
    set({ refund: { ...r, busy: false, key, error: { refused: code } } });
    return { ok: false };
  } finally {
    const found = get().found;
    if (found !== null && found.order.id === r.orderId) set({ found: await port().order(r.orderId).catch(() => found) });
    await refreshNow(["orders", "payment_refunds"]);
  }
}

// ── the phone order ─────────────────────────────────────────────────────────

export const freshPhone = (): PhoneDraft => ({ day: "today", time: null, lines: [], name: "", phone: "", email: "", note: "", way: "pickup", line1: "", line2: "", postcode: "", town: "", doorNote: "", areaId: null, category: "all", sheet: null, quote: null, placing: false, error: null, clientKey: mintKey() });

/** A retry key as the data API wants one: 32 characters of base64url. */
function mintKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const PHONE_DOOR = ["way", "line1", "line2", "postcode", "town", "doorNote", "areaId"] as const;
/** The areas in use, in their order. */
export const liveAreas = (rows: readonly Row[] = get().areaRows): Area[] => rows.filter((row) => row["active"] === true || row["active"] === 1).map(areaOfRow);
/** The area a phone order goes to; null for one that is fetched, and while none is known. */
export const phoneArea = (p: PhoneDraft): Area | null => (p.way === "delivery" ? (liveAreas().find((one) => one.id === p.areaId) ?? null) : null);

export function setPhone(patch: Partial<PhoneDraft>): void {
  const p = get().phone;
  if (p === null) return;
  // Changing what may already be on the board would make a second order: press again first.
  if (p.pending === true && ("lines" in patch || "time" in patch || "day" in patch || "name" in patch || "phone" in patch || "email" in patch || "note" in patch || PHONE_DOOR.some((one) => one in patch))) {
    set({ phone: { ...p, error: "pending" } });
    return;
  }
  const next = { ...p, ...patch };
  // The postcode says the area; one picked by hand stays until the postcode is typed again.
  if ("postcode" in patch && !("areaId" in patch)) next.areaId = areaFor(liveAreas(), next.postcode)?.id ?? null;
  set({ phone: next });
  if ("lines" in patch || "time" in patch || "day" in patch || "way" in patch || next.areaId !== p.areaId) schedulePhoneQuote();
}

export function addPhoneLine(dishId: Id, options: Id[], qty: number): void {
  const p = get().phone;
  if (p === null) return;
  const key = lineKey(dishId, options, "");
  const lines = p.lines.map((l) => ({ ...l }));
  const same = lines.find((l) => l.key === key);
  if (same !== undefined) same.qty = Math.min(20, same.qty + qty);
  else lines.push({ key, dishId, qty, options });
  setPhone({ lines, sheet: null });
}

export function phoneDay(p: PhoneDraft): Day {
  const today = kToday();
  return p.day === "today" ? today : addDays(today, 1);
}

/**
 * The time a phone quote is asked for before one is picked: Adminium prices
 * an order only on a time it could hold, so the figures are asked for the
 * day's first time the phone screen offers that is not full (a paused one
 * too — the kitchen may take it). Prices are the same at any time.
 */
function quoteTime(p: PhoneDraft): string | null {
  if (p.time !== null) return p.time;
  const day = phoneDay(p);
  // A minute's margin: a quarter-hour just passing is past by the time the quote lands.
  const firstMinute = day === kToday() ? Math.ceil((venueMinutes(now(), get().zone) + 1) / 15) * 15 : 0;
  return (get().slots[day] ?? []).find((s) => minutesOf(s.time) >= firstMinute && s.taken < s.size)?.time ?? null;
}

export function phoneBody(p: PhoneDraft, values: Record<string, unknown> = {}, forQuote = false): OrderBody {
  const day = phoneDay(p);
  const time = forQuote ? quoteTime(p) : p.time;
  const area = phoneArea(p);
  // Brought: which area, and when at the door. Its fee and its minutes are Adminium's to read.
  const door = area === null || time === null ? {} : { way: "delivery", area_id: area.id, deliver_at: atDoor(slotAt(day, time), area.minutes) };
  return {
    values: { ...values, ...(time === null ? {} : { pickup_at: slotAt(day, time) }), ...door },
    children: {
      order_items: p.lines.map((l) => ({
        values: { menu_item_id: l.dishId, qty: l.qty },
        ...(l.options.length === 0 ? {} : { children: { order_item_modifiers: l.options.map((id) => ({ values: { modifier_id: id } })) } }),
      })),
    },
  };
}

let quoteTimer: ReturnType<typeof setTimeout> | null = null;
const phoneKey = (p: PhoneDraft) => JSON.stringify([p.lines, p.day, p.time ?? quoteTime(p), p.way, phoneArea(p)?.id ?? null]);

function schedulePhoneQuote(): void {
  if (quoteTimer !== null) clearTimeout(quoteTimer);
  const p = get().phone;
  if (p === null || p.lines.length === 0) {
    if (p !== null) set({ phone: { ...p, quote: null } });
    return;
  }
  set({ phone: { ...p, quote: { key: phoneKey(p), state: "busy", reply: p.quote?.reply ?? null } } });
  quoteTimer = setTimeout(() => void runPhoneQuote(), 400);
}

async function runPhoneQuote(): Promise<void> {
  const p = get().phone;
  if (p === null || p.lines.length === 0) return;
  const key = phoneKey(p);
  // No time left the screen could offer: nothing to price.
  if (quoteTime(p) === null) {
    set({ phone: { ...p, quote: null } });
    return;
  }
  try {
    const reply = await port().phoneQuote(phoneBody(p, {}, true));
    const now2 = get().phone;
    if (now2 !== null && phoneKey(now2) === key) set({ phone: { ...now2, quote: { key, state: "ok", reply } } });
  } catch (error) {
    const now2 = get().phone;
    if (now2 !== null && phoneKey(now2) === key) set({ phone: { ...now2, quote: { key, state: "err", reply: null } } });
    signedOutBy(error);
  }
}

export function freshPhoneQuote(p: PhoneDraft | null): QuoteReply | null {
  return p?.quote !== null && p?.quote !== undefined && p.quote.state === "ok" && p.quote.key === phoneKey(p) ? p.quote.reply : null;
}

/**
 * What a refused phone order means on the screen, from the data API's answer:
 * the time (full, or no longer one the day holds), a dish that ran out, a
 * price that moved, or anything else.
 */
export function phoneRefusal(error: ApiError): "slot" | "soldout" | "price" | "failed" {
  const fields = error.params["fields"] as Record<string, unknown> | undefined;
  if (error.code === "CAPACITY_FULL") return error.params["kind"] === "parent" ? "soldout" : "slot";
  if (error.params["column"] === "pickup_at" || fields?.["pickup_at"] !== undefined) return "slot";
  if (error.code === "PRICE_CHANGED") return "price";
  // With Inventory: not enough of what a dish is made of is in.
  if (error.code === "POSTING_REFUSED" && error.params["family"] === "stock") return "soldout";
  return "failed";
}

/**
 * Puts a phone order on the board: the order is written (it starts New, as
 * every order does), then confirmed at once — the confirm tried again until
 * it lands, so the cook never finds their own order waiting.
 */
export async function placePhone(): Promise<{ number: string; id: Id; confirmed: boolean } | { error: string }> {
  const p = get().phone;
  if (p === null) return { error: "failed" };
  set({ phone: { ...p, placing: true, error: null } });
  let id: Id;
  let number: string;
  try {
    const values = {
      name: p.name.trim(),
      phone: p.phone.trim(),
      ...(p.email.trim() === "" ? {} : { email: p.email.trim() }),
      ...(p.note.trim() === "" ? {} : { note: p.note.trim() }),
      ...(phoneArea(p) === null ? {} : filled({ address_line1: p.line1, address_line2: p.line2, postcode: p.postcode, town: p.town, door_note: p.doorNote })),
    };
    // The total the screen showed: a price moved since writes nothing.
    const quote = freshPhoneQuote(p);
    const body = { ...phoneBody(p, values), ...(quote === null ? {} : { expect: { total: String(quote.data["total"]) } }) };
    const reply = await port().phoneOrder(body, p.clientKey);
    id = reply.data.id;
    number = String(reply.data["number"]);
    ownPhone.add(id);
  } catch (error) {
    const code = isApiError(error) ? phoneRefusal(error) : "failed";
    // No answer, or the server's error: it may be on the board, and the same key finds it. A named refusal wrote nothing.
    const unanswered = !isApiError(error) || error.status === 0 || error.status >= 500;
    set({ phone: { ...get().phone!, placing: false, error: unanswered ? "pending" : code, pending: unanswered, ...(unanswered ? {} : { clientKey: mintKey() }) } });
    // A price that moved since the screen showed it: the new figures, for the next press.
    if (code === "price") schedulePhoneQuote();
    signedOutBy(error);
    await refreshNow(["orders"]);
    return { error: code };
  }
  let confirmed = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await port().move(id, "placed", "confirmed");
      confirmed = true;
      break;
    } catch (error) {
      if (isApiError(error) && error.code === "STATE_UNCHANGED") {
        confirmed = true;
        break;
      }
      if (signedOutBy(error)) break;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  set({ phone: null });
  await refreshNow(["orders"]);
  return { number, id, confirmed };
}

/** A card opened is read again: a live frame never carries the diner's details, and the list may be a moment old. */
useKitchen.subscribe((state, before) => {
  if (state.ticket === null || state.ticket === before.ticket) return;
  const id = state.ticket;
  port()
    .order(id)
    .then((order) => set({ orders: get().orders.map((o) => (o.order.id === id ? order : o)) }))
    .catch(() => undefined);
});
