/**
 * The diner's side: what the kitchen lets out (its settings, menu, hours,
 * closures and the slots and portions of today and tomorrow), the cart, the
 * pickup time, Adminium's price for the order, and placing it.
 *
 * Nothing here decides a price, a total, a free time or a sold-out dish:
 * those are Adminium's answers (`quote()` is its dry run, `place()` the
 * order itself), and a refusal is turned into what the page says about it —
 * a line to fix, a time to pick again, a changed price to accept.
 */
import { create } from "zustand";

import type { OnlinePayments, OrderBody, QuoteReply, Row, SlotTime, DishState, Id, StockWord } from "../data/wire.ts";
import { ApiError, isApiError, refusedLine } from "../data/wire.ts";
import { sources } from "../data/sources.ts";
import { lineKey, menuModel, type MenuModel } from "../lib/menu.ts";
import { addDays, instantOf, venueDay, venueMinutes, type Day } from "../lib/venueTime.ts";
import { hoursOn, offeredSlots, type Slot } from "../lib/day.ts";
import { mountKey } from "../lib/mountKey.ts";
import { areaFor, areaOfRow, atDoor, doorOf, namedAreas, type Area } from "../lib/delivery.ts";
import { mainlandChina } from "../lib/textPhone.ts";
import { heldCode } from "../data/points.ts";
import { readLegal, shownVersion, useLegal } from "./legal.ts";
import { readProgram, refreshProgram, shownRate } from "./points.ts";

export interface CartLine {
  /** One line per dish, options and note: the same three merge into one line. */
  key: string;
  dishId: Id;
  qty: number;
  options: Id[];
  note: string;
}

export interface Sheet {
  dishId: Id;
  /** The cart line being changed, or null for a new one. */
  editKey: string | null;
  options: Id[];
  note: string;
  qty: number;
}

/** What a refused order says about one of its lines. */
export type LineAlert =
  | { kind: "soldout"; day: Day }
  | { kind: "short"; left: number; day: Day }
  /** Fewer are left than the line asks for, but more than the page is told the number of. */
  | { kind: "fewer"; day: Day }
  /** The dish's option rules changed under the line: its options are to be chosen again. */
  | { kind: "options" }
  /** The line's note is not plain words. */
  | { kind: "note" }
  | { kind: "gone"; name: string; dish: boolean };

/** `area`: what the kitchen says of the diner's delivery area changed as they ordered. `payOff`: placed to pay now just as the kitchen stopped taking payments online: nothing was made. */
export type PlaceError = "stopped" | "toomany" | "offline" | "pending" | "limit" | "busy" | "failed" | "payOff" | "area";

/**
 * Why a typed code was not taken, as Adminium said it. `invalid` is every
 * answer that says nothing more (unknown, used up, not for this diner);
 * `off` is Offers & gift cards not answering.
 */
export type CodeError = { kind: "invalid" | "items" | "signin" | "busy" | "off" } | { kind: "minimum"; amount: string };

/** Why a gift card was not taken: one answer for every cause, by design. */
export type CardError = "invalid" | "busy" | "off";

/** A detail Adminium refused as the diner typed it. */
export type FieldError = "invalid" | "plain";

/** Why the chosen time went: it filled, it is too soon now, it was paused, the day closed. */
export type SlotNotice = { time: string; day: Day; reason: "full" | "too-soon" | "paused" | "closed" };

export interface Placed {
  id: Id;
  number: string;
  /** The order's own link code, or null when the reply was a replay (it is in the email). */
  token: string | null;
  email: string;
  name: string;
  pickupAt: string;
  /** When it is at the door, for an order that is brought. */
  deliverAt: string | null;
  total: number;
  /** What is left for the counter once a gift card paid; the total when none did. */
  toPay: number;
  replayed: boolean;
  /**
   * Placed to pay now: where the diner pays it (Adminium's pay page), or
   * null when the kitchen could not take the payment just then. Absent for
   * an order placed to pay at pickup.
   */
  payUrl?: string | null;
}

interface Loaded {
  zone: string;
  currency: string;
  /** Whether codes and gift cards are offered (Offers & gift cards is in use for the app). */
  offers: boolean;
  /** Whether a text can come at all (Adminium has texts set up): the box for the ready text is drawn only then. */
  textsReady?: boolean;
  /** Whether Deliveries is in use for the app, and the areas the kitchen drives to. */
  deliveries: boolean;
  areas: Area[];
  settings: Row;
  menu: MenuModel;
  hours: Row[];
  closures: Row[];
}

/** Where an order is brought: typed at checkout, or taken from the diner's saved addresses. */
export interface DoorAddress {
  line1: string;
  line2: string;
  postcode: string;
  town: string;
  note: string;
}
export const NO_ADDRESS: DoorAddress = { line1: "", line2: "", postcode: "", town: "", note: "" };

interface DinerState {
  load: "busy" | "ok" | "err";
  data: Loaded | null;
  slots: Record<Day, SlotTime[] | undefined>;
  dishes: Record<Day, DishState[] | undefined>;
  cart: CartLine[];
  /** The chosen pickup: a day and a time, kept until the diner picks another (never changed by itself). */
  pick: { day: Day; time: string } | null;
  /** Which day the picker shows. */
  pickDay: "today" | "tomorrow";
  sheet: Sheet | null;
  drawer: boolean;
  quote: { key: string; state: "busy" | "ok" | "err"; reply: QuoteReply | null } | null;
  alerts: Record<string, LineAlert>;
  /**
   * `optIn`: "Email me news and offers", the diner's own tick, off until they tick it.
   * `textsOk`: "Text me when my order is ready", a box of its own shown once a mobile is typed: off until they tick
   * it, and off again when the number is emptied or is one no text can go to.
   * `pay`: how they pay, when the kitchen takes payments online: now (the default) or at pickup.
   */
  form: { name: string; email: string; phone: string; note: string; optIn: boolean; textsOk: boolean; pay: "now" | "pickup"; noReview: boolean };
  /** Picked up, or brought to the door; and where to: the address, an area picked by its name, whether to save the address. */
  way: "pickup" | "delivery";
  to: DoorAddress;
  toArea: number | null;
  toTouched: Partial<Record<keyof DoorAddress | "phone", boolean>>;
  keepAddress: boolean;
  /** Whether the kitchen takes payments online right now; null until asked (and then "no" while unanswered). */
  payments: OnlinePayments | null;
  /** Placed to pay now: the moment's hand-off to the pay page ("Taking you to the secure payment page…"). */
  taking: boolean;
  touched: Partial<Record<"name" | "email" | "phone", boolean>>;
  /** Details Adminium refused, by field, until the diner changes them. */
  fieldErrors: Partial<Record<"name" | "email" | "phone" | "note" | "door", FieldError>>;
  /** The first visit's time is chosen for the diner; after that only the diner chooses. */
  autoPick: boolean;
  placing: boolean;
  placeError: PlaceError | null;
  /** Kept from the first press until an answer: a retry lands on the same order. */
  clientKey: string | null;
  /** The total the dialog showed, as Adminium wrote it: what "Place order" then sends. */
  priceChanged: { lines: { name: string; from: number; to: number }[]; total: number; totalText: string } | null;
  soldOut: { dishId: Id; short: boolean; left: number | null; day: Day } | null;
  slotNotice: SlotNotice | null;
  placed: Placed | null;
  /** The code the diner applied, as Adminium took it; and the one gift card that is to pay. */
  code: string | null;
  card: string | null;
  /** The reward the signed-in diner swapped points for and put on this order: sent beside a code, never as one they could read out. */
  reward: { id: string; name: string } | null;
  /** Which of them is being asked about now: the totals wait for it. */
  checking: "code" | "card" | "reward" | null;
  /** What is typed in the code and the gift card fields and not applied yet: asked about before an order is placed, never dropped. */
  codeDraft: string;
  cardDraft: string;
  codeError: CodeError | null;
  cardError: CardError | null;
  rewardError: CodeError | null;
  /** The order's price moved at the save because a code no longer applies: said above the button until the diner acts. */
  priceMoved: boolean;
}

