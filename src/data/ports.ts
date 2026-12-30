/**
 * The two doors the screens go through — one per side of the app, each the
 * calls that side makes and nothing else.
 *
 *   DinerPort    the order page: the public API through the kitchen's
 *                browser key (the menu, the slots, placing an order, the
 *                order's own link, signing in, a large-order enquiry);
 *   KitchenPort  the kitchen's screens: the data API as a signed-in person
 *                (the board, moves and cancels, hand-offs, slots and pauses,
 *                today's menu, phone orders, the hours).
 *
 * Every answer is a wire shape (`wire.ts`) and every refusal an `ApiError`
 * carrying Adminium's code, so a screen has one path whoever answers: the
 * real server, or the demo's stand-in, which plays the same rules.
 */
import type { LegalNeedsFacts } from "@adminiumjs/legal-kit";
import type { VisitChoiceClient } from "@adminiumjs/skin-kit/visits";

import type { PageEntry, ServedPage } from "../app/pages.ts";
import type { RvHold, RvMode, RvOpen, RvReason, RvSent, RvSource, RvTaken } from "../reviews-module/index.ts";

import type { GuestPoints, MyPoints, PointsAct, PointsProgram } from "./points.ts";
import type { Applied, CardPayment, ClaimReply, DishState, Id, KitchenStock, LegalTexts, LiveFrame, OnlinePayments, OrderBody, OrderReply, PaymentState, PublicConfig, QuoteReply, Row, SlotCount, SlotTime, StockWord } from "./wire.ts";

/** The skin package the order page wears: its name, and whether the server's admin chose it for every install. */
export interface SkinPackage {
  name: string;
  server: boolean;
}

/** The menu as the order page reads it: only what is on, and sold online. */
export interface Menu {
  categories: Row[];
  items: Row[];
  groups: Row[];
  options: Row[];
}

/** An order with its lines, and each line with its options. */
export interface OrderWithLines {
  order: Row;
  lines: (Row & { options: Row[] })[];
  /** What gift cards paid of it, oldest first; none for an order no card paid (and from a door that reads none). */
  payments?: Row[];
  /** The reductions it was saved with, by name, where the door tells them (one order read by its diner). */
  applied?: Applied[];
  /** What went back of its payments, oldest first: to a gift card, or online (the kitchen's door only). */
  refunds?: Row[];
  /**
   * Its ready texts, as the outbox holds them, for an order whose diner asked for one (the kitchen's door only):
   * whether each went, and Adminium's fixed sentence when it did not. Never who it went to.
   */
  texts?: Row[];
}

/** Whether the kitchen takes payments, and whether this person may give money back. */
export interface KitchenPayments {
  /** Switched on for the app in Adminium's Payments: the screens show the payment parts. */
  on: boolean;
  /** May give back what a diner paid online. */
  refund: boolean;
  /** May write down money the counter handed back: a manager, whether or not the kitchen takes payments online. */
  counter?: boolean;
}
/** How the counter hands money back. */
export type CounterWay = "cash" | "card";

/** How an order was paid at the hand-over: one way, a gift card and the rest another way, or all of it online before. */
export type PaidBy = "cash" | "card" | "gift_card" | "mixed" | "online";

/** Why a review is hidden: Forms & surveys' reasons, the author's own request among them. */
export type HideReason = "abusive" | "names-someone" | "not-about-us" | "looks-fake" | "author-asked";

/** What a manager changes of a review. */
export interface ReviewChange {
  state?: "published" | "hidden";
  hide_reason?: HideReason | null;
  reply?: string | null;
}

/** The kitchen's review settings, as its Reviews tab saves them. */
export interface ReviewSettings {
  reviews_on?: boolean;
  reviews_public?: boolean;
  /** How a new review goes out; and when the Reviews tab's one-time note about it was answered (ISO). */
  reviews_publish?: RvMode;
  reviews_publish_asked?: string;
  email?: string | null;
  review_link?: string | null;
}

/** Which door an order was read through: its own link, or the signed-in diner's orders. */
export type OrderDoor = "link" | "account";