/** Per install: a later install's page keeps its own cart (`lib/mountKey.ts`); the bare mount keeps the old key. */
const CART_KEY = mountKey("online-ordering-cart");

function storedCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw === null ? [] : (JSON.parse(raw) as unknown);
    return Array.isArray(parsed) ? (parsed as CartLine[]).filter((l) => typeof l.key === "string" && typeof l.dishId === "number") : [];
  } catch {
    return [];
  }
}

export const useDiner = create<DinerState>(() => ({
  load: "busy",
  data: null,
  slots: {},
  dishes: {},
  cart: storedCart(),
  pick: null,
  pickDay: "today",
  sheet: null,
  drawer: false,
  quote: null,
  alerts: {},
  form: { name: "", email: "", phone: "", note: "", optIn: false, textsOk: false, pay: "now", noReview: false },
  way: "pickup",
  to: NO_ADDRESS,
  toArea: null,
  toTouched: {},
  keepAddress: false,
  payments: null,
  taking: false,
  touched: {},
  placing: false,
  placeError: null,
  fieldErrors: {},
  autoPick: true,
  clientKey: null,
  priceChanged: null,
  soldOut: null,
  slotNotice: null,
  placed: null,
  code: null,
  card: null,
  reward: null,
  checking: null,
  codeDraft: "",
  cardDraft: "",
  codeError: null,
  cardError: null,
  rewardError: null,
  priceMoved: false,
}));

// A cart waiting for the free times to be priced on: priced as soon as they are read.
useDiner.subscribe((state, before) => {
  if (state.slots !== before.slots && state.cart.length > 0 && state.quote === null) scheduleQuote();
});

useDiner.subscribe((state, before) => {
  if (state.cart === before.cart) return;
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  } catch {
    // Not kept across a reload; still there now.
  }
});

const get = useDiner.getState;
const set = useDiner.setState;
const port = () => sources().diner;

// ── the kitchen's clock and days ────────────────────────────────────────────

export function zoneOf(): string {
  return get().data?.zone ?? sources().zone;
}
export const todayOf = (now: number): Day => venueDay(now, zoneOf());
export const minutesOf = (now: number): number => venueMinutes(now, zoneOf());

/** Minutes of notice a diner must give, and minutes per slot. */
export function rulesOf(): { notice: number; slot: number; prep: number; maxItems: number; preorderDays: number; online: boolean } {
  const s: Row = get().data?.settings ?? { id: 0 };
  return {
    notice: Number(s["lead_minutes"] ?? 20),
    slot: Number(s["slot_minutes"] ?? 15),
    prep: Number(s["prep_minutes"] ?? 15),
    maxItems: Number(s["max_items"] ?? 12),
    preorderDays: Number(s["preorder_days"] ?? 1),
    online: s["online_on"] !== false,
  };
}

/** The times offered on a day, as the picker shows them. */
export function slotsOn(day: Day, now: number): Slot[] {
  const answer = get().slots[day];
  if (answer === undefined) return [];
  return offeredSlots(day, answer, todayOf(now), minutesOf(now), rulesOf().notice);
}

/** The day the diner is ordering for: today while it has a free time, else tomorrow when that is open and in reach. */
export function activeDay(now: number): Day {
  const today = todayOf(now);
  const tomorrow = addDays(today, 1);
  const todayFree = slotsOn(today, now).some((s) => !s.off);
  const tomorrowOpen = tomorrowOpenFor(now);
  if (!todayFree) return tomorrowOpen ? tomorrow : today;
  return get().pickDay === "tomorrow" && tomorrowOpen ? tomorrow : today;
}

export function tomorrowOpenFor(now: number): boolean {
  const d = get().data;
  if (d === null || rulesOf().preorderDays < 1) return false;
  return hoursOn(addDays(todayOf(now), 1), d.hours, d.closures).open;
}

/** The chosen time, while it is still offered and free. */
export function validPick(now: number): { day: Day; time: string } | null {
  const pick = get().pick;
  if (pick === null) return null;
  const offered = slotsOn(pick.day, now).find((s) => s.time === pick.time);
  return offered !== undefined && !offered.off ? pick : null;
}

// ── loading ─────────────────────────────────────────────────────────────────

/** Reads what the page shows: the kitchen, its menu, hours and closures, then today's and tomorrow's slots and portions. */
export async function loadDiner(): Promise<void> {
  set({ load: "busy" });
  try {
    const p = port();
    const [config, settings, menu, hours, closures] = await Promise.all([p.config(), p.settings(), p.menu(), p.hours(), p.closures()]);
    const deliveries = config.deliveries === true;
    const areas = deliveries ? (await p.areas()).map(areaOfRow) : [];
    set({ data: { zone: config.timezone, currency: config.currency ?? sources().currency, offers: config.offers === true, deliveries, areas, settings, menu: menuModel(menu), hours, closures } });
    void readPayments();
    void readTextsReady();
    // The program for points, where the kitchen has one: Offers & gift cards' own.
    if (config.offers === true) void readProgram();
    // The kitchen's legal texts beside the free times: the band, the pages and the version an order sends. Their read
    // never throws (no answer is no texts), so it never stops the menu.
    await Promise.all([refreshAvailability(sources().clock.now()), readLegal()]);
    set({ load: "ok" });
  } catch {
    set({ load: "err" });
  }
}

/** Whether the kitchen takes payments online right now: asked when the page loads and again at checkout. Never throws. */
export async function readPayments(): Promise<OnlinePayments> {
  const said = await port().payments().catch(() => ({ online: false, test: false }));
  set({ payments: said });
  return said;
}

/**
 * Whether the order is to be paid now: the kitchen takes payments online, the
 * diner chose it, and something is left once a gift card paid its part (an
 * order a card pays in full has nothing to pay online).
 */
export function paysNow(): boolean {
  const s = get();
  if (s.payments?.online !== true || (s.form.pay !== "now" && !paidFirst())) return false;
  const quote = freshQuote();
  if (quote === null) return false;
  const due = quote.payment === null || quote.payment === undefined ? Number(quote.data["total"] ?? 0) : Number(quote.payment.due);
  return due > 0;
}

/** Brought, and the driver takes nothing at the door: the order waits until it is paid in full, by a gift card too. */
const paidFirst = (): boolean => delivering() && doorOf(get().data?.settings) === "none";

/** How the diner pays: now or at pickup. Kept while a press is unanswered, so a retry lands on the same order. */
export function setPay(pay: "now" | "pickup"): void {
  if (pendingRetry()) return;
  set({ form: { ...get().form, pay } });
}

/** The slots and portions of today and tomorrow, again (after an order, a refusal, the clock moving). */
export async function refreshAvailability(now: number): Promise<void> {
  const today = todayOf(now);
  const days = [today, addDays(today, 1)];
  const p = port();
  const [slots, dishes] = await Promise.all([Promise.all(days.map((d) => p.slots(d))), Promise.all(days.map((d) => p.dishes(d)))]);
  // What a dish is made of, where Inventory counts it: today's answer only — stock says nothing of another day.
  const ids = (get().data?.menu.dishes ?? []).map((dish) => dish.id);
  const words: StockWord[] = [];
  for (let i = 0; i < ids.length; i += 60) words.push(...(await p.stock(ids.slice(i, i + 60)).catch(() => [])));
  dishes[0] = withStock(dishes[0] ?? [], words);
  set({ slots: Object.fromEntries(days.map((d, i) => [d, slots[i]])), dishes: Object.fromEntries(days.map((d, i) => [d, dishes[i]])) });
  preselect(now);
}

/** Everything again: the settings may have changed (online orders switched off), the menu too. */
export async function reloadAll(): Promise<void> {
  const p = port();
  try {
    const [settings, menu, closures, areas] = await Promise.all([p.settings(), p.menu(), p.closures(), get().data?.deliveries === true ? p.areas() : Promise.resolve([] as Row[])]);
    const d = get().data;
    if (d !== null) set({ data: { ...d, areas: areas.map(areaOfRow), settings, menu: menuModel(menu), closures } });
    await refreshAvailability(sources().clock.now());
  } catch {
    // The page keeps what it had; the next action reads again.
  }
}

/**
 * A day's portions with Inventory's words folded in: a dish out of what it is
 * made of is sold out; one running low has no more left than its ingredients
 * allow (and no fewer than its portions say). The two are separate counts —
 * the kitchen's own for the day, and the shelf's — and the page shows the
 * tighter of them the one way it always has.
 */
export function withStock(portions: readonly DishState[], words: readonly StockWord[]): DishState[] {
  const out = portions.map((state) => ({ ...state }));
  for (const word of words) {
    if (word.state === "in" && word.left === undefined) continue;
    let state = out.find((one) => one.id === word.id);
    if (state === undefined) {
      state = { id: word.id, state: "on" };
      out.push(state);
    }
    if (state.state !== "on") continue;
    if (word.state === "out") state.state = "soldout";
    else if (word.left !== undefined) state.left = state.left === undefined ? word.left : Math.min(state.left, word.left);
  }
  return out;
}

/** The first visit's time: the earliest free one of the day being ordered for. Never changes a chosen one. */
function preselect(now: number): void {
  if (get().pick !== null || !get().autoPick) return;
  const day = activeDay(now);
  const first = slotsOn(day, now).find((s) => !s.off);
  if (first !== undefined) set({ pick: { day: first.day, time: first.time }, autoPick: false });
}

/**
 * While a press of "Place order" is unanswered (the kitchen could not be
 * reached), the order stays as it was sent: pressing again lands on it, and a
 * change first would make a second order.
 */
function pendingRetry(): boolean {
  if (get().clientKey === null || get().placing) return false;
  set({ placeError: "pending" });
  return true;
}

// ── the cart ────────────────────────────────────────────────────────────────

export { lineKey } from "../lib/menu.ts";

export const cartCount = (cart: readonly CartLine[]): number => cart.reduce((n, l) => n + l.qty, 0);

function setCart(cart: CartLine[]): void {
  if (pendingRetry()) return;
  const alerts = Object.fromEntries(Object.entries(get().alerts).filter(([key]) => cart.some((l) => l.key === key)));
  set({ cart, alerts, placeError: null });
  scheduleQuote();
}

export function openSheet(dishId: Id, editKey: string | null = null): void {
  const line = editKey === null ? undefined : get().cart.find((l) => l.key === editKey);
  const menu = get().data?.menu;
  const offered = (id: Id) => menu?.option(id)?.available !== false;
  set({ sheet: { dishId, editKey, options: line?.options.filter(offered) ?? [], note: line?.note ?? "", qty: line?.qty ?? 1 }, drawer: false });
}

export function closeSheet(): void {
  set({ sheet: null });
}

/** Picks or unpicks an option: one of a pick-one group; up to a group's most, where the chosen stay removable. */
export function toggleOption(groupId: Id, optionId: Id): void {
  const sheet = get().sheet;
  const group = get().data?.menu.dish(sheet?.dishId ?? -1)?.groups.find((g) => g.id === groupId);
  if (sheet === null || group === undefined) return;
  const inGroup = sheet.options.filter((id) => group.options.some((o) => o.id === id));
  const others = sheet.options.filter((id) => !inGroup.includes(id));
  let next: Id[];
  // A pick-one the diner must answer is a radio: a second tap keeps it.
  if (group.one) next = inGroup.includes(optionId) ? (group.min >= 1 ? inGroup : []) : [optionId];
  else if (inGroup.includes(optionId)) next = inGroup.filter((id) => id !== optionId);
  else if (inGroup.length >= group.max) return;
  else next = [...inGroup, optionId];
  set({ sheet: { ...sheet, options: [...others, ...next] } });
}

export function setSheet(patch: Partial<Pick<Sheet, "note" | "qty">>): void {
  const sheet = get().sheet;
  if (sheet !== null) set({ sheet: { ...sheet, ...patch } });
}

/** The sheet's dish into the cart (or its line changed): a line of the same dish, options and note gains the quantity. */
export function addSheetToCart(): string | null {
  const sheet = get().sheet;
  if (sheet === null) return null;
  const key = lineKey(sheet.dishId, sheet.options, sheet.note);
  let cart = get().cart.map((l) => ({ ...l }));
  if (sheet.editKey !== null) cart = cart.filter((l) => l.key !== sheet.editKey);
  const same = cart.find((l) => l.key === key);
  if (same !== undefined) same.qty = Math.min(20, same.qty + sheet.qty);
  else cart.push({ key, dishId: sheet.dishId, qty: sheet.qty, options: [...sheet.options], note: sheet.note.trim() });
  set({ sheet: null, drawer: true });
  setCart(cart);
  return sheet.editKey;
}

export function bumpQty(key: string, by: number): void {
  const cart = get()
    .cart.map((l) => (l.key === key ? { ...l, qty: Math.min(20, l.qty + by) } : l))
    .filter((l) => l.qty > 0);
  setCart(cart);
}

export function setQty(key: string, qty: number): void {
  setCart(get().cart.map((l) => (l.key === key ? { ...l, qty } : l)));
}