export interface DinerPort {
  /**
   * The kitchen's live Landing pages (`../app/pages.ts`), while Adminium serves any to this install (the Landing pages
   * add-on attached): the list, and one by its address (null for a draft, a page switched off or one never made).
   * Absent from a door that serves none: the order page names no pages and `/pages/<address>` is the not-found page.
   */
  landingPages?(): Promise<PageEntry[]>;
  landingPage?(address: string): Promise<ServedPage | null>;
  config(): Promise<PublicConfig>;
  settings(): Promise<Row>;
  menu(): Promise<Menu>;
  hours(): Promise<Row[]>;
  closures(): Promise<Row[]>;

  /** Each pickup time of a day (`YYYY-MM-DD`). */
  slots(date: string): Promise<SlotTime[]>;
  /** Each dish's portions on a day; `qty` asks whether that many are left. */
  dishes(date: string, qty?: number): Promise<DishState[]>;

  /**
   * Inventory's words for some dishes (at most sixty at a time): whether what
   * each is made of is in. Empty while Inventory is not in use, and for a dish
   * that is linked to nothing — the page then says nothing of it.
   */
  stock(dishIds: readonly Id[]): Promise<StockWord[]>;

  /** Where the kitchen drives, with what each area costs; none where the install has no such list. Never throws. */
  areas(): Promise<Row[]>;
  /** The signed-in diner's saved addresses, newest first; one more; one removed (its address emptied). */
  myAddresses(): Promise<Row[]>;
  saveAddress(values: Record<string, string>): Promise<Row>;
  dropAddress(id: Id): Promise<void>;

  /** The order priced by Adminium, written nowhere. `deliver`: brought to the door (its area and its time there in the body). */
  quote(body: OrderBody, opts?: { deliver?: boolean; paidFirst?: boolean }): Promise<QuoteReply>;
  /**
   * The order placed. `clientKey` makes a retry land on the same order.
   * `payNow`: placed to be paid online now — made waiting for its payment,
   * the reply carrying the link to pay it.
   */
  place(body: OrderBody, clientKey: string, opts?: { payNow?: boolean; deliver?: boolean; paidFirst?: boolean }): Promise<OrderReply>;

  /** Whether the kitchen takes payments online right now. Never throws: no answer is "not now". */
  payments(): Promise<OnlinePayments>;
  /** Whether a text can come at all (a provider and a sender set in Adminium, texts not switched off). Never throws: no answer is no. */
  textsReady(): Promise<boolean>;
  /**
   * The kitchen's legal texts, as Adminium keeps them for this install (0.3.86+): the newest version, never cached, so
   * a publish shows on the next read. Never throws: `NO_LEGAL` from an Adminium or an install that keeps none, and
   * from a read refused or unanswered. Absent from a door that cannot read them.
   */
  legal?(): Promise<LegalTexts>;
  /** The link to pay an order waiting for its payment: the one already open, never a second. */
  payLink(door: OrderDoor, id: Id): Promise<string>;
  /** An order waiting for its payment, made new to be paid at pickup instead. */
  payAtPickup(door: OrderDoor, id: Id): Promise<Row>;
  /** Where the order's newest online payment stands; null when Adminium could not say. */
  paymentState(door: OrderDoor, id: Id): Promise<PaymentState | null>;
  /**
   * The demo's pay page (the website's demo only): a moment's hand-off that
   * pays the order at once. A real door has none, and goes to `payUrl`.
   */
  demoPay?(id: Id): void;

  /** Opens the order behind its own link (the code in the link's fragment). */
  openLink(token: string): Promise<ClaimReply>;
  /** The order the link opened. */
  linkedOrder(): Promise<OrderWithLines>;
  /**
   * What a gift card holds, by its code (as typed) or by the code in the link
   * its email carries. Null for anything but a card that can still pay — one
   * answer for every cause. Nothing else of the card is ever told.
   */
  cardBalance(by: { code: string } | { token: string }): Promise<{ balance: string; expiresOn: string | null } | null>;
  /** Cancels the order the link opened, while the kitchen has not taken it. */
  cancelLinked(id: Id): Promise<Row>;