export function removeLine(key: string): void {
  setCart(get().cart.filter((l) => l.key !== key));
}

export function removeDish(dishId: Id): void {
  setCart(get().cart.filter((l) => l.dishId !== dishId));
}

export function replaceCart(lines: CartLine[]): void {
  setCart(lines);
}

export function setDrawer(open: boolean): void {
  set({ drawer: open });
}

// ── the pickup time ────────────────────────────────────────────────────────

export function choose(day: Day, time: string): void {
  if (pendingRetry()) return;
  set({ pick: { day, time }, slotNotice: null, placeError: null, autoPick: false });
  scheduleQuote();
}

export function choosePickDay(which: "today" | "tomorrow"): void {
  const pick = get().pick;
  const now = sources().clock.now();
  const day = which === "today" ? todayOf(now) : addDays(todayOf(now), 1);
  set({ pickDay: which, pick: pick !== null && pick.day === day ? pick : null });
  scheduleQuote();
}

// ── to the door ─────────────────────────────────────────────────────────────

/** Whether the kitchen brings orders to the door: Deliveries is there, delivery is switched on, and there is an area to drive to. */
export function drives(s: Pick<DinerState, "data"> = get()): boolean {
  const on = s.data?.settings["delivery_on"];
  return s.data !== null && s.data.deliveries && (on === true || on === 1) && s.data.areas.length > 0;
}
/** …and there is a way to pay for it: online, or at the door. */
export function deliveryOffered(s: Pick<DinerState, "data" | "payments"> = get()): boolean {
  return drives(s) && (s.payments?.online === true || doorOf(s.data?.settings) !== "none");
}
/** Whether this order is to be brought: chosen, and still offered. */
export const delivering = (): boolean => get().way === "delivery" && deliveryOffered();

/** The area the order goes to: the one its postcode lies in, else the one picked by its name; null while there is none. */
export function chosenArea(s: Pick<DinerState, "data" | "to" | "toArea"> = get()): Area | null {
  const areas = s.data?.areas ?? [];
  return areaFor(areas, s.to.postcode) ?? namedAreas(areas).find((one) => one.id === s.toArea) ?? null;
}

/** What the goods come to for an area's least order and its free delivery: after reductions, before the way. */
export const goodsOf = (row: Record<string, unknown>): number => Math.round((Number(row["subtotal"] ?? 0) - Number(row["discount"] ?? 0)) * 100) / 100;
/** The least order the area asks for, while the priced order is below it; else null. */
export function belowLeast(): number | null {
  const [area, quote] = [delivering() ? chosenArea() : null, freshQuote()];
  return area === null || area.least === null || quote === null || goodsOf(quote.data) >= area.least ? null : area.least;
}

export function setWay(way: "pickup" | "delivery"): void {
  if (get().way === way || pendingRetry()) return;
  set({ way, placeError: null });
  scheduleQuote();
}
export function setTo(patch: Partial<DoorAddress>): void {
  if (pendingRetry()) return;
  const { door: _was, ...fieldErrors } = get().fieldErrors;
  const before = chosenArea()?.id;
  set({ to: { ...get().to, ...patch }, placeError: null, fieldErrors });
  if (chosenArea()?.id !== before) scheduleQuote();
}
export function touchTo(name: keyof DoorAddress | "phone"): void {
  set({ toTouched: { ...get().toTouched, [name]: true } });
}
export function setToArea(id: number | null): void {
  if (pendingRetry()) return;
  set({ toArea: id, placeError: null });
  scheduleQuote();
}
export function setKeepAddress(on: boolean): void {
  if (pendingRetry()) return;
  set({ keepAddress: on });
}

/** The delivery's own values of an order made ready at `readyAt`; none while its area is not known. */
function doorValues(readyAt: unknown, forQuote: boolean): Record<string, unknown> {
  const [area, to] = [chosenArea(), get().to];
  if (area === null || typeof readyAt !== "string") return {};
  const text = (column: string, value: string) => (value.trim() === "" ? {} : { [column]: value.trim() });
  return {
    area_id: area.id,
    deliver_at: atDoor(readyAt, area.minutes),
    ...(forQuote ? {} : { ...text("address_line1", to.line1), ...text("address_line2", to.line2), ...text("postcode", to.postcode), ...text("town", to.town), ...text("door_note", to.note) }),
  };
}

// ── Adminium's price ────────────────────────────────────────────────────────

/**
 * The time a quote is asked for before the diner has picked one: Adminium
 * prices an order only on a pickup time it could hold, so the figures are
 * asked for the first free time of the day shown (else the other day) —
 * the prices are the same at any time; only what is sold out is the day's.
 */
function quoteTime(): { day: Day; time: string } | null {
  const s = get();
  if (s.pick !== null) return s.pick;
  const today = todayOf(sources().clock.now());
  const days = s.pickDay === "today" ? [today, addDays(today, 1)] : [addDays(today, 1), today];
  for (const day of days) {
    const free = (s.slots[day] ?? []).find((slot) => slot.state === "free");
    if (free !== undefined) return { day, time: free.time };
  }
  return null;
}

/** Through which door the order goes: to be brought once its area is known (until then it is priced without the way). */
export const delivers = (): { deliver?: true; paidFirst?: true } => (delivering() && chosenArea() !== null ? { deliver: true, ...(paidFirst() ? { paidFirst: true as const } : {}) } : {});

/** The order as it would be sent: the diner's values, each line with its options (a quote's at the time it is asked for). */
export function orderBody(values: Record<string, unknown> = {}, forQuote = false, tried: { code?: string | null; card?: string | null; reward?: string | null } = {}): OrderBody {
  const s = get();
  const pick = forQuote ? quoteTime() : s.pick;
  // What the diner applied — or, while one is being asked about, the one being tried.
  const code = tried.code === undefined ? s.code : tried.code;
  const card = tried.card === undefined ? s.card : tried.card;
  const reward = tried.reward === undefined ? (s.reward?.id ?? null) : tried.reward;
  // The code first and the reward after it: a refusal names its row by its place (`refusedCode`).
  const typed = [...(code === null ? [] : [code]), ...(reward === null ? [] : [heldCode(reward)])];
  const readyAt = pick === null ? null : new Date(instantOf(pick.day, pick.time, zoneOf())).toISOString();
  return {
    values: { ...values, ...(readyAt === null ? {} : { pickup_at: readyAt }), ...(delivering() ? doorValues(readyAt, forQuote) : {}) },
    children: {
      order_items: s.cart.map((l) => ({
        values: { menu_item_id: l.dishId, qty: l.qty, ...(l.note === "" ? {} : { note: l.note }) },
        ...(l.options.length === 0 ? {} : { children: { order_item_modifiers: l.options.map((id) => ({ values: { modifier_id: id } })) } }),
      })),
      ...(typed.length === 0 ? {} : { order_codes: typed.map((one) => ({ values: { typed: one } })) }),
      ...(card === null ? {} : { payments: [{ values: { card_code: card } }] }),
    },
  };
}

const quoteKeyOf = () => JSON.stringify([get().cart, get().pick ?? quoteTime(), get().code, get().card, get().reward?.id ?? null, delivering() ? (chosenArea()?.id ?? null) : null]);
let quoteTimer: ReturnType<typeof setTimeout> | null = null;

/** Asks Adminium for the order's figures once the cart has been still for a moment. */
export function scheduleQuote(): void {
  if (quoteTimer !== null) clearTimeout(quoteTimer);
  if (get().cart.length === 0) {
    set({ quote: null });
    return;
  }
  set({ quote: { key: quoteKeyOf(), state: "busy", reply: get().quote?.reply ?? null } });
  quoteTimer = setTimeout(() => void runQuote(), 250);
}

export async function runQuote(): Promise<void> {
  // Asked now, with what is there now: one that still waits its moment would only ask the same again.
  if (quoteTimer !== null) clearTimeout(quoteTimer);
  quoteTimer = null;
  const key = quoteKeyOf();
  if (get().cart.length === 0) return;
  // No free time today or tomorrow: nothing can be priced, and nothing ordered.
  if (quoteTime() === null) {
    set({ quote: null });
    return;
  }
  set({ quote: { key, state: "busy", reply: get().quote?.reply ?? null } });
  try {
    const reply = await port().quote(orderBody({}, true), delivers());
    // The cart, the time or the free times moved while it was asked: ask again for what is there now.
    if (quoteKeyOf() !== key) return scheduleQuote();
    // The card would not pay this order any more (spent meanwhile): taken off, and said under its field.
    if (get().card !== null && cardRefused(reply)) {
      set({ card: null, cardError: "invalid" });
      return scheduleQuote();
    }
    set({ quote: { key, state: "ok", reply }, alerts: {} });
    void refreshProgram();
  } catch (error) {
    if (quoteKeyOf() !== key) return scheduleQuote();
    // A change of the cart made the applied code or card fail: it is taken off, its field says why, and the order is priced without it.
    if (isApiError(error) && dropRefused(error)) return scheduleQuote();
    set({ quote: { key, state: "err", reply: null } });
    if (isApiError(error)) await readRefusal(error, "quote").catch(() => false);
  }
}

// ── a code, and a gift card ─────────────────────────────────────────────────

/** Whether a quote says the gift card on the order would pay nothing: Adminium's one answer for a card that is not valid. */
const cardRefused = (reply: QuoteReply): boolean => (reply.postings ?? []).some((one) => one.ledger === "value" && one.state === "refused");

/** Whether a refusal is about the typed code (a child of the order named `order_codes`). */
const aboutCode = (error: ApiError): boolean => error.code === "PUBLIC_WRITE_REFUSED" && (error.params["child"] === "order_codes" || error.params["column"] === "typed");
/** Which of an order's typed rows a refusal is about, when it holds a code and a reward: the code is the first. */
const refusedCode = (error: ApiError, code: string | null, reward: string | null): "code" | "reward" => {
  if (code === null || reward === null) return code === null ? "reward" : "code";
  return Number(error.params["index"] ?? 0) === 1 ? "reward" : "code";
};
/** …or about the gift card: its own refusal, or the payment's row. */
const aboutCard = (error: ApiError): boolean => error.code === "PUBLIC_CARD_REFUSED" || (error.code === "PUBLIC_WRITE_REFUSED" && error.params["child"] === "payments");

/** What Adminium said of a typed code, as the field says it. Whether a code exists is never told apart from "used up". */
export function codeErrorOf(error: ApiError): CodeError {
  if (error.code === "PUBLIC_RATE_LIMITED") return { kind: "busy" };
  const reason = error.params["reason"];
  // Offers & gift cards is switched off, or gone: it takes nothing now, whatever was typed.
  if (reason === "add-on-off" || reason === "add-on-unavailable") return { kind: "off" };
  if (reason === "needs-minimum") return { kind: "minimum", amount: String(error.params["amount"] ?? "") };
  if (reason === "not-for-these-items") return { kind: "items" };
  if (reason === "needs-sign-in") return { kind: "signin" };
  // No reason at all: Offers & gift cards is not there to ask.
  return { kind: typeof reason === "string" ? "invalid" : "off" };
}

const cardErrorOf = (error: ApiError): CardError => (error.code === "PUBLIC_RATE_LIMITED" ? "busy" : error.params["reason"] === "add-on-off" ? "off" : error.code === "PUBLIC_CARD_REFUSED" ? "invalid" : "off");

/** Takes off the applied code, reward or card a refusal is about, and keeps why for its field. False when it is about neither. */
function dropRefused(error: ApiError): boolean {
  const { code, reward } = get();
  if ((code !== null || reward !== null) && aboutCode(error)) {
    if (refusedCode(error, code, reward?.id ?? null) === "reward") set({ reward: null, rewardError: codeErrorOf(error) });
    else set({ code: null, codeError: codeErrorOf(error) });
    return true;
  }
  if (get().card !== null && aboutCard(error)) {
    set({ card: null, cardError: cardErrorOf(error) });
    return true;
  }
  return false;
}

/** A code as codes are kept: no spaces, upper case. */
const codeAsKept = (text: string) => text.replace(/\s+/g, "").toUpperCase();

/**
 * A gift card's code as the page's door takes one: `GC-` and twelve
 * characters, dashes and spaces left out as the diner pleases. Null when it is
 * not that — the page then says so without asking, and spends no guess.
 */
export function cardAsKept(text: string): string | null {
  const bare = text.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/^GC/, "");
  return bare.length === 12 ? `GC-${bare.slice(0, 4)}-${bare.slice(4, 8)}-${bare.slice(8)}` : null;
}

/**
 * Asks Adminium whether a code applies to this order, and applies it when it
 * does. The order is priced with it in the same answer; nothing is kept on a
 * refusal but why.
 */
export async function applyCode(text: string): Promise<boolean> {
  const code = codeAsKept(text);
  if (code === "" || get().checking !== null || get().cart.length === 0 || quoteTime() === null) return false;
  if (pendingRetry()) return false;
  set({ checking: "code", codeError: null, priceMoved: false });
  const asked = quoteKeyOf();
  try {
    const reply = await port().quote(orderBody({}, true, { code }), delivers());
    // The cart or the time moved while it was asked: the code stays, and the order as it is now is priced with it.
    const same = quoteKeyOf() === asked;
    set({ code, checking: null });
    if (same) set({ quote: { key: quoteKeyOf(), state: "ok", reply }, alerts: {} });
    else scheduleQuote();
    return true;
  } catch (error) {
    set({ checking: null });
    if (!isApiError(error) || error.status === 0 || error.status >= 500) set({ codeError: { kind: "busy" } });
    // About the code: its field says why. About the card already on the order: that is taken off, under its own field.
    else if ((aboutCode(error) && refusedCode(error, code, get().reward?.id ?? null) === "code") || error.code === "PUBLIC_RATE_LIMITED") set({ codeError: codeErrorOf(error) });
    else if (!dropRefused(error)) {
      // About the order itself (a dish ran out, the time filled up): said where it belongs, and the code is not blamed.
      await readRefusal(error, "quote").catch(() => false);
      scheduleQuote();
    } else scheduleQuote();
    return false;
  }
}