  /** Emails a sign-in link (and a code) to an address; the same answer whoever it is. */
  requestSignIn(email: string, lang?: string): Promise<{ sentTo: string }>;
  /** Signs in with the emailed link. */
  verifyLink(token: string): Promise<ClaimReply>;
  /** Signs in with the emailed code, typed on another device. */
  verifyCode(email: string, code: string): Promise<ClaimReply>;
  /** Whether this browser holds a sign-in session, and whose. */
  signedIn(): Promise<{ email: string; name: string | null; at: string } | null>;
  /** The signed-in diner's orders, newest first. */
  myOrders(): Promise<OrderWithLines[]>;
  /** Cancels one of the signed-in diner's orders, while the kitchen has not taken it. */
  cancelMine(id: Id): Promise<Row>;
  signOut(): Promise<void>;
  signOutEverywhere(): Promise<void>;
  /** Empties the diner's details; a sign-in older than ten minutes is asked to sign in again first. */
  forget(): Promise<void>;

  /**
   * The points program, as anyone may read it: its rules, levels and rewards. Null while there is none (Offers & gift
   * cards is not in use, keeps no points, or an install from before them). Never throws.
   */
  pointsProgram(): Promise<PointsProgram | null>;
  /** The signed-in diner's own points. */
  myPoints(program: PointsProgram, now: number): Promise<MyPoints>;
  /** The diner joins, swaps, undoes a swap or leaves; `clientKey` keeps a press from counting twice. */
  pointsAct(act: PointsAct, clientKey: string): Promise<void>;

  /** A large-order enquiry, sent. */
  enquire(values: Record<string, unknown>, clientKey: string): Promise<Row>;

  /**
   * The kitchen's published reviews and their totals, as the reviews module reads them (the home page's block, the
   * reviews page): none while Forms & surveys keeps none for the app. One per door.
   */
  reviewSource(): RvSource;
  /** A review e-mail's link (`/review#<token>`): what it reviews, or a refusal for a link that no longer works. */
  readReviewLink(token: string): Promise<RvOpen>;
  /** The review sent through that link, once: on the order page now, or waiting (null from an engine that says neither). */
  sendReviewLink(token: string, review: RvSent): Promise<RvTaken>;

  /**
   * The diner is shown one of the order page's screens, by the name the manifest's customer `routes` give it, for the
   * owner's Visitors tab (Adminium 0.3.98). Adminium decides whether it is counted; nothing waits for it, nothing
   * throws. Absent (the demo): nothing is sent.
   */
  seen?(screen: string): void;
  /**
   * The diner opened a dish: its one row is read, which is what Adminium counts as a look at it (the menu's list never
   * is). Its answer is not needed; nothing throws. Absent (the demo): nothing is read.
   */
  looked?(dishId: Id): void;
  /**
   * The client the visit banner asks and answers (`VisitBanner`, Adminium 0.3.98): what this browser said and is
   * asked here, in the server's words. The same one on every call. Absent (the demo): no banner is drawn.
   */
  visits?(): VisitChoiceClient;
}

/** Who is signed in to the kitchen, and what they may do. */
export interface KitchenPerson {
  name: string;
  roles: string[];
}

export interface KitchenPort {
  me(): Promise<KitchenPerson>;
  /** `zoneSet`: the kitchen's time zone was chosen in Adminium (else the server's stands in, and the screen says so). */
  config(): Promise<{ timezone: string | null; currency: string | null; zoneSet?: boolean }>;
  settings(): Promise<Row>;
  hours(): Promise<Row[]>;
  closures(): Promise<Row[]>;
  menu(): Promise<Menu & { all: true }>;

  /** The orders picked up between two days (`YYYY-MM-DD`, both included), with lines and options. */
  orders(from: string, to: string): Promise<OrderWithLines[]>;
  order(id: Id): Promise<OrderWithLines>;
  /** An order of any day by its number, as the ticket shows it; null where there is none. */
  orderNumbered(number: string): Promise<OrderWithLines | null>;