export function removeCode(): void {
  if (pendingRetry()) return;
  set({ code: null, codeError: null, priceMoved: false });
  scheduleQuote();
}

/** Puts a reward the diner swapped points for on this order, priced with it by Adminium; a refusal keeps nothing but why. */
export async function applyReward(held: { id: string; name: string }): Promise<boolean> {
  if (get().checking !== null || get().cart.length === 0 || quoteTime() === null || pendingRetry()) return false;
  set({ checking: "reward", rewardError: null, priceMoved: false });
  const asked = quoteKeyOf();
  try {
    const reply = await port().quote(orderBody({}, true, { reward: held.id }), delivers());
    const same = quoteKeyOf() === asked;
    set({ reward: { id: held.id, name: held.name }, checking: null });
    if (same) set({ quote: { key: quoteKeyOf(), state: "ok", reply }, alerts: {} });
    else scheduleQuote();
    return true;
  } catch (error) {
    set({ checking: null });
    if (!isApiError(error) || error.status === 0 || error.status >= 500) set({ rewardError: { kind: "busy" } });
    else if ((aboutCode(error) && refusedCode(error, get().code, held.id) === "reward") || error.code === "PUBLIC_RATE_LIMITED") set({ rewardError: codeErrorOf(error) });
    else if (!dropRefused(error)) {
      await readRefusal(error, "quote").catch(() => false);
      scheduleQuote();
    } else scheduleQuote();
    return false;
  }
}

export function removeReward(): void {
  if (pendingRetry()) return;
  set({ reward: null, rewardError: null, priceMoved: false });
  scheduleQuote();
}

/** The reward is not the diner's any more (undone, signed out, left the program): off the order with it. */
export function forgetReward(still: readonly string[] = []): void {
  const { reward } = get();
  if (reward === null || still.includes(reward.id)) return;
  set({ reward: null, rewardError: null });
  scheduleQuote();
}

/** Asks Adminium what a gift card would pay of this order, and puts it on the order when it would pay something. */
export async function applyCard(text: string): Promise<boolean> {
  const card = cardAsKept(text);
  if (get().checking !== null || get().cart.length === 0 || quoteTime() === null) return false;
  if (pendingRetry()) return false;
  if (card === null) {
    set({ cardError: "invalid" });
    return false;
  }
  set({ checking: "card", cardError: null });
  const asked = quoteKeyOf();
  try {
    const reply = await port().quote(orderBody({}, true, { card }), delivers());
    if (cardRefused(reply) || reply.payment === null || reply.payment === undefined) {
      set({ checking: null, cardError: "invalid" });
      return false;
    }
    const same = quoteKeyOf() === asked;
    set({ card, checking: null });
    if (same) set({ quote: { key: quoteKeyOf(), state: "ok", reply }, alerts: {} });
    else scheduleQuote();
    return true;
  } catch (error) {
    set({ checking: null });
    if (!isApiError(error) || error.status === 0 || error.status >= 500) set({ cardError: "busy" });
    else if (aboutCard(error) || error.code === "PUBLIC_RATE_LIMITED") set({ cardError: cardErrorOf(error) });
    else if (!dropRefused(error)) {
      await readRefusal(error, "quote").catch(() => false);
      scheduleQuote();
    } else scheduleQuote();
    return false;
  }
}

export function removeCard(): void {
  if (pendingRetry()) return;
  set({ card: null, cardError: null });
  scheduleQuote();
}

/** The field's own words are cleared as the diner types again. */
export function clearCodeError(): void {
  if (get().codeError !== null) set({ codeError: null });
}
export function clearCardError(): void {
  if (get().cardError !== null) set({ cardError: null });
}

/** A quote that answers for this very cart and time. */
export function freshQuote(): QuoteReply | null {
  const q = get().quote;
  return q !== null && q.state === "ok" && q.key === quoteKeyOf() ? q.reply : null;
}

// ── refusals, as the page says them ───────────────────────────────────────────

/** What a refusal of a quote or an order means for the page. Returns true when it was said. */
async function readRefusal(error: ApiError, during: "quote" | "place"): Promise<boolean> {
  const s = get();
  const now = sources().clock.now();
  const day = s.pick?.day ?? todayOf(now);
  const line = refusedLine(error);
  const target = line === null ? undefined : s.cart[line];
  if (error.code === "PUBLIC_SWITCHED_OFF") {
    await reloadAll();
    if (during === "place") set({ placeError: "stopped" });
    return true;
  }
  // No portions left, or (with Inventory) not enough of what the dish is made of: the same words, on the same line.
  if ((error.code === "PUBLIC_SOLD_OUT" || error.code === "PUBLIC_OUT_OF_STOCK") && target !== undefined) {
    await refreshAvailability(now);
    const state = get().dishes[day]?.find((d) => d.id === String(target.dishId));
    // How many are in, where Inventory's owner chose to tell it; else what the page already holds.
    const told = error.code === "PUBLIC_OUT_OF_STOCK" && typeof error.params["left"] === "string" && Number.isFinite(Number(error.params["left"])) ? Math.floor(Number(error.params["left"])) : null;
    const left = told ?? state?.left ?? null;
    // Still on sale: some are left — how many, the page is told only below five.
    const alert: LineAlert =
      state?.state === "on" ? (left !== null && left > 0 ? { kind: "short", left, day } : { kind: "fewer", day }) : { kind: "soldout", day };
    set({ alerts: { ...get().alerts, [target.key]: alert } });
    if (during === "place") set({ soldOut: { dishId: target.dishId, short: alert.kind !== "soldout", left: alert.kind === "short" ? alert.left : null, day } });
    return true;
  }
  const reason = error.params["reason"];
  if (error.code === "PUBLIC_WRITE_REFUSED" && reason === "not-offered" && target !== undefined) {
    const path = error.params["path"];
    const optionIndex = Array.isArray(path) && path[2] === "order_item_modifiers" && typeof path[3] === "number" ? path[3] : null;
    const menu = s.data?.menu;
    const name = optionIndex === null ? (menu?.dish(target.dishId)?.name ?? "") : (menu?.option(target.options[optionIndex] ?? -1)?.name ?? "");
    set({ alerts: { ...get().alerts, [target.key]: { kind: "gone", name, dish: optionIndex === null } } });
    await reloadAll();
    return true;
  }
  // A detail as the diner typed it: the field says so.
  const column = error.params["column"];
  if (error.code === "PUBLIC_WRITE_REFUSED" && line === null && (column === "name" || column === "email" || column === "phone" || column === "note")) {
    const kind: FieldError = column === "email" || column === "phone" || reason === "format" ? "invalid" : "plain";
    set({ fieldErrors: { ...get().fieldErrors, [column]: kind }, ...(column === "note" ? {} : { touched: { ...get().touched, [column]: true } }) });
    return true;
  }
  // The note for the driver, or a part of the address.
  if (error.code === "PUBLIC_WRITE_REFUSED" && line === null && typeof column === "string" && ["address_line1", "address_line2", "postcode", "town", "door_note"].includes(column)) {
    set({ fieldErrors: { ...get().fieldErrors, door: "plain" } });
    return true;
  }
  // A line's note Adminium would not take: the line says so, and its sheet opens to change it.
  if (error.code === "PUBLIC_WRITE_REFUSED" && target !== undefined && column === "note") {
    set({ alerts: { ...get().alerts, [target.key]: { kind: "note" } } });
    return true;
  }
  // A dish's option rules moved under the line (fewer or more to choose now): chosen again.
  if (error.code === "PUBLIC_WRITE_REFUSED" && target !== undefined && error.params["group"] !== undefined) {
    set({ alerts: { ...get().alerts, [target.key]: { kind: "options" } } });
    await reloadAll();
    return true;
  }
  if (error.code === "PUBLIC_WRITE_REFUSED" && reason === "too-many" && error.params["column"] === "qty" && line === null) {
    if (during === "place") set({ placeError: "toomany" });
    return true;
  }
  if ((error.code === "PUBLIC_SLOT_FULL" || (error.code === "PUBLIC_WRITE_REFUSED" && error.params["column"] === "pickup_at")) && s.pick !== null) {
    // `out-of-hours`: the day's hours moved under the time; `out-of-range`: too soon now, or too far ahead.
    const why: SlotNotice["reason"] = error.code === "PUBLIC_SLOT_FULL" ? "full" : reason === "paused" ? "paused" : reason === "closed" || reason === "out-of-hours" ? "closed" : "too-soon";
    set({ slotNotice: { time: s.pick.time, day: s.pick.day, reason: why }, pick: null, autoPick: false });
    await refreshAvailability(now);
    return true;
  }
  // The applied code or card was refused at the save (used meanwhile, spent meanwhile): taken off, said under its field.
  if (during === "place" && dropRefused(error)) {
    set({ priceMoved: true });
    return true;
  }
  if (error.code === "PUBLIC_PRICE_CHANGED" && during === "place") {
    const before = freshQuoteLines();
    // The lines as the save would have written them, under their list: `{order_items: [{data, children}]}`.
    const lines = (error.params["lines"] as { order_items?: { data: Record<string, unknown> }[] } | undefined)?.order_items ?? [];
    const changed = lines
      .map((l, i) => ({ name: s.data?.menu.dish(s.cart[i]?.dishId ?? -1)?.name ?? "", from: before[i] ?? 0, to: Number(l.data["unit_total"] ?? 0) }))
      .filter((l) => l.from !== l.to);
    // No dish's price moved: the code ran out between the quote and the save. The strip says so, the code
    // is gone and its field says why; the diner looks at the new total and presses again.
    if (changed.length === 0 && (get().code !== null || get().reward !== null)) {
      // (Which it was — the code, an offer that ended, the tax — the next price says: a code that no longer applies is refused there, and taken off with its reason.)
      set({ priceMoved: true });
      scheduleQuote();
      return true;
    }
    set({ priceChanged: { lines: changed, total: Number(error.params["total"] ?? 0), totalText: String(error.params["total"] ?? "") } });
    return true;
  }
  return false;
}