  /** A move of an order's state; `from` is the state the screen showed. */
  /** `brought`: an order that goes to the door; ready, it asks for a place on the next round. */
  move(id: Id, from: string, to: string, brought?: boolean): Promise<Row>;
  cancel(id: Id, from: string, code: string, dish: string | null, note: string | null): Promise<Row>;
  /** `rest`: with a gift card paying part (`mixed`), how the rest was paid. */
  handOff(id: Id, paid: PaidBy, rest?: "cash" | "card"): Promise<Row>;
  /** The same at the door: an order brought there is written down as delivered, from the state the screen showed. */
  delivered(id: Id, from: string, paid: PaidBy, rest?: "cash" | "card"): Promise<Row>;

  /** Whether the kitchen can bring orders: Deliveries is there, and the install keeps the areas. */
  deliveries(): Promise<boolean>;
  /** Every area, one out of use too, in its order; none on an install from before delivery. */
  areas(): Promise<Row[]>;
  /** A manager's: whether orders are brought, what the driver takes, and the tax on the fee. */
  saveDelivery(values: { delivery_on?: boolean; door_cash?: boolean; door_card?: boolean; tax_on_fee?: boolean }): Promise<Row>;
  /** A manager's: an area changed, or a new one (`null`). */
  saveArea(id: Id | null, values: Record<string, unknown>): Promise<Row>;
  /** An order's address put right, while the food is not there yet. */
  /** What is to pay at the door has changed since the driver was told: Deliveries is told again (`turn` is a number not used before). */
  tellDriver(orderId: Id, turn: number): Promise<Row>;
  putAddress(orderId: Id, values: Record<string, string | null>): Promise<Row>;
  /** Whether gift cards are taken here: Offers & gift cards is in use for the app. */
  giftCards(): Promise<boolean>;
  /** What a gift card would pay of an order, and what would be left: asked, nothing written. */
  cardCheck(orderId: Id, code: string): Promise<CardPayment>;
  /** The card pays: its own save, never part of the hand-over. `clientKey` makes a retry the same payment. */
  cardUse(orderId: Id, code: string, clientKey: string): Promise<CardPayment>;

  /**
   * The points program's rules carried over from Offers & gift cards into the row the order page reads, when they
   * differ. An install from before points has no such row: nothing is written.
   */
  carryPoints(): Promise<void>;
  /** The points of the guest with this address; null for nobody's, and where points are not kept. */
  guestPoints(email: string): Promise<GuestPoints | null>;

  /** Each slot of a day and what it holds. */
  slotCounts(date: string): Promise<SlotCount[]>;
  /** How many of each dish the orders of a day hold. */
  dishCounts(date: string): Promise<Record<string, number>>;
  /** What Inventory says of each dish today; nothing where it is not in use, or a dish is linked to no stock. */
  stockWords(dishIds: readonly Id[]): Promise<KitchenStock[]>;
  /** The version of an Inventory that is on for this app and too old for it: no order holds stock then. Null when there is none such. */
  oldInventory(): string | null;
  pause(at: string): Promise<Row>;
  reopen(pauseId: Id): Promise<Row>;

  setDish(id: Id, values: { available?: boolean; stock_today?: number | null; stock_on?: string | null; online?: boolean }): Promise<Row>;
  setOption(id: Id, available: boolean): Promise<Row>;

  /** An order taken by phone, with its lines and options: its figures first (nothing written), then the order. */
  phoneQuote(body: OrderBody): Promise<QuoteReply>;
  /** `clientKey` makes a retry land on the same order; `body.expect` holds the total the screen showed. */
  phoneOrder(body: OrderBody, clientKey: string): Promise<OrderReply>;

  /** Ends this screen's staff session; `signIn` goes to Adminium's sign-in and back. */
  signOut(): Promise<void>;
  signIn(): Promise<void>;

  /** A manager's: the hours, the closures, taking online orders. */
  setHours(id: Id, values: { open?: boolean; opens?: string; closes?: string }): Promise<Row>;
  addClosure(values: { from_date: string; to_date: string; reason: string | null }): Promise<Row>;
  setClosure(id: Id, active: boolean): Promise<Row>;
  setOnline(on: boolean): Promise<Row>;

  /** Whether a hand-over sends a receipt: Invoices & receipts installed with its receipts on. */
  receipts(): Promise<boolean>;