/** Each line's price for one, as the last quote answered it. */
function freshQuoteLines(): number[] {
  const lines = get().quote?.reply?.children?.order_items ?? [];
  return lines.map((l) => Number(l.data["unit_total"] ?? 0));
}

// ── checkout ────────────────────────────────────────────────────────────────

export function setField(name: Exclude<keyof DinerState["form"], "optIn" | "textsOk" | "noReview">, value: string): void {
  if (pendingRetry()) return;
  const { [name as "name"]: _was, ...fieldErrors } = get().fieldErrors;
  const form = { ...get().form, [name]: value };
  // The box for texts goes with the number it was for: emptied, or one no text can go to, it is off again.
  if (name === "phone" && !textBoxShown(value)) form.textsOk = false;
  set({ form, placeError: null, fieldErrors });
}

/** "Don't ask me to review this order": this order only, nothing kept for the diner. */
export function setNoReview(on: boolean): void {
  if (pendingRetry()) return;
  set({ form: { ...get().form, noReview: on } });
}

/** Whether checkout says the kitchen will ask for a review, with its box: only while the kitchen asks for one. */
export function reviewsAsked(data: Pick<Loaded, "settings"> | null | undefined = get().data): boolean {
  const on = data?.settings["reviews_on"];
  return on === true || on === 1;
}

/** The tick for the kitchen's news, given or taken off before the order goes. */
export function setOptIn(on: boolean): void {
  if (pendingRetry()) return;
  set({ form: { ...get().form, optIn: on } });
}

/**
 * Whether checkout offers "Text me when my order is ready": only while Adminium has texts set up (`textsReady`),
 * and the kitchen has not switched its ready text off.
 */
export function textsOffered(data: Pick<Loaded, "settings" | "textsReady"> | null | undefined = get().data): boolean {
  const on = data?.settings["ready_text_on"];
  return data?.textsReady === true && (on === true || on === 1);
}

/** Asks Adminium whether a text can come at all; no answer is no. */
export async function readTextsReady(): Promise<void> {
  const ready = await port().textsReady().catch(() => false);
  const d = get().data;
  if (d !== null) set({ data: { ...d, textsReady: ready } });
}

/** Whether the box for texts can be ticked for a number: one typed, and not in mainland China. */
export function textBoxShown(phone: string): boolean {
  return phone.trim() !== "" && !mainlandChina(phone);
}

/** The box "Text me when my order is ready", ticked or not; only while a number it can be for is typed. */
export function setTextsOk(on: boolean): void {
  if (pendingRetry()) return;
  const f = get().form;
  set({ form: { ...f, textsOk: on && textsOffered() && textBoxShown(f.phone) } });
}

export function touch(name: "name" | "email" | "phone"): void {
  set({ touched: { ...get().touched, [name]: true } });
}

/** A retry key as the public API wants one: 32 characters of base64url. */
export function mintKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Places the order: the diner's details, the lines, the time, and the total
 * they were shown. A lost answer keeps the retry key — pressing again lands
 * on the same order — and a busy slot is tried once more, quietly.
 */
export function setOfferDraft(which: "code" | "card", text: string): void {
  set(which === "code" ? { codeDraft: text } : { cardDraft: text });
}