  /** Whether a text can go at all (a provider and a sender set, texts not switched off). A door that cannot say: no. */
  textsReady(): Promise<boolean>;
  /**
   * What this install's legal texts still need, as Adminium tells whoever may write them (0.3.86+, Studio › Legal
   * texts): the needed texts with none published, and whether a business is named. Null where Adminium tells this
   * person nothing, says this install reads no texts of it (one still on 0.3.4), or does not answer: the kitchen
   * screen then warns of nothing it cannot see. Absent from a door that cannot ask.
   */
  legalNeeds?(): Promise<LegalNeedsFacts | null>;
  /** Whether the kitchen takes payments, and whether this person may refund. A door that cannot say: off. */
  payments(): Promise<KitchenPayments>;
  /**
   * Money paid online given back: a refund row of the kitchen's own, which
   * Adminium sends back through the service the payment came by. `clientKey`
   * makes a retry the same refund.
   */
  refund(payment: { id: Id; orderId: Id }, amount: string, reason: string, clientKey: string): Promise<Row>;
  /** A manager's: money the counter took handed back, in cash or to the customer's card on the counter's own terminal. Written down, sent nowhere. */
  giveBack(orderId: Id, how: CounterWay, amount: string, reason: string, clientKey: string): Promise<Row>;
  /** A manager's: whether a paid order cancelled in time is refunded by itself. */
  setAutoRefund(on: boolean): Promise<Row>;
  /**
   * A manager's, the law in force: the kitchen's country, whether its prices include VAT, and the plan of a
   * price conversion while it runs. Only ever sent to an install whose settings already carry these columns.
   */
  saveLaw(values: { home_country?: string; tax_mode?: "included" | "added"; vat_convert?: string | null }): Promise<Row>;
  /**
   * A manager's, the Skin pane's "Make it live": the order page's skin, the line under the kitchen's name and the
   * owner's theme over the skin, only the columns the install's settings row has.
   */
  saveLook(values: Record<string, string | boolean | null>): Promise<Row>;
  /** The order page beside the kitchen's screens, where the Skin pane's Preview opens; null where it can't be told. */
  customerAddress(): string | null;
  /**
   * The install's own skin package the order page wears, by its name, and whether the server's admin chose it for
   * every install (Studio's every-install switch: the served skin entry's `set: "server"`); null for none.
   */
  skinPackage(): Promise<SkinPackage | null>;
  /** Whether this person may open Studio's Skins (the bootstrap's `manifests.manage`); false where it can't be read. */
  mayOpenStudioSkins(): Promise<boolean>;
  /** A manager's: one price on the menu, as a price conversion writes it ("13.53"). */
  setPrice(table: "menu_items" | "modifiers", id: Id, column: "price" | "price_delta", value: string): Promise<Row>;

  /** Whether the menu is another app's too (the till's): switching a dish off hides it there as well. */
  menuShared(): Promise<boolean>;

  /** The public holidays Holiday calendars offers, when it is installed. */
  holidays(): Promise<{ date: string; name: string }[] | null>;

  /**
   * A manager's: Forms & surveys' reviews of the kitchen, newest first. Null while Forms keeps none for the app, or
   * this person reads none (the Reviews tab then says how to turn reviews on).
   */
  reviews(): Promise<Row[] | null>;
  /** A manager's: one review published, hidden with its reason, or answered (`reply`). */
  setReview(id: Id, values: ReviewChange): Promise<Row>;
  /** A manager's: asking for reviews, showing them on the order page, how new ones go out, the e-mail and review page. */
  saveReviews(values: ReviewSettings): Promise<Row>;
  /** Why each of these reviews waits, as Adminium's filter found it (codes only): none known for one it has no note of. */
  reviewHolds(ids: readonly string[]): Promise<Map<string, RvHold>>;
  /** Whether this person may delete a review for good (Adminium's `reviews.delete`: the Super Admin and the Admin). */
  mayDeleteReviews(): Promise<boolean>;
  /** One review deleted for good, with a reason from the fixed list. No undo. */
  deleteReview(id: Id, reason: RvReason): Promise<void>;

  /** Every change the live stream announces; returns the unsubscribe. */
  subscribe(listener: (frame: LiveFrame) => void, onState?: (state: "live" | "reconnecting") => void): () => void;
}