export async function placeOrder(language: string, shownTotal?: string): Promise<Placed | null> {
  // A code or a gift card typed and never applied is asked about first: applied, the diner sees the new total
  // and presses again; refused, its field says why. An order is never placed at full price past a typed code.
  if (get().data?.offers === true && !get().placing && get().clientKey === null) {
    const typedCode = get().codeDraft.trim();
    const typedCard = get().cardDraft.trim();
    if (typedCode !== "" && get().code === null) {
      if (await applyCode(typedCode)) set({ codeDraft: "", priceMoved: true });
      return null;
    }
    if (typedCard !== "" && get().card === null) {
      if (await applyCard(typedCard)) set({ cardDraft: "", priceMoved: true });
      return null;
    }
  }
  const s = get();
  const quote = freshQuote();
  // While a code, a card or a reward is being put on the order, the price shown is not yet the one with it.
  if (s.placing || s.checking !== null || quote === null || s.pick === null) return null;
  const payNow = paysNow();
  const door = delivers();
  // To be brought, and nobody knows where to: the button says so, and nothing is sent.
  if (delivering() && door.deliver !== true) return null;
  const clientKey = s.clientKey ?? mintKey();
  set({ placing: true, placeError: null, clientKey, slotNotice: null, priceMoved: false });
  // The press answers the line that the texts moved: it is said again only if they moved once more.
  useLegal.setState({ moved: false });
  const f = s.form;
  const values = {
    name: f.name.trim(),
    email: f.email.trim(),
    ...(f.phone.trim() === "" ? {} : { phone: f.phone.trim() }),
    ...(f.note.trim() === "" ? {} : { note: f.note.trim() }),
    language,
    client_key: clientKey,
    // Unticked writes nothing in Adminium's consent log: it takes back no yes the diner gave before.
    opt_in: f.optIn,
    // The box for texts: a yes only for the number sent beside it, and only while the kitchen offers it.
    texts_ok: f.textsOk && textsOffered() && textBoxShown(f.phone) && door.deliver !== true,
    // The diner's no to a review of this order: sent only ticked, and only to a kitchen that asks (its settings say so,
    // so its install has the column).
    ...(f.noReview && reviewsAsked() ? { no_review_request: true } : {}),
    // The points rate the page shows, so that a change of it in this very hour does not break what it said.
    ...shownRate(),
  };
  // The total the diner was shown, exactly as Adminium wrote it (a currency may have three places); and the version of
  // the kitchen's legal texts the page shows (the door sends it only where the install's config takes it).
  const version = shownVersion();
  const body = { ...orderBody(values), expect: { total: shownTotal ?? String(quote.data["total"]) }, ...(version === null ? {} : { legalVersion: version }) };
  for (let attempt = 0; ; attempt += 1) {
    try {
      const reply = await port().place(body, clientKey, { ...(payNow ? { payNow: true } : {}), ...door });
      const placed: Placed = {
        id: reply.data.id,
        number: String(reply.data["number"]),
        token: reply.link?.token ?? null,
        email: values.email,
        name: values.name,
        pickupAt: String(reply.data["pickup_at"]),
        deliverAt: door.deliver === true ? String(reply.data["deliver_at"] ?? body.values["deliver_at"]) : null,
        total: Number(reply.data["total"]),
        // From the save itself, never from the quote before it.
        // (A save sent again answers the order as it stands, with no payment beside it: its own "to pay" is read.)
        toPay: reply.payment !== null && reply.payment !== undefined ? Number(reply.payment.due) : Number(reply.data["to_pay"] ?? reply.data["due"] ?? reply.data["total"]),
        replayed: reply.replayed === true,
        ...(payNow ? { payUrl: reply.payUrl ?? null } : {}),
      };
      set({ placing: false, placed, cart: [], clientKey: null, quote: null, alerts: {}, priceChanged: null, pick: null, form: { ...get().form, note: "", optIn: false, textsOk: false, pay: "now", noReview: false }, touched: {}, code: null, card: null, reward: null, codeDraft: "", cardDraft: "", codeError: null, cardError: null, rewardError: null, priceMoved: false });
      // The address, for the next time: only when the signed-in diner asked for it. Theirs to remove again under their account.
      if (door.deliver === true && s.keepAddress) {
        const { address_line1, address_line2, postcode, town, door_note } = body.values as Record<string, string | undefined>;
        const kept = Object.fromEntries(Object.entries({ address_line1, address_line2, postcode, town, door_note }).filter((one): one is [string, string] => one[1] !== undefined));
        void import("./account.ts").then((account) => account.keepAddress(kept)).catch(() => undefined);
      }
      set({ keepAddress: false });
      // A signed-in diner's own list is read again: the new order was missing from "Order again" until a reload.
      void import("./account.ts").then((account) => account.ordersAfterPlacing()).catch(() => undefined);
      refreshAvailability(sources().clock.now()).catch(() => undefined);
      return placed;
    } catch (error) {
      if (isApiError(error) && error.code === "PUBLIC_SLOT_BUSY" && attempt === 0) continue;
      set({ placing: false });
      if (!isApiError(error) || error.status === 0 || error.status >= 500 || error.code === "PUBLIC_UPSTREAM_UNAVAILABLE") {
        // The order may be in (no answer, or a proxy's or the server's error after it was made): the key is kept, and pressing again lands on it.
        set({ placeError: "offline" });
        return null;
      }
      // A named refusal: nothing was made, and the next press is a new order.
      set({ clientKey: null });
      // The kitchen published its legal texts again while the diner ordered (the version shown is neither the newest
      // nor the one before it within two hours): nothing is ordered. The texts are read again while the button stays
      // busy, the page says so above it, and the next press sends the version shown now.
      if (error.code === "LEGAL_VERSION_MOVED") {
        set({ placing: true });
        await readLegal();
        useLegal.setState({ moved: true });
        set({ placing: false });
        return null;
      }
      // Placed to pay now while the kitchen had just stopped taking payments online: said, and the choice goes with it.
      if (payNow && error.code === "PUBLIC_SWITCHED_OFF" && (await readPayments()).online === false && rulesOf().online) {
        set({ placeError: "payOff" });
        scheduleQuote();
        return null;
      }
      if (error.code === "PUBLIC_LIMIT_REACHED") set({ placeError: "limit" });
      else if (error.code === "PUBLIC_RATE_LIMITED") set({ placeError: "busy" });
      else if (!(await readRefusal(error, "place").catch(() => false))) {
        // An order to be brought is made only as its area says now: the areas are read again, and what moved is said.
        const was = JSON.stringify(chosenArea());
        if (door.deliver === true) await reloadAll();
        set({ placeError: door.deliver === true && JSON.stringify(delivering() ? chosenArea() : null) !== was ? "area" : "failed" });
      }
      if (error.code !== "PUBLIC_PRICE_CHANGED") scheduleQuote();
      return null;
    }
  }
}

/** The price changed: accept the new total and place again. */
export async function acceptNewPrice(language: string): Promise<Placed | null> {
  const shown = get().priceChanged?.totalText;
  set({ priceChanged: null });
  await runQuote();
  // The total the dialog showed: if it moved again meanwhile, Adminium says so once more.
  return placeOrder(language, shown === "" ? undefined : shown);
}

export function dismissPriceChanged(): void {
  set({ priceChanged: null });
  scheduleQuote();
}

export function closeSoldOut(): void {
  set({ soldOut: null });
}

/** Only N left: make the line that many. */
export function makeIt(dishId: Id, left: number): void {
  set({ soldOut: null });
  setCart(get().cart.map((l) => (l.dishId === dishId ? { ...l, qty: left } : l)));
}

/** A dish sold out, or its line gone: take it off. */
export function takeOff(dishId: Id): void {
  set({ soldOut: null });
  removeDish(dishId);
}

export function followedPlaced(): Placed | null {
  return get().placed;
}

export function isOrderLine(key: string): boolean {
  return get().cart.some((l) => l.key === key);
}

export type { Row };
