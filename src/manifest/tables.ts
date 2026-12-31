/**
 * The kitchen's tables, as the manifest asks Adminium to make them.
 *
 * Everything the diner's pages, the kitchen and the dashboard read or write is
 * here, and so is every rule the server keeps on their behalf — a rule the
 * browser keeps is a rule another browser can skip:
 *
 *   - an order's number runs without gaps from the first number in Settings;
 *     its lines copy each dish's name and price, its options their names and
 *     extra charges, and the subtotal, tax and total are worked out by the
 *     server, never sent by a page;
 *   - a pickup slot holds at most so many orders, inside the opening hours,
 *     outside closures and paused slots, far enough ahead and not too far; a
 *     dish with portions set for a day sells no more than that on that day;
 *   - the order moves new → confirmed → preparing → ready → picked up, one
 *     step at a time, each step stamped with when and by whom; a cancel always
 *     carries its reason; at closing, a ready order not collected is marked so,
 *     and half an hour later one never finished is cancelled; a step taken by
 *     mistake is taken back within a minute, emptying its stamps;
 *   - an order the diner pays for online as they place it waits for that
 *     payment (`paying`): its slot and its portions are held for a few
 *     minutes, the kitchen does not see it yet, and the payment makes it new.
 *     Left unpaid past the kitchen's hold it is cancelled, as not paid in time
 *     — never while a payment for it is still on its way;
 *   - one table of payments holds both what gift cards paid and what was paid
 *     online, so "paid" is one figure with one cap; and one table of refunds
 *     holds what went back to a card and what went back online;
 *   - an order to deliver costs its area's fee and takes its area's way, both
 *     read from the area by the server and kept; it goes ready → on its way →
 *     delivered, and its address may be put right until the food is there;
 *   - a finished order is locked, with its lines.
 *
 * The four menu tables are Point of Sale's `menu@1`, column for column (the
 * vendored copy of its released tables), so the two apps can share one menu.
 * Ordering adds its own columns to two of them: portions for a day, the dish
 * tile's colour, allergens, and whether a dish is sold online at all.
 */
import POS_MENU from "./vendored/pos-menu-0.2.2.json" with { type: "json" };
import { euOnFormula } from "../legal/texts.ts";
import { ADDRESS, DELIVERY_STATES, HEARD, NEXT_ROUND, VAN_ON_LINES, VAN_ON_ORDERS, VAN_RECEIPT } from "./delivery.ts";
import { l, type Labels } from "./labels.ts";

type Tone = "pos" | "warn" | "danger" | "info" | "neutral" | "accent";

export interface Column {
  ref: string;
  type: "int" | "text" | "decimal" | "money" | "bool" | "enum" | "date" | "timestamptz" | "fk";
  role?: "pk" | "created_at";
  semantic?: "name" | "email" | "image" | "money";
  nullable?: true;
  enum?: string[];
  references?: string;
  default?: string | number | boolean;
  maxLength?: number;
  /** Kept off the dashboard's forms and lists. */
  hidden?: true;
  unique?: true;
  index?: true;
  scale?: number | "currency";
  rules?: Record<string, unknown>;
  label?: Labels | Record<string, string>;
}

export interface Table {
  ref: string;
  label: Labels | Record<string, string>;
  labelPlural: Labels | Record<string, string>;
  keyField?: string;
  shape?: string;
  unique?: string[][];
  capacity?: Record<string, unknown>;
  states?: Record<string, unknown>;
  /** The price question an add-on answers inside every save of this table. */
  adjust?: Record<string, unknown>;
  /** What a review of a row is about, and who may write it: kept by an add-on. */
  review?: Record<string, unknown>;
  /** What this table hands an add-on's ledger, and when. */
  postings?: Record<string, unknown>[];
  /** The law makes the kitchen keep these rows (an order is a sale, its money a record): an erasure leaves them as they are. */
  keep?: { law: "tax" | "health" | "contract" | "safety" };
  columns: Column[];
}

/** The record of a sale and its money, kept for the tax years whoever asks to be forgotten. */
const KEPT_FOR_TAX = { law: "tax" } as const;

// ── column makers ───────────────────────────────────────────────────────────

const id: Column = { ref: "id", type: "int", role: "pk" };
const opt = { nullable: true } as const;

function text(ref: string, maxLength: number, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "text", maxLength, label: l(label), ...more };
}
function int(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "int", label: l(label), ...more };
}
function bool(ref: string, label: string, value: boolean): Column {
  return { ref, type: "bool", default: value, label: l(label) };
}
function fk(ref: string, references: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "fk", references, label: l(label), ...more };
}
function date(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "date", label: l(label), ...more };
}
function at(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "timestamptz", label: l(label), ...more };
}
/** Money Adminium works out: the connection's currency decides the places. */
function money(ref: string, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label), rules };
}
/** An enum, each value labelled, with tones where a list shows it as a chip. */
function choice(
  ref: string,
  label: string,
  values: Record<string, string>,
  more: Partial<Column> & { tones?: Record<string, Tone> } = {},
): Column {
  const { tones, rules, ...rest } = more;
  return {
    ref,
    type: "enum",
    enum: Object.keys(values),
    label: l(label),
    ...rest,
    rules: {
      ...rules,
      enumLabels: {
        labels: Object.fromEntries(Object.entries(values).map(([value, word]) => [value, l(word)])),
        ...(tones === undefined ? {} : { tones }),
      },
    },
  };
}

/** Money somebody else decides (an add-on's answer), or nobody has yet: empty until then. */
function amount(ref: string, label: string): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label) };
}
/** A whole number Adminium works out, for a rule or an email to test: 1 or 0, never a person's to write. */
function flag(ref: string, label: string, formula: unknown): Column {
  return { ref, type: "int", nullable: true, label: l(label), rules: { formula } };
}
/** A row of an add-on's table, by its key. No database link: the add-on may be away, and its table with it. */
function link(ref: string, addOn: string, table: string, label: string, rules: Record<string, unknown> = {}): Column {
  return { ref, type: "int", nullable: true, label: l(label), rules: { addOnLink: { addOn, table }, ...rules } };
}
/**
 * A figure worked out again at every move of the order, not only when what it
 * reads changes: Adminium works a formula out when one of its columns is
 * written, so naming the status makes each step of the order's life one of
 * them. An order placed before these columns existed has none of them until
 * it next moves — and an email that tests one (ready, paid in full?) is sent
 * at exactly such a move.
 */
const atEachMove = (formula: unknown) => ({ if: [{ isNull: "status" }, formula, formula] });
/**
 * What was paid of an order before the counter and is still held — by gift
 * cards and online together, nothing when nothing was — and whether that is
 * all of it, or part. What was paid online is apart (`online_paid`), so what
 * gift cards paid is the rest. An order from before online payments has no
 * `online_paid`: everything it holds was a card's.
 */
const PAID = { coalesce: ["paid", 0] };
const ONLINE = { coalesce: ["online_paid", 0] };
/** What went back of an order's payments since it was picked up: by the kitchen's own refunds, and at the payment service. */
const AFTER = { coalesce: ["refunded_after", 0] };
const ELSEWHERE = { coalesce: ["elsewhere", 0] };
const CARDS = { sub: [PAID, ONLINE] };
/**
 * What was ever paid of an order before the counter, and online of it. Money given back before the pickup lowers what the
 * order costs, it is never asked for again: so what is left to pay, and whether an order is paid, go by these and not by
 * what is still held.
 */
const EVER = { coalesce: ["paid_in", 0] };
const EVER_ONLINE = { coalesce: ["online_taken", 0] };
/** Of what went back at the payment service, the part since the hand-over; the rest went before it. */
const ELSEWHERE_AFTER = { coalesce: ["elsewhere_after", 0] };
/** What was given back of its payments before it was handed over: by the kitchen, or on the service's own page. */
const BEFORE_PICKUP = { sub: [EVER, { add: [PAID, ELSEWHERE_AFTER, AFTER] }] };
const PICKED_UP = { eq: ["status", "picked_up"] };
/** Picked up before 0.3.15, when the counter asked for such money again: nothing of it is worked out anew. */
const PICKED_UP_THEN = { and: [PICKED_UP, { isNull: "asked_then" }] };
const PAID_IN_FULL = { and: [{ gt: [EVER, 0] }, { gte: [EVER, { coalesce: ["total", 0] }] }] };
const PAID_IN_PART = { and: [{ gt: [EVER, 0] }, { lt: [EVER, { coalesce: ["total", 0] }] }] };
/** Paid in full before the counter, gift cards alone; and paid in full with something of it online. */
const CARDS_IN_FULL = { and: [PAID_IN_FULL, { lte: [EVER_ONLINE, 0] }] };
const ONLINE_IN_FULL = { and: [PAID_IN_FULL, { gt: [EVER_ONLINE, 0] }] };
const stamp = (set: unknown, on: unknown) => ({ stamp: { set, on } });
const onCreate = "create";
const onStatus = (...values: string[]) => ({ column: "status", values });
const setting = (column: string) => ({ table: "settings", column });
/**
 * In hours, a hair over. MySQL keeps whole seconds and rounds half a second up, so a hand-over can be stored that much
 * later than it was: a refund made right after it must not read as made before it.
 */
const HALF_A_SECOND = 0.00014;
/** Nothing: `div` by zero is empty. */
const EMPTY = { div: [0, 0] };
/** The order was handed over: at the counter, or at the door. */
const HANDED = { or: [{ eq: ["status", "picked_up"] }, { eq: ["status", "delivered"] }] };
/** What goes with the kitchen's own driver. */
const DELIVERY = { eq: ["way", "delivery"] };
/** What the way costs, on an order that has any. */
const FEE = { coalesce: ["delivery_fee", 0] };

/**
 * Whether an order is asked for a review (`orders.review_ask`): 1 only once it is picked up, made after the
 * update (`review_ask_from`), about the kitchen (`venue_id`), a diner's own (`customer_id`: a phone order has none, and
 * no review can be taken without one), not refused at checkout, and made online, or by staff who told the diner. Every
 * condition nested, since a formula has no "not"; the pickup inside it, since the review word's `when` reads one path
 * (an undone pickup reads 0, which drops a waiting request).
 */
const REVIEW_ASK = {
  if: [
    { isNull: "review_ask_from" },
    0,
    {
      if: [
        { isNull: "customer_id" },
        0,
        {
          if: [
            { isNull: "venue_id" },
            0,
            {
              if: [
                { eq: ["no_review_request", true] },
                0,
                { if: [{ and: [HANDED, { or: [{ eq: ["channel", "online"] }, { eq: ["told_reviews", true] }] }] }, 1, 0] },
              ],
            },
          ],
        },
      ],
    },
  ],
};

// ── points, kept by Offers & gift cards ─────────────────────────────────────
//
// An order hands its points over once it is picked up, and only when it was made while the kitchen's points were on
// (`points_on`, copied from the program's row as it is made). Until that row says so nothing is handed over at all: an
// Offers from before it kept points refuses every row that names them, and a pickup must never wait for an add-on.

/** 1 once the order is picked up and was made while an Offers that keeps points was there; empty otherwise. */
const POINTS_DUE = { if: [{ and: [HANDED, { eq: ["points_on", 1] }, { isNull: "points_rated" }] }, 1, EMPTY] };
/** The same for an order made since Offers takes the rate it was placed at: one of the two is set, never both. */
const POINTS_DUE_RATED = { if: [{ and: [HANDED, { eq: ["points_on", 1] }, { eq: ["points_rated", 1] }] }, 1, EMPTY] };

// ── prices with VAT inside (product research, not legal advice) ─
//
// "Prices include VAT" means the price the kitchen types is the one a diner pays. An order keeps how its prices were
// read when it was made (`vat_in_prices`): 1, the VAT is inside its total; 0, the tax is added on top, as every order
// before 0.3.4 was (the update writes 0 into the orders that were there, so not one figure moves).

/** The order's prices include VAT. An empty mark reads as tax on top, as every order before 0.3.4. */
const VAT_INSIDE = { eq: ["vat_in_prices", 1] };
/** The order's own tax rate, or none. */
const RATE = { coalesce: ["tax_rate", 0] };
/** What the tax is worked out on: the amount after reductions (an order from before reductions has only its subtotal). */
const TAXED = { coalesce: ["net", "subtotal"] };
/** Whether the way is taxed as the food is: always where the prices include VAT, elsewhere as the kitchen said when it was ordered. */
const FEE_TAXED = { or: [VAT_INSIDE, { eq: ["fee_taxed", 1] }] };
/** The way with its tax as it was ordered, and what of it is left to pay for once money was given back before the hand-over. */
const FEE_AS_SAID = { if: [VAT_INSIDE, FEE, { add: [FEE, { coalesce: ["fee_said_tax", 0] }] }] };
/** A part's tax in proportion to what the part comes to in the end. */
const FEE_SAID = { coalesce: ["fee_said", 0] };
const FEE_CHARGED = { coalesce: ["fee_charged", 0] };
const inTheEnd = (tax: string, was: unknown, is: unknown) => ({ if: [{ and: [{ gt: [{ coalesce: ["given_before", 0] }, 0] }, { gt: [was, 0] }] }, { round: { div: [{ mul: [{ coalesce: [tax, 0] }, is] }, was] } }, { coalesce: [tax, 0] }] });
/** What the order's tax is worked out on: the food, and the way where it is taxed. */
const TAX_BASE = { add: [TAXED, { if: [FEE_TAXED, FEE, 0] }] };
/** The tax inside `amount`, or on top of it, at the order's rate. */
const taxOf = (amount: unknown) => ({ round: { if: [VAT_INSIDE, { div: [{ mul: [amount, RATE] }, { add: [100, RATE] }] }, { div: [{ mul: [amount, RATE] }, 100] }] } });

// ── delivery with the kitchen's own vans ────────────────────────────────────

/** A copy taken once, when the link is set, and kept as it was: what an order was told its delivery costs. */
const frozen = (via: string, from: string) => ({ copy: { via, from, mode: "always" } });
/** From the time the food is ready to the time at the door it is as many minutes as the area says. (Both whole minutes; a time finer than that is off by less than one.) */
const ON_THE_WAY = { mul: [{ hoursBetween: ["pickup_at", "deliver_at"] }, 60] };
const WAY_AGREES = { and: [{ gt: [ON_THE_WAY, { sub: ["way_minutes", 1] }] }, { lt: [ON_THE_WAY, { add: ["way_minutes", 1] }] }] };
/** The states in which the food is not there yet: its address may still be put right. */
const OPEN_STATES = ["paying", "placed", "confirmed", "preparing", "ready", "on_way"];
/** A part of an order's address: a person's, and changed only while `address_open` says so, by any writer. */
const addressRules = { personal: true, changes: [{ while: { column: "address_open", in: [1] } }] };
const PICKUP_ONLY = { column: "way", eq: "pickup" };
const DELIVERY_ONLY = { column: "way", eq: "delivery" };
/** How it was paid is said, and agrees with what was paid before. */
const PAID_SAID = [{ column: "paid_method", isNull: false }, { column: "method_ok", eq: 1 }];
/** What is written of a delivery's payment when the driver says it is handed over (`orders.door_as`). */
const byDoor = (cash: number, card: number) => ({ if: [{ eq: ["door_way", 1] }, cash, { if: [{ eq: ["door_way", 2] }, card, EMPTY] }] });
const DOOR_AS = {
  if: [DELIVERY, { if: [ONLINE_IN_FULL, 1, { if: [CARDS_IN_FULL, 2, { if: [PAID_IN_PART, byDoor(3, 4), { if: [{ lte: [{ coalesce: ["total", 0] }, 0] }, 5, byDoor(5, 6)] }] }] }] }, EMPTY],
};

// ── the words the tables share ──────────────────────────────────────────────

/** The eight languages an order or an enquiry may be written in, by their own names. */
export const LANGUAGES: Record<string, string> = {
  "en-US": "English",
  "de-DE": "Deutsch",
  "fr-FR": "Français",
  "da-DK": "Dansk",
  "cs-CZ": "Čeština",
  "ar-EG": "العربية",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

/**
 * A language column: a text the emails read their language from, held to one
 * of the eight, each named in itself (no translation).
 */
function language(ref: string): Column {
  return {
    ref,
    type: "text",
    maxLength: 16,
    nullable: true,
    label: l("Language"),
    rules: { options: { values: Object.entries(LANGUAGES).map(([value, label]) => ({ value, label })) } },
  };
}

export const STATUSES = ["paying", "placed", "confirmed", "preparing", "ready", "on_way", "picked_up", "delivered", "cancelled", "not_collected"] as const;
/** An order that was handed over, at the counter or at the door: its sale is made. */
export const HANDED_OVER = ["picked_up", "delivered"];

/** The orders the kitchen's figures count: every one still wanted, or handed over. */
export const COUNTED = ["placed", "confirmed", "preparing", "ready", "on_way", ...HANDED_OVER];

/** What a pickup slot and a dish's portions hold: those, and an order its diner is paying for online. */
export const HELD = ["paying", ...COUNTED];

/**
 * Why an order was cancelled. The kitchen picks one of the first four and
 * `closed` is written at closing; `self` is written by the diner's own cancel
 * online and is never offered to the kitchen; `unpaid` is written when an
 * order paid for online was not paid in time.
 */
export const CANCEL_CODES = ["ran_out", "too_busy", "customer_asked", "closed", "other", "self", "unpaid"] as const;
export const KITCHEN_CANCEL_CODES = ["ran_out", "too_busy", "customer_asked", "other"];

/** The kitchen's hours: one row per weekday, the order the slot rule reads them in. */
const WEEKDAYS: Record<string, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

// ── the menu: Point of Sale's `menu@1`, and ordering's own columns on it ─────

type PosTable = { ref: string; shape: string; columns: Column[]; label: Record<string, string>; labelPlural: Record<string, string>; keyField: string };
const posTable = (ref: string): Table => {
  const found = (POS_MENU.tables as unknown as PosTable[]).find((t) => t.ref === ref);
  if (found === undefined) throw new Error(`the vendored menu@1 has no "${ref}"`);
  return structuredClone(found);
};

/** Ordering's own columns on the shared dishes: none may refuse a row the till writes. */
const DISH_EXTRAS: Column[] = [
  // Portions for one day: empty is no limit; any other day than `stock_on` has none.
  int("stock_today", "Portions", { ...opt, rules: { validation: { min: 0 } } }),
  date("stock_on", "Portions for", opt),
  text("hue", 32, "Tile colour", opt),
  text("allergens", 160, "Allergens", opt),
  // Sold online. On a menu shared with the till, a dish may stay on the till only.
  bool("online", "Sold online", true),
  // The kitchen marks a dish popular: a look's "Popular" sticker draws only on one (the kitchen's own look draws none).
  bool("popular", "Popular", false),
];

/** The outbox's kinds, as the Emails page names them. */
const EMAIL_KINDS: Record<string, string> = {
  "order-confirmation": "Order confirmation",
  "order-confirmation-phone": "Order confirmation (phone)",
  "order-ready": "Order ready",
  "order-cancelled-ran-out": "Cancelled: something ran out",
  "order-cancelled-too-busy": "Cancelled: the kitchen was too busy",
  "order-cancelled-customer-asked": "Cancelled: as the customer asked",
  "order-cancelled-closed": "Cancelled: not ready by closing",
  "order-cancelled-other": "Cancelled: another reason",
  "order-cancelled-by-you": "Cancelled by the customer",
  "order-confirmation-prepaid": "Order confirmation (paid by gift card)",
  "order-ready-prepaid": "Order ready (paid by gift card)",
  "card-money-returned": "Gift card money returned",
  "card-money-kept": "Gift card money kept",
  "order-receipt": "Receipt",
  "enquiry-received": "Large order enquiry received",
  "order-confirmation-paid": "Order confirmation (paid online)",
  "order-ready-paid": "Order ready (paid online)",
  "order-cancelled-paid": "Cancelled after paying online",
  "order-cancelled-paid-by-you": "Cancelled by the customer after paying online",
  "order-refunded": "Money paid online refunded",
  "order-ready-text": "Order ready (text)",
  "review-request": "Review request",
  "review-reminder": "Review reminder",
  "delivery-confirmation": "Order confirmation (delivery)",
  "delivery-confirmation-phone": "Order confirmation (delivery, by phone)",
  "delivery-cancelled": "Cancelled (delivery)",
  "delivery-not-delivered": "Not delivered",
  "delivery-receipt": "Receipt (delivery)",
};

const menuItems = posTable("menu_items");
menuItems.columns.push(...DISH_EXTRAS);
const modifiers = posTable("modifiers");
modifiers.columns.push(text("allergens", 160, "Allergens", opt));

export const MENU_TABLES = ["menu_categories", "menu_items", "modifier_groups", "modifiers"];

// ── the tables ──────────────────────────────────────────────────────────────

/** Every face an owner may choose over a skin (`src/diner/skins/looks.ts`), by its id: a skin offers some of them. */
const FACE_CHOICES: Record<string, string> = {
  manrope: "Manrope",
  system: "The device's own",
  serif: "Serif",
  rounded: "Rounded",
  nunito: "Nunito",
  pacifico: "Pacifico",
  bricolage: "Bricolage Grotesque",
  "dm-sans": "DM Sans",
  oswald: "Oswald",
  "work-sans": "Work Sans",
};

/**
 * The owner's theme over the chosen skin (the kitchen's Skin pane; `src/app/theme.ts` reads them), each empty until
 * set, so the skin decides and nothing a diner sees changes on an update. The colours are `#rrggbb`, a light value and
 * an optional dark one, each held to AA by the order page against the worn skin's own text before it is drawn; the
 * faces one of the worn skin's list; the corners a shape; the home page's sections in the owner's order (`-` =
 * hidden); the announcement one line of the owner's words and a link (a page of the kitchen's by its route id, or an
 * `https:` or `mailto:` address); the footer's own contact lines (in place of the © line) and links elsewhere. Not on
 * the Kitchen settings page: the Skin pane edits them, and checks them.
 */
export const THEME_SETTINGS: Column[] = [
  text("accent_2", 7, "Second accent", opt),
  text("accent_2_dark", 7, "Second accent, dark theme", opt),
  text("page_bg", 7, "Page background", opt),
  text("page_bg_dark", 7, "Page background, dark theme", opt),
  text("surface_bg", 7, "Surface colour", opt),
  text("surface_bg_dark", 7, "Surface colour, dark theme", opt),
  choice("heading_face", "Heading face", FACE_CHOICES, opt),
  choice("text_face", "Text face", FACE_CHOICES, opt),
  choice("shape", "Corners", { square: "Square", soft: "Slightly rounded", round: "Round" }, opt),
  text("home_sections", 120, "Home page sections", opt),
  { ref: "announcement_on", type: "bool", nullable: true, label: l("Announcement shown") },
  text("announcement_text", 160, "Announcement", { ...opt, rules: { personal: false } }),
  text("announcement_link", 300, "Announcement link", { ...opt, rules: { personal: false } }),
  text("announcement_link_label", 40, "Announcement link label", { ...opt, rules: { personal: false } }),
  text("footer_contact", 400, "Footer contact lines", { ...opt, rules: { personal: false } }),
  text("footer_links", 1000, "Footer links", { ...opt, rules: { personal: false } }),
];

export const TABLES: Table[] = [
  {
    ref: "settings",
    label: l("Kitchen settings"),
    labelPlural: l("Kitchen settings"),
    keyField: "venue_name",
    columns: [
      id,
      text("venue_name", 80, "Kitchen name"),
      // The owner's own words for the order page; empty, the page says it generically.
      text("headline", 120, "Headline", opt),
      text("intro", 280, "Introduction", opt),
      text("about", 160, "About line", opt),
      // A business's own address and phone, shown on its order page: not a person's.
      text("address", 160, "Address", { rules: { personal: false } }),
      text("area", 80, "Area", opt),
      text("directions", 280, "Directions", opt),
      text("phone", 32, "Phone", { ...opt, rules: { personal: false, validation: { format: "phone" } } }),
      // The kitchen's own photos, shown on its order page: not a person's, whatever the name suggests.
      text("photo_hero", 400, "Front photo", { ...opt, semantic: "image", rules: { personal: false } }),
      text("photo_street", 400, "Street photo", { ...opt, semantic: "image", rules: { personal: false } }),
      text("photo_closed", 400, "Closed photo", { ...opt, semantic: "image", rules: { personal: false } }),
      text("photo_store", 400, "Counter photo", { ...opt, semantic: "image", rules: { personal: false } }),
      // The kitchen's own look on its order page (`src/app/brand.ts`): the line under its name and its accent in each
      // theme. Each empty keeps the page's own (no line, the red); an accent is held to AA whatever is typed, and a
      // value that is no colour is ignored. (Its logo waits for Adminium to serve a fifth picture on this row: a
      // public entry shows at most four, and the four photos take them.)
      text("tagline", 60, "Tagline", opt),
      text("accent", 7, "Accent colour", opt),
      text("accent_dark", 7, "Accent colour, dark theme", opt),
      // The built-in skin the order page wears (`src/diner/skins/`): the kitchen's own (empty), the family's Soft or
      // Poster, or Menu Board, Online Ordering's own. Read by the order page alone; a skin package an install attaches
      // in Adminium draws over it.
      choice("skin", "Skin", { kitchen: "Kitchen", soft: "Soft", poster: "Poster", board: "Menu Board" }, opt),
      ...THEME_SETTINGS,
      { ref: "tax_rate", type: "decimal", scale: 3, default: 0, label: l("Tax rate (%)"), rules: { validation: { min: 0, max: 100 } } },
      int("slot_minutes", "Minutes per pickup slot", { default: 15, rules: { validation: { min: 5, max: 120 } } }),
      int("slot_capacity", "Orders per slot", { default: 6, rules: { validation: { min: 1, max: 200 } } }),
      int("lead_minutes", "Minutes of notice", { default: 20, rules: { validation: { min: 0, max: 720 } } }),
      int("preorder_days", "Days ahead", { default: 1, rules: { validation: { min: 0, max: 14 } } }),
      int("prep_minutes", "Minutes to prepare", { default: 15, rules: { validation: { min: 0, max: 240 } } }),
      int("max_items", "Items per online order", { default: 12, rules: { validation: { min: 1, max: 200 } } }),
      bool("online_on", "Taking online orders", true),
      bool("ready_email_on", "Email when an order is ready", true),
      bool("receipt_email_on", "Email a receipt at pickup", true),
      // Whether checkout offers "Text me when my order is ready" while texts are set up in Adminium. One provider
      // account serves every app on the server, and each text costs the business: a kitchen may choose not to.
      bool("ready_text_on", "Offer a text when an order is ready", true),
      // Paying online, once the kitchen takes payments: how long an order waits for its payment, its
      // slot held, and whether a paid order the diner or the kitchen cancels is refunded by itself.
      int("pay_hold_minutes", "Minutes an order waits for its payment", { default: 10, rules: { validation: { min: 3, max: 30 } } }),
      bool("auto_refund", "Refund free cancellations automatically", true),
      int("first_order_number", "First order number", { default: 1001, rules: { validation: { min: 1 } } }),
      // ── the law in force (product research, not legal advice) ──
      // The kitchen's country as a two-letter code, and the owner's yes or no to "Sells to consumers in the EU"; left
      // unsaid, the country decides, and with no country yet the EU parts show (and the kitchen screen asks for it).
      // `eu_on` is what everything reads: 1 while the order page and the confirmations say there is no right of
      // withdrawal, show the legal guarantee and mark prices "incl. VAT"; empty while they do not. Worked out by
      // Adminium, never typed.
      text("home_country", 2, "The kitchen's country", { ...opt, rules: { personal: false, normalize: "code" } }),
      { ref: "sells_eu", type: "bool", nullable: true, label: l("Sells to consumers in the EU") },
      { ref: "eu_on", type: "int", nullable: true, label: l("EU consumer parts shown"), rules: { personal: false, formula: euOnFormula() } },
      // Whether the prices the kitchen types include VAT: the manager's answer on the kitchen screen ("included", or
      // "added" on top as before). Left unsaid, a kitchen set up before 0.3.4 keeps adding tax on top (its row has no
      // `set_up_at`: the update leaves its figures as they were, and the kitchen screen asks), and one set up since
      // includes VAT while its EU parts show (and is asked once too, so a change of country never flips it unseen).
      choice("tax_mode", "Prices and VAT", { included: "Prices include VAT", added: "Tax added on top" }, opt),
      at("set_up_at", "Set up", { ...opt, rules: stamp("now", onCreate) }),
      // While the kitchen screen converts the menu's prices to prices with VAT: each price, what it was and what it
      // becomes (JSON), so a conversion stopped half way is finished from here and never converts a price twice. Empty
      // once done.
      { ref: "vat_convert", type: "text", nullable: true, label: l("Price conversion in progress"), rules: { personal: false } },
      {
        ref: "vat_in_prices",
        type: "int",
        nullable: true,
        label: l("Prices include VAT"),
        rules: {
          personal: false,
          formula: { if: [{ eq: ["tax_mode", "included"] }, 1, { if: [{ eq: ["tax_mode", "added"] }, 0, { if: [{ isNull: "set_up_at" }, 0, { if: [{ isNull: "eu_on" }, 0, 1] }] }] }] },
        },
      },
      // ── review requests ──
      // The kitchen's own e-mail address, a business's and not a person's: where a diner writes to say no to review
      // e-mails, or to have a review taken down. The order page and the review e-mails name it.
      text("email", 254, "Kitchen e-mail", { ...opt, rules: { personal: false, validation: { format: "email" } } }),
      // The kitchen's own page on a review site, offered to everyone who sends a review, whatever the stars.
      text("review_link", 400, "Review us elsewhere (link)", { ...opt, rules: { personal: false, validation: { format: "url" } } }),
      // Off until the manager turns it on, on a new kitchen and an updated one alike: the settings row is the owner's own
      // (its formulas read the country the sample or the owner gives), so no starting row may make it.
      bool("reviews_on", "Ask diners for a review", false),
      // The order page shows the kitchen's published reviews.
      bool("reviews_public", "Show reviews on the order page", true),
      // When the switch was last turned on: a review sent before it was sent while the page showed none, and is never
      // offered for publishing. Empty: on since the install.
      at("reviews_public_since", "Reviews shown since", { ...opt, rules: { personal: false, ...stamp("now", { column: "reviews_public", values: [true] }) } }),
      // The review e-mails' mark: 1 while the order page shows reviews ("We publish good and bad reviews alike"), empty
      // while it does not (a block is sent only with a value, and a yes/no reads as one either way). It reads the asking
      // switch too: Adminium works a formula out when a column it reads is written, and turning asking on is the save
      // every kitchen that sends these e-mails has made (a settings row from the sample never wrote either).
      { ...flag("reviews_shown", "Reviews shown on the order page", null), rules: { personal: false, formula: { if: [{ and: [{ eq: ["reviews_on", true] }, { eq: ["reviews_public", true] }] }, 1, EMPTY] } } },
      // How a new review goes out, read by Adminium as it takes each one (the review word's `publish`): checked by a
      // manager first, published at once unless the filter finds something, or published at once with no filter. A
      // mode applies to reviews taken after it is set. "Check each first" on every install, new and updated: the
      // settings row is the owner's own, so no starting row may pick the faster one for them (the Reviews tab offers it).
      choice("reviews_publish", "How new reviews go out", { check: "Check each one first", hold: "Publish at once, hold flagged ones", open: "Publish at once, no filter" }, { default: "check", rules: { personal: false } }),
      // When a manager answered the Reviews tab's note offering "publish at once": it shows once.
      at("reviews_publish_asked", "Review publishing note answered", { ...opt, rules: { personal: false } }),
      // ── delivery ──
      // Off until the manager turns it on, on a new kitchen and an updated one alike; the order page offers it only while
      // Deliveries is there too.
      bool("delivery_on", "Deliver orders", false),
      // What the driver takes for an order that is not paid yet, and the figure an order keeps of it.
      bool("door_cash", "Cash at the door", true),
      bool("door_card", "Card at the door", false),
      { ...flag("door_way", "Paid at the door by", { add: [{ if: [{ eq: ["door_cash", true] }, 1, 0] }, { if: [{ eq: ["door_card", true] }, 2, 0] }] }), hidden: true },
      // Where tax is added on top: whether the delivery fee is taxed as the food is. (Where VAT is inside the prices it always is.)
      bool("tax_on_fee", "Tax on the delivery fee", true),
      { ...flag("fee_taxed", "Delivery fee is taxed", { if: [{ eq: ["tax_on_fee", false] }, 0, 1] }), hidden: true },
    ],
  },
  {
    // Whether the Offers & gift cards in use keeps points, in one row a manager's screens write as they open: an order
    // hands its points over only then. Beside it the program as Offers has it, for the order page of a kitchen whose
    // Offers shows it to no page yet; from any newer one the page reads it there. It is set in Offers, never here.
    ref: "points_rules",
    label: l("Points program"),
    labelPlural: l("Points program"),
    keyField: "name",
    columns: [
      id,
      // One row, whichever screen wrote it first.
      text("name", 16, "Name", { default: "points", unique: true, rules: { personal: false } }),
      // 1 while the Offers in use keeps points, empty otherwise: every order keeps it as it was when it was made.
      int("points_on", "Points are on", { ...opt, rules: { personal: false } }),
      // 1 once that Offers also takes the rate an order was placed at.
      int("points_rated", "The rate of an order is kept", { ...opt, rules: { personal: false } }),
      choice("points_by", "Points are counted by", { money: "Money spent", order: "Order" }, opt),
      { ref: "points_each", type: "decimal", scale: 2, nullable: true, label: l("Points for each"), rules: { personal: false } },
      { ref: "points_from", type: "decimal", scale: "currency", nullable: true, label: l("Points from an order of"), rules: { personal: false } },
      int("points_months", "Months points are kept", { ...opt, rules: { personal: false } }),
      int("points_warn_days", "Days a guest is told before points end", { ...opt, rules: { personal: false } }),
      { ref: "points_terms", type: "text", nullable: true, label: l("Terms of the points program"), rules: { personal: false } },
    ],
  },
  posTable("menu_categories"),
  menuItems,
  posTable("modifier_groups"),
  modifiers,
  {
    ref: "hours",
    label: l("Opening hours"),
    labelPlural: l("Opening hours"),
    keyField: "weekday",
    columns: [
      id,
      choice("weekday", "Day", WEEKDAYS, { unique: true }),
      bool("open", "Open", true),
      // Wall times on the kitchen's clock, "11:00" and "21:00".
      text("opens", 5, "Opens", { default: "11:00" }),
      text("closes", 5, "Closes", { default: "21:00" }),
    ],
  },
  {
    ref: "closures",
    label: l("Closure"),
    labelPlural: l("Closures"),
    keyField: "reason",
    columns: [
      id,
      date("from_date", "From"),
      date("to_date", "To"),
      text("reason", 120, "Reason", opt),
      // Switched off, a closure is kept but no longer closes the kitchen.
      bool("active", "In effect", true),
    ],
  },
  {
    ref: "slot_pauses",
    label: l("Paused slot"),
    labelPlural: l("Paused slots"),
    keyField: "slot_at",
    columns: [
      id,
      at("slot_at", "Slot", { rules: { venueLocal: true } }),
      bool("active", "Paused", true),
      text("paused_by", 80, "Paused by", { ...opt, rules: stamp("user-name", [onCreate, { column: "active", values: [true] }]) }),
      at("paused_at", "Paused at", { ...opt, rules: stamp("now", [onCreate, { column: "active", values: [true] }]) }),
    ],
  },
  {
    // Where the kitchen drives, what it asks for the way, and how long the way takes. The app's own: Deliveries keeps the
    // rounds, and knows nothing of a fee.
    ref: "delivery_areas",
    label: l("Delivery area"),
    labelPlural: l("Delivery areas"),
    keyField: "name",
    columns: [
      id,
      text("name", 80, "Name", { rules: { personal: false } }),
      // "37170, 3718*, 37190-37199", as Deliveries reads them. Empty: the diner picks the area by its name.
      text("postcodes", 500, "Postcodes", { ...opt, rules: { personal: false } }),
      { ref: "fee", type: "decimal", scale: "currency", default: 0, label: l("Delivery fee"), rules: { validation: { min: 0 } } },
      { ref: "free_from", type: "decimal", scale: "currency", nullable: true, label: l("Free delivery from"), rules: { validation: { min: 0 } } },
      { ref: "least", type: "decimal", scale: "currency", nullable: true, label: l("Least order"), rules: { validation: { min: 0 } } },
      int("minutes", "Minutes on the way", { default: 30, rules: { personal: false, validation: { min: 5, max: 240 } } }),
      int("position", "Position", { default: 0 }),
      bool("active", "In use", true),
    ],
  },
  {
    ref: "customers",
    label: l("Customer"),
    labelPlural: l("Customers"),
    keyField: "email",
    columns: [
      id,
      text("email", 254, "Email", { ...opt, unique: true, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("name", 80, "Name", opt),
      // The mobile their first order gave: where a text they asked for goes. A later order never changes it.
      text("phone", 32, "Phone", { ...opt, rules: { validation: { format: "phone" } } }),
      // The language of the order that made them: what the kitchen writes to them in, beyond an order of theirs.
      language("language"),
      // The newsletter's yes, kept in step with Adminium's consent log: set by the tick at checkout, never by the diner's own hand.
      bool("opt_in", "News from us", false),
      at("forgotten_at", "Details deleted", opt),
      at("created_at", "First order", { ...opt, rules: stamp("now", onCreate) }),
    ],
  },
  {
    // Where a signed-in diner had their food brought to before: theirs to read, to use again and to remove.
    ref: "customer_addresses",
    label: l("Saved address"),
    labelPlural: l("Saved addresses"),
    keyField: "address_line1",
    columns: [
      id,
      fk("customer_id", "customers", "Customer"),
      text("address_line1", 120, "Street and number", { ...opt, rules: { personal: true } }),
      text("address_line2", 120, "Address, second line", { ...opt, rules: { personal: true } }),
      text("postcode", 16, "Postcode", { ...opt, rules: { personal: true } }),
      text("town", 80, "Town", { ...opt, rules: { personal: true } }),
      text("door_note", 140, "Note for the driver", { ...opt, rules: { personal: true } }),
      // Off once the diner removed it: its address is emptied in the same save.
      bool("kept", "Kept", true),
      at("created_at", "Saved", { ...opt, rules: stamp("now", onCreate) }),
    ],
  },
  {
    ref: "orders",
    keep: KEPT_FOR_TAX,
    label: l("Order"),
    labelPlural: l("Orders"),
    keyField: "number",
    capacity: {
      kind: "slot",
      slot: "pickup_at",
      amount: 1,
      perSlot: setting("slot_capacity"),
      slotMinutes: setting("slot_minutes"),
      countWhere: { column: "status", values: HELD },
      hours: { table: "hours", weekday: "weekday", open: "open", opens: "opens", closes: "closes" },
      closures: { table: "closures", from: "from_date", to: "to_date", active: "active" },
      pauses: { table: "slot_pauses", slot: "slot_at", active: "active" },
      noticeMinutes: setting("lead_minutes"),
      windowDays: setting("preorder_days"),
    },
    // Offers & gift cards works out what a code or an offer takes off, inside the save.
    adjust: {
      by: { addOn: "offers" },
      needs: "codes",
      lines: [
        {
          table: "order_items",
          via: "order_id",
          price: "unit_total",
          quantity: "qty",
          discount: "discount",
          what: [
            { column: "menu_item_id", as: "item" },
            { column: "category_id", as: "category" },
          ],
        },
      ],
      order: {
        discount: "discount",
        // Who is buying: a signed-in diner only. An earlier order counts unless it was cancelled or never collected.
        customer: { link: "customer_id", address: "email", proved: "customer_proved", counts: { column: "status", in: HELD } },
      },
      codes: { table: "order_codes", via: "order_id", typed: "typed", code: "code_id", voucher: "voucher_id", removed: "removed_at" },
      uses: "uses",
      frozen: { to: [...HANDED_OVER, "cancelled", "not_collected"] },
      expect: "total",
    },
    // An order may be reviewed once, by its diner, once it is picked up: kept by Forms & surveys, about the kitchen
    //. The review's name is the diner's account's, cut to "Ava R.".
    review: {
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "venue_id", name: ["venue_id", "venue_name"] },
      when: { path: ["review_ask"], in: [1] },
      person: ["customer_id"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
      // How reviews go out, from the kitchen's settings: its mode, and whether the order page shows reviews (off: none is
      // read through the kitchen's keys, none is published, and one taken then never is).
      publish: { mode: { table: "settings", column: "reviews_publish" }, site: { table: "settings", column: "reviews_public" } },
    },
    postings: [
      // A code's use is taken when the order is placed and given back when it is cancelled.
      { id: "uses", into: { addOn: "offers", ledger: "value", action: "redeem" }, needs: "codes", post: { on: { create: true } }, reverse: { on: { to: ["cancelled"] } }, map: {} },
      // A picked-up order brings its member points, for what its dishes came to before tax; a hand-over taken back takes them back.
      {
        id: "points",
        into: { addOn: "offers", ledger: "points", action: "points-earn" },
        needs: "points",
        post: { on: { column: "points_due", set: true } },
        reverse: { on: { to: ["ready", "on_way"], from: HANDED_OVER } },
        map: { email: "email", base: "net", app: { value: "ordering" }, label: "number" },
      },
      // …and with the rate it was placed at, or the one the page showed while that changed: an order for Friday brings
      // what was said on Monday. An Offers from before it takes the rate refuses a posting that names one, and the
      // hand-over with it, so the row says which of the two is its own (`points_rated`).
      {
        id: "points-rated",
        into: { addOn: "offers", ledger: "points", action: "points-earn" },
        needs: "points",
        post: { on: { column: "points_due_rated", set: true } },
        reverse: { on: { to: ["ready", "on_way"], from: HANDED_OVER } },
        map: { email: "email", base: "net", app: { value: "ordering" }, label: "number", rated_at: "placed_at", rate: "points_each", rate_by: "points_by", rate_from: "points_from" },
      },
      // An order to deliver is a stop of Deliveries' from the moment the food is ready.
      ...VAN_ON_ORDERS,
    ],
    states: {
      column: "status",
      initial: "placed",
      // An order the diner pays for as they place it starts waiting for that payment.
      starts: ["paying"],
      // "#2113 is already ready — 11:34, Sam": a second screen's tap is refused, naming the first.
      strict: true,
      moves: {
        // The payment makes it new; so does the diner choosing to pay at pickup after all (never with a cancel's reason on it,
        // and never while a payment for it is on its way: that money would land on an order no longer waiting for it).
        // Not paid in time, Adminium cancels it.
        paying: [{ to: "placed", requires: { where: [{ column: "cancel_code", isNull: true }, { column: "may_cook", eq: 1 }], noPaymentInFlight: true } }, cancel()],
        // No roles on this cancel: the diner's own link makes it too, and holds none.
        placed: ["confirmed", cancel()],
        confirmed: ["preparing", cancel(), undo("placed", "confirmed_at")],
        preparing: ["ready", cancel(), undo("confirmed", "preparing_at")],
        ready: [
          // How it was paid must be said, and must agree with what a gift card already paid.
          { to: "picked_up", requires: { where: [PICKUP_ONLY, ...PAID_SAID] } },
          cancel(),
          // Made by the clock at closing; by hand only by a manager. Never an order to deliver: nobody was to collect it.
          { to: "not_collected", roles: ["manager"], requires: { where: [PICKUP_ONLY] } },
          { to: "on_way", requires: { where: [DELIVERY_ONLY] } },
          // …or at once, when the driver never said that they set off.
          { to: "delivered", requires: { where: [DELIVERY_ONLY, ...PAID_SAID] } },
          undo("preparing", "ready_at"),
        ],
        // With the driver. What could not be handed over is cancelled, or closed as not delivered: a person decides.
        on_way: [
          { to: "delivered", requires: { where: PAID_SAID } },
          cancel(),
          { to: "not_collected", roles: ["kitchen", "manager"] },
          undo("ready", "on_way_at"),
        ],
        // A hand-over made by mistake: a manager takes it back, whenever it is noticed.
        // Not once money was given back after it: what was taken at the counter would no longer be what it says.
        picked_up: [{ to: "ready", roles: ["manager"], undo: true, clears: ["paid_method", "rest_paid_by"], requires: { where: [{ column: "back_ok", eq: 1 }] } }],
        // The same for one that was delivered.
        delivered: [{ to: "on_way", roles: ["manager"], undo: true, clears: ["paid_method", "rest_paid_by"], requires: { where: [{ column: "back_ok", eq: 1 }] } }],
      },
      // The time at the door is the time the food is ready and its area's way: an order that says another is not made.
      create: { requires: { where: [{ column: "way_ok", eq: 1 }, { column: "may_start", eq: 1 }] } },
      // A finished order is never re-priced: its lines are locked with it. A
      // hand-over taken back empties how it was paid (`clears`), and nothing else opens it.
      lock: { when: [...HANDED_OVER, "cancelled", "not_collected"], except: ["link_stopped", ...ADDRESS, ...HEARD] },
      children: {
        order_items: { via: "order_id", lock: true },
        // A code is typed when the order is placed, and at no other time.
        order_codes: { via: "order_id", lock: true },
        // A gift card may pay until the order is handed over; and a payment made online lands while the order waits for it.
        payments: { via: "order_id", createIn: ["paying", "placed", "confirmed", "preparing", "ready", "on_way"] },
      },
      timed: [
        // Not paid in time: cancelled, its slot, its portions and any gift card's money let go. Never while a payment is landing.
        { from: "paying", to: "cancelled", at: { column: "placed_at", plus: { minutes: setting("pay_hold_minutes") } }, set: { cancel_code: "unpaid" }, waitsForPayment: true },
        { from: "ready", to: "not_collected", at: closing() },
        // Half an hour after closing, what was never finished is cancelled, and the diner told why.
        ...["placed", "confirmed", "preparing"].map((from) => ({ from, to: "cancelled", at: closing(30), set: { cancel_code: "closed" } })),
      ],
    },
    columns: [
      id,
      int("number_seq", "Number (running)", { ...opt, rules: { sequence: { gapless: true, startSetting: setting("first_order_number") } } }),
      text("number", 16, "Number", { ...opt, unique: true, rules: { format: { from: "number_seq" } } }),
      choice("status", "Status", {
        paying: "Paying online",
        placed: "New",
        confirmed: "Confirmed",
        preparing: "Preparing",
        ready: "Ready",
        on_way: "On its way",
        picked_up: "Picked up",
        delivered: "Delivered",
        cancelled: "Cancelled",
        not_collected: "Not collected",
      }, {
        default: "placed",
        tones: { paying: "neutral", placed: "info", confirmed: "accent", preparing: "warn", ready: "pos", on_way: "accent", picked_up: "neutral", delivered: "neutral", cancelled: "danger", not_collected: "danger" },
      }),
      // When the food is ready: for the counter, or for the driver. Every slot, hour and closure goes by it, whichever way it goes out.
      at("pickup_at", "Pickup", { rules: { venueLocal: true } }),
      // ── delivery ──
      // Every order from before is one that was picked up.
      choice("way", "Goes out by", { pickup: "Pickup", delivery: "Delivery" }, { default: "pickup", rules: { personal: false } }),
      // The area it goes to, and what that area said when it was ordered: the fee, from what the way is free, the least
      // order and how long it takes. The server's to read, never a page's to say.
      fk("area_id", "delivery_areas", "Delivery area", { ...opt, rules: { personal: false, requiredWhen: { column: "way", in: ["delivery"] } } }),
      text("area_name", 80, "Area", { ...opt, rules: { personal: false, ...frozen("area_id", "name") } }),
      money("area_fee", "Delivery fee of the area", frozen("area_id", "fee")),
      money("area_free_from", "Free delivery from", frozen("area_id", "free_from")),
      money("area_least", "Least order", frozen("area_id", "least")),
      { ref: "area_on", type: "bool", nullable: true, label: l("Area in use"), hidden: true, rules: { personal: false, ...frozen("area_id", "active") } },
      int("way_minutes", "Minutes on the way", { ...opt, rules: { personal: false, ...frozen("area_id", "minutes") } }),
      // At the door: when the food is ready, and the way after it.
      at("deliver_at", "At the door", { ...opt, rules: { personal: false, venueLocal: true, requiredWhen: { column: "way", in: ["delivery"] } } }),
      // Asked of a new order only: an area in use, and a time at the door that is its area's way after the food is ready.
      { ...flag("way_ok", "Its delivery is whole", { if: [DELIVERY, { if: [{ and: [{ eq: ["area_on", true] }, WAY_AGREES] }, 1, 0] }, 1] }), hidden: true },
      // Below what its area asks for at least: said on the kitchen's card.
      { ...flag("under_least", "Below the least order", { if: [{ and: [DELIVERY, { gt: [{ coalesce: ["area_least", 0] }, TAXED] }] }, 1, 0] }), hidden: true },
      text("address_line1", 120, "Street and number", { ...opt, rules: addressRules }),
      text("address_line2", 120, "Address, second line", { ...opt, rules: addressRules }),
      text("postcode", 16, "Postcode", { ...opt, rules: addressRules }),
      text("town", 80, "Town", { ...opt, rules: addressRules }),
      text("country", 2, "Country", { ...opt, rules: { personal: false, default: { from: setting("home_country") } } }),
      text("door_note", 140, "Note for the driver", { ...opt, rules: addressRules }),
      // 1 while the address may be put right: until the food is there.
      { ...flag("address_open", "Address may be corrected", { if: [{ or: OPEN_STATES.map((state) => ({ eq: ["status", state] })) }, 1, 0] }), hidden: true },
      // The day it was over, however it ended: its address is let go so many days later (`record-classes.ts`).
      date("over_on", "Over since", { ...opt, hidden: true, rules: { personal: false, ...stamp("today", onStatus("ready", ...HANDED_OVER, "cancelled", "not_collected")) } }),
      // The day it is brought: the day it was ready.
      // Asked by the board as the food is ready, taken back when it is not ready after all.
      { ...bool(NEXT_ROUND, "Goes on the next round by itself", false), hidden: true, rules: { personal: false } },
      date("deliver_on", "Delivery day", { ...opt, rules: { personal: false, ...stamp("today", onStatus("ready")) } }),
      // What Deliveries says of its stop, and the receipt of the posting that made it: Adminium's to write.
      int(VAN_RECEIPT, "Handed to Deliveries", { ...opt, rules: { personal: false } }),
      choice("delivery_state", "Delivery", DELIVERY_STATES, { ...opt, rules: { personal: false }, tones: { waiting: "neutral", planned: "info", on_way: "accent", in_doubt: "warn", delivered: "pos", failed: "danger", withdrawn: "neutral", cancelled: "neutral" } }),
      int("delivery_stage", "How far the delivery is", { ...opt, rules: { personal: false } }),
      at("delivery_ended_at", "Delivery ended", { ...opt, rules: { personal: false } }),
      // `door`, `neighbour`, `left`, `nobody_there`…, or the kitchen's own words for a reason of its own.
      text("delivery_note", 120, "How the delivery ended", { ...opt, rules: { personal: false } }),
      at("window_from", "Delivery from", { ...opt, rules: { personal: false } }),
      at("window_to", "Delivery until", { ...opt, rules: { personal: false } }),
      date("delivery_day", "Day of the round", { ...opt, rules: { personal: false } }),
      date("again_on", "Comes again on", { ...opt, rules: { personal: false } }),
      text("name", 80, "Name", { semantic: "name" }),
      text("phone", 32, "Phone", { ...opt, rules: { validation: { format: "phone" } } }),
      // A phone order may have none; the diner's own order always has one.
      // (Kept in one spelling, as the customers' is: points are kept by it.)
      text("email", 254, "Email", { ...opt, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      // Where it was made: through the order page (online), or by staff, the kitchen's phone order or the dashboard
      // (phone). Adminium's, stamped as it is made and never typed, so an order made on the dashboard never reads online
      //. Orders from before keep theirs.
      choice("channel", "Channel", { online: "Online", phone: "Phone" }, { default: "online", rules: { stamp: { set: { byOrigin: { public: "online", staff: "phone" } }, on: onCreate, strict: true } } }),
      text("note", 140, "Note for the kitchen", opt),
      int("item_count", "Items", { ...opt, rules: { rollup: { from: "order_items", via: "order_id", sum: "qty" } } }),
      money("subtotal", "Subtotal", { rollup: { from: "order_items", via: "order_id", sum: "line_total" } }),
      // The rate of the day the order was made, kept with it.
      { ref: "tax_rate", type: "decimal", scale: 3, nullable: true, label: l("Tax rate (%)"), rules: { default: { from: setting("tax_rate") } } },
      // How the order's prices were read when it was made, kept with it: 1, VAT inside; 0, tax added on top. Every order
      // from before 0.3.4 is 0 (the update writes the literal default into it), so its figures never move.
      { ref: "vat_in_prices", type: "int", nullable: true, default: 0, label: l("Prices include VAT"), rules: { personal: false, validation: { min: 0, max: 1 }, default: { from: setting("vat_in_prices") } } },
      // What codes and offers took off, decided by Offers & gift cards; empty when it is not in use.
      amount("discount", "Reductions"),
      money("net", "After reductions", { formula: { max: [0, { sub: ["subtotal", { coalesce: ["discount", 0] }] }] } }),
      // Tax follows the reduction. An order from before these columns has no `net`, and keeps its cents. With VAT inside,
      // the VAT the total holds (amount × rate ÷ (100 + rate)); otherwise the rate added on top, as every order before 0.3.4.
      // What the way costs: the area's fee, nothing from the sum the area says.
      money("delivery_fee", "Delivery fee", {
        formula: {
          if: [DELIVERY, { if: [{ and: [{ gt: [{ coalesce: ["area_free_from", 0] }, 0] }, { gte: [TAXED, { coalesce: ["area_free_from", 0] }] }] }, 0, { coalesce: ["area_fee", 0] }] }, 0],
        },
      }),
      // Whether tax on top counts the way too, as the kitchen said when it was ordered. (Where VAT is inside the prices it always does.)
      { ref: "fee_taxed", type: "int", nullable: true, default: 1, label: l("Tax on the delivery fee"), hidden: true, rules: { personal: false, validation: { min: 0, max: 1 }, default: { from: setting("fee_taxed") } } },
      money("tax", "Tax", { formula: taxOf(TAX_BASE) }),
      money("total", "Total", { formula: { if: [VAT_INSIDE, { add: [TAXED, FEE] }, { add: [TAXED, FEE, { coalesce: ["tax", 0] }] }] } }),
      // The way's own part of the tax; the food's part is the rest, so the two are the order's tax to the cent.
      // (As it was ordered; what each comes to in the end, below: `fee_tax`, `food_tax`.)
      { ...money("fee_said_tax", "Tax in the delivery fee as ordered", { formula: { if: [FEE_TAXED, taxOf(FEE), 0] } }), hidden: true },
      { ...money("food_said_tax", "Tax on the food as ordered", { formula: { sub: [{ coalesce: ["tax", 0] }, { coalesce: ["fee_said_tax", 0] }] } }), hidden: true },
      { ref: "fee_rate", type: "decimal", scale: 3, nullable: true, label: l("Tax rate of the delivery fee"), hidden: true, rules: { personal: false, formula: { if: [FEE_TAXED, RATE, 0] } } },
      // What a receipt prints above its tax: the amount before tax, whether the prices include VAT or not, so the tax
      // and the total under it add up.
      // (Worked out at every move too: an order from before 0.3.4 has it once it is handed over, when its receipt is drawn.)
      money("net_subtotal", "Before tax", { formula: atEachMove({ if: [VAT_INSIDE, { sub: ["subtotal", { coalesce: ["food_said_tax", { coalesce: ["tax", 0] }] }] }, "subtotal"] }) }),
      // The e-mails' mark: 1 while its prices include VAT, empty while tax is added on top. It reads `eq` only, so an
      // empty `vat_in_prices` reads as tax on top, as the tax does, and one money table always prints.
      // Not personal, said out loud: Adminium guesses any column named `vat_…` is a VAT ID, and hides it from e-mails.
      { ...flag("vat_inside", "Shown with VAT inside", null), rules: { personal: false, formula: atEachMove({ if: [VAT_INSIDE, 1, EMPTY] }) } },
      // What gift cards and online payments have paid and still hold, and what is left to collect at the counter.
      money("paid", "Paid", { rollup: { from: "payments", via: "order_id", sum: "kept", balance: { column: "due", of: "total" }, cap: true } }),
      amount("due", "Left to pay"),
      // …and what was ever paid of it, whatever went back since.
      { ...money("paid_in", "Ever paid", { rollup: { from: "payments", via: "order_id", sum: "amount" } }), hidden: true },
      // Of that, what was paid online: ever taken, still held, and given back. A payment made online names no gift card's code
      // (a gift card's always does), and that is how these tell one from the other: the payment's way to pay may be empty
      // on a row from before online payments, and a total must never lose a row to that.
      money("online_taken", "Paid online", { rollup: { from: "payments", via: "order_id", sum: "amount", unlessSet: "card_code" } }),
      money("online_paid", "Paid online, kept", { rollup: { from: "payments", via: "order_id", sum: "kept", unlessSet: "card_code" } }),
      money("online_refunded", "Refunded online", { rollup: { from: "payments", via: "order_id", sum: "returned", unlessSet: "card_code" } }),
      // And what gift cards paid and still hold: the rest of it.
      money("card_paid", "Paid by gift card", { formula: atEachMove({ max: [0, CARDS] }) }),
      // What to collect, whatever the order's age: its total less what was ever paid of it. Money given back before the pickup
      // (a dish ran out while it was cooked) is not asked for again. (Worked out from the total and what was paid, never from
      // `due`: a formula is not worked out again when a balance settles.)
      money("to_pay", "To pay at the counter", { formula: atEachMove({ max: [0, { sub: ["total", EVER] }] }) }),
      choice("paid_method", "Paid by", { cash: "Cash", card: "Card", gift_card: "Gift card", mixed: "Gift card and more", online: "Online" }, opt),
      // With a gift card paying part: how the rest was paid.
      choice("rest_paid_by", "The rest paid by", { cash: "Cash", card: "Card" }, opt),
      { ...money("refunded_after", "Refunded after pickup", { rollup: { from: "payment_refunds", via: "order_id", sum: "after_pickup" } }), hidden: true },
      { ...money("elsewhere", "Refunded at the service", { rollup: { from: "payments", via: "order_id", sum: "refunded_elsewhere" } }), hidden: true },
      // How much of it had gone back there as the order was handed over, and what since: only that much comes off afterwards.
      // (An order handed over before this was kept has all of it after, as its figures always said.)
      { ...money("elsewhere_then", "Refunded at the service before pickup", undone({ stamp: { set: { copy: "elsewhere" }, on: onStatus(...HANDED_OVER) } })), hidden: true },
      { ...money("elsewhere_after", "Refunded at the service after pickup", { formula: { if: [HANDED, { max: [0, { sub: [ELSEWHERE, { coalesce: ["elsewhere_then", 0] }] }] }, 0] } }), hidden: true },
      // What was taken at the counter as it was handed over, which is no payment row: what was still to pay then
      // (`asked_then`), whatever happens to its payments later. An order picked up before this was kept: its total less what
      // was held of its payments, for the counter then asked again for money given back before.
      { ...money("asked_then", "To pay at the hand-over", undone({ stamp: { set: { copy: "to_pay" }, on: onStatus(...HANDED_OVER) } })), hidden: true },
      money("rest_taken", "Taken at the counter", { formula: { if: [HANDED, { coalesce: ["asked_then", { max: [0, { sub: ["total", { add: [PAID, AFTER, ELSEWHERE] }] }] }] }, 0] } }),
      // What was given back of its payments before the pickup: the order costs that much less. (Not where more was paid than
      // it costs, a line taken off it: that much only goes back.)
      money("given_before", "Given back before pickup", {
        formula: { if: [{ or: [PICKED_UP_THEN, { eq: ["status", "cancelled"] }, { eq: ["status", "not_collected"] }] }, 0, { max: [0, { sub: [BEFORE_PICKUP, { max: [0, { sub: [EVER, { coalesce: ["total", 0] }] }] }] }] }] },
      }),
      // What the order costs in the end, and the tax in it: what the hand-over, the receipt and the books say.
      money("charged", "Total in the end", { formula: { sub: [{ coalesce: ["total", 0] }, { coalesce: ["given_before", 0] }] } }),
      // Money given back is the food's first: the way costs what it did, unless more than the food went back. Each has its tax in proportion.
      { ...money("fee_said", "Delivery fee with its tax, as ordered", { formula: FEE_AS_SAID }), hidden: true },
      { ...money("fee_charged", "Delivery fee with its tax, in the end", { formula: { min: [{ coalesce: ["fee_said", 0] }, { coalesce: ["charged", 0] }] } }), hidden: true },
      { ...money("fee_tax", "Tax in the delivery fee", { formula: inTheEnd("fee_said_tax", FEE_SAID, FEE_CHARGED) }), hidden: true },
      { ...money("fee_net", "Delivery fee before tax", { formula: { sub: [FEE_CHARGED, { coalesce: ["fee_tax", 0] }] } }), hidden: true },
      { ...money("food_tax", "Tax on the food", { formula: inTheEnd("food_said_tax", { sub: [{ coalesce: ["total", 0] }, FEE_SAID] }, { sub: [{ coalesce: ["charged", 0] }, FEE_CHARGED] }) }), hidden: true },
      { ...money("food_net", "Food without tax", { formula: { sub: [{ sub: [{ coalesce: ["charged", 0] }, FEE_CHARGED] }, { coalesce: ["food_tax", 0] }] } }), hidden: true },
      { ...money("charged_tax", "Tax in the end", { formula: { add: [{ coalesce: ["food_tax", 0] }, { coalesce: ["fee_tax", 0] }] } }), hidden: true },
      { ...money("receipt_net", "Before tax on the receipt", { formula: { if: [{ gt: ["given_before", 0] }, { if: [VAT_INSIDE, { sub: ["subtotal", { coalesce: ["food_tax", 0] }] }, "subtotal"] }, "net_subtotal"] } }), hidden: true },
      // An order from before that the counter asked again for money given back: what was written down as taken for it, till
      // somebody looked and gave it back. Nothing for every other order.
      { ...money("asked_again", "To check: asked for again at pickup", { formula: { if: [PICKED_UP_THEN, { max: [0, { sub: [{ min: [{ coalesce: ["rest_taken", 0] }, BEFORE_PICKUP] }, { coalesce: ["rest_back", 0] }] }] }, 0] } }), hidden: true },
      // What was handed back of that, and what is still there to hand back: never more than was taken.
      money("rest_back", "Given back at the counter", { rollup: { from: "payment_refunds", via: "order_id", sum: "at_counter", balance: { column: "rest_left", of: "rest_taken" }, cap: true } }),
      { ...amount("rest_left", "Left of what the counter took"), hidden: true },
      // Whether a hand-over may still be taken back: 0 once money was given back after it.
      { ...flag("back_ok", "Hand-over may be taken back", { if: [{ gt: [{ add: [AFTER, { coalesce: ["rest_back", 0] }] }, 0] }, 0, 1] }), hidden: true },
      // What the order brought in once it was picked up: what it costs less all that was given back since.
      money("collected", "Collected", { formula: { if: [HANDED, { sub: ["charged", { add: [AFTER, ELSEWHERE_AFTER, { coalesce: ["rest_back", 0] }] }] }, 0] } }),
      // For a day's sums: what it costs without its tax, whichever way the prices were read; and the payments less every refund row.
      { ...money("books_net", "Cost without tax", { formula: { sub: ["charged", { coalesce: ["charged_tax", 0] }] } }), hidden: true },
      { ...money("books_paid", "Paid less refunds", { formula: { sub: [PAID, { coalesce: ["rest_back", 0] }] } }), hidden: true },
      // Whether "Paid by" agrees with what was paid before the counter: the hand-over is refused when it does not.
      // (These read the total and what was paid, never `due`: a formula is not worked out again when a balance settles.)
      flag("method_ok", "Paid-by agrees", {
        if: [
          { eq: ["paid_method", "gift_card"] },
          { if: [CARDS_IN_FULL, 1, 0] },
          {
            if: [
              { eq: ["paid_method", "online"] },
              { if: [ONLINE_IN_FULL, 1, 0] },
              { if: [{ eq: ["paid_method", "mixed"] }, { if: [PAID_IN_PART, 1, 0] }, { if: [{ lte: [EVER, 0] }, 1, 0] }] },
            ],
          },
        ],
      }),
      flag("prepaid", "Paid in full by gift card", atEachMove({ if: [CARDS_IN_FULL, 1, 0] })),
      flag("card_used", "A gift card paid", atEachMove({ if: [{ gt: [CARDS, 0] }, 1, 0] })),
      // Whether anything was ever paid online for it: what a cancellation's email says goes back.
      flag("online_used", "Paid online", atEachMove({ if: [{ gt: [{ coalesce: ["online_taken", 0] }, 0] }, 1, 0] })),
      // …and whether it goes back by itself when the kitchen cancels: not once the driver has set off, that is a person's to decide.
      { ...flag("back_said", "Money goes back by itself", atEachMove({ if: [{ and: [{ gt: [{ coalesce: ["online_taken", 0] }, 0] }, { isNull: "on_way_at" }] }, 1, 0] })), hidden: true },
      // What was paid before the counter: 0 something is left to pay there, 1 gift cards paid it all, 2 it was paid online, 3 it is brought (nothing is said of a counter).
      flag("paid_as", "Paid before pickup", atEachMove({ if: [DELIVERY, 3, { if: [ONLINE_IN_FULL, 2, { if: [CARDS_IN_FULL, 1, 0] }] }] })),
      // Which confirmation an order gets: 0 a phone order, 1 an online order, 2 an online order a gift card paid in full,
      // 3 an online order paid online, 4 one to be brought, 5 one to be brought that came by phone.
      flag("confirm_as", "Confirmation kind", { if: [DELIVERY, { if: [{ eq: ["channel", "phone"] }, 5, 4] }, { if: [{ eq: ["channel", "phone"] }, 0, { if: [ONLINE_IN_FULL, 3, { if: [CARDS_IN_FULL, 2, 1] }] }] }] }),
      // Whether the diner was signed in when a code asked who they are: Offers & gift cards is told, and it is kept.
      { ref: "customer_proved", type: "bool", nullable: true, label: l("Signed in when ordering") },
      // What the driver takes at the door, kept as it was when it was ordered: 0 nothing, 1 cash, 2 card, 3 either.
      { ref: "door_way", type: "int", nullable: true, label: l("Paid at the door by"), hidden: true, rules: { personal: false, default: { from: setting("door_way") } } },
      // …and how much is still to pay there: nothing once it is all paid.
      { ...money("door_amount", "To pay at the door", { formula: { if: [{ and: [DELIVERY, { gt: [{ coalesce: ["to_pay", 0] }, 0] }] }, "to_pay", EMPTY] } }), hidden: true },
      // What the driver was told of it. Deliveries is told again when this order is saved with another amount, and a gift card
      // that pays once the food is ready saves its own row: so the board says "tell them again" (`door_asked`), and this
      // takes the amount as it is then.
      { ...money("door_told", "The driver was told", { stamp: { set: { copy: "door_amount" }, on: { columns: ["status", "door_asked"] } } }), hidden: true },
      { ref: "door_asked", type: "int", nullable: true, label: l("Driver told again"), hidden: true, rules: { personal: false } },
      // An order from the page that is brought, where the driver takes nothing: it starts waiting for its payment, and is
      // the kitchen's only once it is paid in full (by a gift card too). Held here, whatever the page says.
      { ...flag("may_start", "May start unpaid", { if: [{ and: [DELIVERY, { eq: ["channel", "online"] }, { eq: ["door_way", 0] }, { eq: ["status", "placed"] }] }, 0, 1] }), hidden: true },
      { ...flag("may_cook", "Paid as its delivery asks", { if: [{ and: [DELIVERY, { eq: ["channel", "online"] }, { eq: ["door_way", 0] }, { lt: [EVER, { coalesce: ["total", 0] }] }] }, 0, 1] }), hidden: true },
      // How a delivery's hand-over is written down by itself: 1 paid online, 2 by gift card, 3 the rest in cash, 4 the rest by
      // card, 5 all in cash, 6 all by card; empty while only a person knows (either way is taken at the door).
      { ...flag("door_as", "Written down as", DOOR_AS), hidden: true },
      // Until when ingredients held for this order stay held, should nothing else let them go: a day after pickup.
      at("hold_until", "Ingredients held until", { ...opt, rules: stamp({ moment: { column: "pickup_at", plus: { days: 1 } } }, onCreate) }),
      choice("cancel_code", "Why it was cancelled", {
        ran_out: "Something ran out",
        too_busy: "The kitchen was too busy",
        customer_asked: "The customer asked",
        closed: "Not ready by closing",
        other: "Other",
        self: "Cancelled online by the customer",
        unpaid: "Not paid in time",
      }, opt),
      text("cancel_dish", 80, "What ran out", opt),
      text("cancel_note", 160, "Cancel note", opt),
      at("placed_at", "Placed", { rules: stamp("now", onCreate) }),
      at("confirmed_at", "Confirmed", { ...opt, rules: undone(stamp("now", onStatus("confirmed"))) }),
      text("confirmed_by", 80, "Confirmed by", { ...opt, rules: undone(stamp("user-name", onStatus("confirmed"))) }),
      at("preparing_at", "Started", { ...opt, rules: undone(stamp("now", onStatus("preparing"))) }),
      at("ready_at", "Ready", { ...opt, rules: undone(stamp("now", onStatus("ready"))) }),
      text("ready_by", 80, "Ready by", { ...opt, rules: undone(stamp("user-name", onStatus("ready"))) }),
      at("on_way_at", "Set off", { ...opt, rules: undone(stamp("now", onStatus("on_way"))) }),
      // When it was handed over: at the counter, or at the door.
      at("picked_up_at", "Picked up", { ...opt, rules: undone(stamp("now", onStatus(...HANDED_OVER))) }),
      text("picked_up_by", 80, "Handed over by", { ...opt, rules: undone(stamp("user-name", onStatus(...HANDED_OVER))) }),
      at("cancelled_at", "Cancelled", { ...opt, rules: stamp("now", onStatus("cancelled")) }),
      // Staff only: a person's name, or "customer" for the diner's own cancel.
      text("cancelled_by", 80, "Cancelled by", { ...opt, rules: stamp({ byOrigin: { public: "customer", staff: "user-name" } }, onStatus("cancelled")) }),
      at("not_collected_at", "Marked not collected", { ...opt, rules: stamp("now", onStatus("not_collected")) }),
      language("language"),
      fk("customer_id", "customers", "Customer", opt),
      // The order's own link: emailed to the diner, never shown in a list.
      // The key to the diner's own order page: no staff screen reads or copies it (the emails that carry it still do).
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16, hiddenFromStaff: true } } }),
      // The link works until 30 days after pickup.
      at("link_expires", "Link works until", { ...opt, rules: stamp({ moment: { column: "pickup_at", plus: { days: 30 } } }, { columns: ["pickup_at"] }) }),
      bool("link_stopped", "Link stopped", false),
      // The diner's retry key: a retried order lands on the same row.
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // The tick the diner gave at checkout ("Email me news and offers"): theirs, written by nobody else.
      bool("opt_in", "News from us", false),
      // "Text me when my order is ready": the diner's own box at checkout, beside the newsletter's and never the same.
      // Off until they tick it, never needed to order, and written by nobody else.
      bool("texts_ok", "Text when ready", false),
      // ── the legal texts (Adminium 0.3.86+) ──
      // The version of the kitchen's legal texts the diner was shown when they ordered: the page sends its number, and
      // Adminium keeps that version's own id here (only the newest, or the one before it for two hours after a
      // publish), stamps when the diner accepted it, and marks an order sent with none as assumed. Written by nobody
      // but Adminium; a phone order the kitchen takes is given the newest, never accepted.
      { ref: "legal_version", type: "text", nullable: true, maxLength: 30, label: l("Legal texts version"), rules: { personal: false, legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } },
      { ref: "terms_accepted_at", type: "timestamptz", nullable: true, label: l("Terms accepted") },
      { ref: "legal_assumed", type: "bool", nullable: true, label: l("Legal texts version assumed") },
      // ── the review request ──
      // What a review of the order is about: the kitchen, its one settings row, filled as the order is made. Empty on an
      // order from before the update, which is never asked.
      fk("venue_id", "settings", "Kitchen", { ...opt, rules: { personal: false, default: { from: setting("id") } } }),
      // Set as it is made, so an order from before the update (empty) is never asked for a review.
      at("review_ask_from", "Review request possible from", { ...opt, rules: { personal: false, stamp: { set: "now", on: onCreate, strict: true } } }),
      // An order staff make is asked only when they told the diner about the review e-mail, as they made it.
      bool("told_reviews", "Told about the review e-mail", false),
      // The diner's own box at checkout: "Don't ask me to review this order". This order only; no consent is kept.
      bool("no_review_request", "No review request for this order", false),
      // 1 when the order may be asked for a review: what both review e-mails and the review itself wait on.
      { ref: "review_ask", type: "int", nullable: true, label: l("Asked for a review"), rules: { personal: false, formula: REVIEW_ASK } },
      // Written by Adminium when the order's review is taken: an order is reviewed once.
      at("reviewed_at", "Reviewed", { ...opt, rules: { personal: false } }),
      // Whether points were kept when it was made (the program's row, kept with it), and whether it is to bring any.
      int("points_on", "Counts for points", { ...opt, hidden: true, rules: { personal: false, default: { from: { table: "points_rules", column: "points_on" } } } }),
      int("points_rated", "Counts at its rate", { ...opt, hidden: true, rules: { personal: false, default: { from: { table: "points_rules", column: "points_rated" } } } }),
      // The rate the order page showed when it was placed: a rate changed in that hour still counts as it was promised.
      { ref: "points_each", type: "decimal", scale: 2, nullable: true, label: l("Points for each"), hidden: true, rules: { personal: false } },
      text("points_by", 8, "Points for", { ...opt, hidden: true, rules: { personal: false } }),
      { ...amount("points_from", "Points from"), hidden: true, rules: { personal: false } },
      { ...flag("points_due", "Brings points", null), hidden: true, rules: { personal: false, formula: POINTS_DUE } },
      { ...flag("points_due_rated", "Brings points at its rate", null), hidden: true, rules: { personal: false, formula: POINTS_DUE_RATED } },
    ],
  },
  {
    ref: "order_items",
    keep: KEPT_FOR_TAX,
    label: l("Order line"),
    labelPlural: l("Order lines"),
    keyField: "name",
    capacity: {
      kind: "parent",
      via: "menu_item_id",
      size: { column: "stock_today", onDay: "stock_on" },
      amount: "qty",
      day: { column: "pickup_at", via: "order_id" },
      countWhere: { column: "status", values: HELD, via: "order_id" },
    },
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      int("position", "Position", opt),
      fk("menu_item_id", "menu_items", "Dish", { index: true }),
      int("qty", "Quantity", { default: 1, rules: { validation: { min: 1, max: 20 } } }),
      text("note", 80, "Note", opt),
      text("name", 80, "Dish name", { ...opt, rules: { copy: { via: "menu_item_id", from: "name", mode: "always" } } }),
      { ref: "unit_price", type: "money", nullable: true, label: l("Price"), rules: { copy: { via: "menu_item_id", from: "price", mode: "always" } } },
      money("options_total", "Options", { rollup: { from: "order_item_modifiers", via: "order_item_id", sum: "price_delta" } }),
      money("unit_total", "Each", { formula: { add: ["unit_price", { coalesce: ["options_total", 0] }] } }),
      money("line_total", "Line total", { formula: { mul: ["qty", "unit_total"] } }),
      // This line's share of the order's reductions, decided by Offers & gift cards.
      amount("discount", "Reduction"),
      // The dish's category, kept with the line: an offer may be for a category.
      fk("category_id", "menu_categories", "Category", { ...opt, rules: { copy: { via: "menu_item_id", from: "category_id", mode: "always" } } }),
    ],
    postings: [
      // A dish's ingredients are held when the order is placed, taken when the kitchen starts, and let go on a cancel before that.
      {
        id: "ingredients",
        into: { addOn: "inventory", ledger: "stock", action: "hold" },
        needs: "ingredients",
        via: "order_id",
        reserve: { on: { create: true } },
        post: { on: { to: ["preparing"] } },
        reverse: { on: { to: ["cancelled"], from: ["paying", "placed", "confirmed"] } },
        heldUntil: { parent: "hold_until" },
        // `paper`: a movement names the order it was for, so a batch called back leads to who had it.
        map: { what: "menu_item_id", quantity: "qty", paper: { value: true } },
      },
      ...VAN_ON_LINES,
    ],
  },
  {
    ref: "order_item_modifiers",
    label: l("Chosen option"),
    labelPlural: l("Chosen options"),
    keyField: "name",
    // Each option once on a line.
    unique: [["order_item_id", "modifier_id"]],
    columns: [
      id,
      fk("order_item_id", "order_items", "Order line", { index: true }),
      fk("modifier_id", "modifiers", "Option"),
      text("name", 80, "Option name", { ...opt, rules: { copy: { via: "modifier_id", from: "name", mode: "always" } } }),
      { ref: "price_delta", type: "money", nullable: true, label: l("Extra charge"), rules: { copy: { via: "modifier_id", from: "price_delta", mode: "always" } } },
    ],
  },
  {
    ref: "order_codes",
    label: l("Code on an order"),
    labelPlural: l("Codes on orders"),
    keyField: "typed",
    columns: [
      id,
      fk("order_id", "orders", "Order"),
      text("typed", 64, "Code as typed", opt),
      link("code_id", "offers", "codes", "Discount code"),
      link("voucher_id", "offers", "vouchers", "Voucher"),
      at("removed_at", "Removed", opt),
    ],
  },
  {
    // What was paid of an order before the counter: a gift card's payment, or a payment made online.
    // Cash and card at the counter are said at the hand-over, as before.
    ref: "payments",
    keep: KEPT_FOR_TAX,
    label: l("Payment"),
    labelPlural: l("Payments"),
    keyField: "card_last4",
    postings: [
      // The card pays when the row is made, and gets its money back when the order is cancelled. A payment made online is no card's.
      {
        id: "card",
        into: { addOn: "offers", ledger: "value", action: "spend" },
        needs: "gift-cards",
        via: "order_id",
        post: { on: { create: true } },
        reverse: { on: { to: ["cancelled"] } },
        map: { card: "card_id", amount: "amount", due: { parent: "to_pay" }, balance_after: "card_balance_after" },
        // Only a card's payment: one that names a card's code as it is written. A payment made online names none.
        only: { column: "card_code", set: true },
      },
    ],
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      // A gift card's, or online: Adminium writes `online`, with its reference and the service, and nobody else does.
      // Every payment before online payments was a gift card's.
      choice("method", "Paid by", { gift_card: "Gift card", online: "Online" }, { default: "gift_card" }),
      // The kitchen's sheet makes this, so a save sent twice is one payment.
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // The whole code, as typed: read by no page and no role. A gift card's payment always names one.
      text("card_code", 64, "Card code", { ...opt, rules: { requiredWhen: { column: "method", in: ["gift_card"] } } }),
      link("card_id", "offers", "gift_cards", "Gift card", {
        lookup: { from: "card_code", table: { addOn: "offers", table: "gift_cards" }, column: "code", where: [{ column: "status", eq: "active" }] },
      }),
      text("card_last4", 4, "Card ending", { ...opt, rules: { codeLast4: { of: "card_code" } } }),
      // What it paid: the card's answer, or the money taken online. With Offers & gift cards away a card's payment has none.
      amount("amount", "Paid"),
      amount("card_balance_after", "Left on the card"),
      // What went back of it: refunds the kitchen made, and money Adminium says went back another way (at the service, a dispute lost).
      // …and never more of it than it paid, whichever way and whoever asks: a refund the service never sent counts nothing.
      money("returned", "Given back", { rollup: { from: "payment_refunds", via: "payment_id", sum: "counted", balance: { column: "may_return", of: "amount", minus: ["refunded_elsewhere"] }, cap: true } }),
      { ...amount("may_return", "Can still be given back"), hidden: true },
      amount("refunded_elsewhere", "Given back at the service"),
      money("kept", "Kept", { formula: { sub: ["amount", { add: [{ coalesce: ["returned", 0] }, { coalesce: ["refunded_elsewhere", 0] }] }] } }),
      at("made_at", "Made", { ...opt, rules: stamp("now", onCreate) }),
      text("made_by", 80, "Made by", { ...opt, rules: stamp({ byOrigin: { public: "customer", staff: "user-name" } }, onCreate) }),
      // When it was paid: online the moment Adminium took the money, which it writes itself; a gift card taken at the counter
      // the moment it was taken, which the kitchen's door says with it (`cardPayment`); one named as the order was placed, that
      // moment. Only a rule of this kind also gives the payments from before it a day, once, at the update, and the books need
      // one on every payment: one without a day would be new money to them.
      // A card's day is never the writer's to choose: Adminium keeps it to the day of `made_at`, its own stamp. Asked by the
      // card's code, not by `method`: a new row leaves that to its default, which the rule doesn't see yet.
      at("paid_at", "Paid at", {
        ...opt,
        rules: {
          copy: { via: "order_id", from: "placed_at", mode: "default" },
          notBefore: { column: "made_at", when: [{ column: "card_code", isNull: false }] },
          notAfter: { column: "made_at", when: [{ column: "card_code", isNull: false }] },
        },
      }),
      // A payment made online: its reference (written once, by Adminium), and the service it went through.
      text("payment_ref", 64, "Online payment reference", { ...opt, unique: true }),
      text("provider", 40, "Paid through", opt),
    ],
  },
  {
    // Money given back: to a gift card (after an order nobody collected, or one made smaller), or of a payment made
    // online — Adminium sends that back through the service it came by, and stamps the row with where it stands. Or cash
    // and card money handed back at the counter: that was no payment row, so the refund names the order alone, never more
    // than the counter took (`rest_left` on the order).
    ref: "payment_refunds",
    keep: KEPT_FOR_TAX,
    label: l("Refund"),
    labelPlural: l("Refunds"),
    keyField: "reason",
    postings: [
      {
        id: "card-refund",
        into: { addOn: "offers", ledger: "value", action: "refund" },
        needs: "gift-cards",
        post: { on: { create: true } },
        map: { amount: "amount", against_table: { value: "ordering:payments" }, against_row: "payment_id" },
        // Money given back online is no card's: the refund says so as it is written.
        unlessSet: "method",
      },
      // What was given back takes the order's points back in the same proportion, a second refund only what it adds; a
      // refund the service never sent puts them back.
      {
        id: "points-back",
        into: { addOn: "offers", ledger: "points", action: "points-return" },
        needs: "points",
        via: "order_id",
        post: { on: { column: "points_on", set: true, own: true } },
        reverse: { on: { column: "refund_state", in: ["not-sent"], own: true } },
        map: { order: "order_id", amount: "points_amount", order_base: { parent: "net" }, order_total: { parent: "total" }, app: { value: "ordering" } },
      },
    ],
    columns: [
      id,
      // Empty only for money handed back at the counter.
      { ref: "payment_id", type: "fk", references: "payments", nullable: true, label: l("Payment"), index: true, rules: { requiredWhen: { column: "method", in: ["online"] } } },
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // The order of the payment it gives back, whoever writes it (Adminium's own refund of a cancellation names only the payment).
      fk("order_id", "orders", "Order", { rules: { copy: { via: "payment_id", from: "order_id", mode: "always" } } }),
      // Online, said by whoever writes a refund of a payment made online (and by Adminium for its own); empty, it goes back to
      // the gift card, as every refund before online payments did. Cash or card: handed back at the counter.
      choice("method", "Given back", { online: "Online", cash: "Cash", card: "Card" }, opt),
      { ref: "amount", type: "decimal", scale: "currency", label: l("Amount"), rules: { validation: { min: 0.01 } } },
      text("reason", 120, "Reason", opt),
      at("made_at", "Made", { ...opt, rules: stamp("now", onCreate) }),
      text("made_by", 80, "Made by", { ...opt, rules: stamp("user-name", onCreate) }),
      // Made by Adminium itself, for a paid order cancelled by its diner or by someone who may refund.
      bool("automatic", "Refunded automatically", false),
      // Where an online refund stands, and the service's reference for it: written by Adminium alone.
      choice("refund_state", "Refund", { asked: "Asked", pending: "On its way", done: "Refunded", "not-sent": "Not sent" }, opt),
      text("provider_ref", 255, "Refund reference", opt),
      // What the refund counts for in what the payment kept: nothing, once the service would not send it.
      money("counted", "Counted", { formula: { if: [{ eq: ["refund_state", "not-sent"] }, 0, "amount"] } }),
      // When a refund asked of the payment service was done: another day than it was asked, sometimes.
      at("refund_done_at", "Refund done", { ...opt, rules: { stamp: { set: "now", on: { column: "refund_state", values: ["done"] } } } }),
      // When the order was picked up, as it stood when this was made; and what this gave back of its payments after that.
      at("picked_at", "Order picked up", { ...opt, hidden: true, rules: { copy: { via: "order_id", from: "picked_up_at", mode: "default" } } }),
      { ...money("after_pickup", "After pickup", { formula: { if: [{ or: [{ isNull: "payment_id" }, { isNull: "picked_at" }, { isNull: "made_at" }, { gt: [{ coalesce: [{ hoursBetween: ["made_at", "picked_at"] }, 0] }, HALF_A_SECOND] }] }, 0, { coalesce: ["counted", 0] }] } }), hidden: true },
      // …or what it gave back of the money the counter took.
      { ...money("at_counter", "At the counter", { formula: { if: [{ isNull: "payment_id" }, { coalesce: ["counted", 0] }, 0] } }), hidden: true },
      // Money the counter had asked for again (an order from before 0.3.15) took its points as it was first given back: put right
      // at the counter, it takes none a second time.
      { ...money("again_then", "Of it, asked for again before", { copy: { via: "order_id", from: "asked_again", mode: "always" } }), hidden: true },
      { ...money("points_amount", "Counts against points", { formula: { if: [{ isNull: "payment_id" }, { max: [0, { sub: ["amount", { coalesce: ["again_then", 0] }] }] }, "amount"] } }), hidden: true },
      // Whether the order was one points are kept for: only then is Offers told of what went back.
      int("points_on", "Counts for points", { ...opt, hidden: true, rules: { personal: false, copy: { via: "order_id", from: "points_on", mode: "always" } } }),
    ],
  },
  {
    ref: "enquiries",
    label: l("Large order"),
    labelPlural: l("Large orders"),
    keyField: "ref",
    states: {
      column: "status",
      initial: "new",
      moves: { new: ["called", "booked", "declined"], called: ["booked", "declined"] },
    },
    columns: [
      id,
      int("ref_seq", "Reference (running)", { ...opt, rules: { sequence: { gapless: true } } }),
      text("ref", 16, "Reference", { ...opt, unique: true, rules: { format: { from: "ref_seq", prefix: "LG-", pad: 4 } } }),
      choice("status", "Status", { new: "New enquiry", called: "Called", booked: "Booked", declined: "Declined" }, {
        default: "new",
        tones: { new: "info", called: "warn", booked: "pos", declined: "neutral" },
      }),
      int("heads", "People", { rules: { validation: { min: 6, max: 120 } } }),
      date("wanted_on", "For"),
      text("notes", 240, "What they asked", opt),
      text("name", 80, "Name", { semantic: "name" }),
      text("phone", 32, "Phone", { rules: { validation: { format: "phone" } } }),
      text("email", 254, "Email", { semantic: "email", rules: { validation: { format: "email" } } }),
      language("language"),
      text("staff_note", 280, "Kitchen note", opt),
      text("handled_by", 80, "Handled by", { ...opt, rules: stamp("user-name", onStatus("called", "booked", "declined")) }),
      at("created_at", "Sent", { ...opt, rules: stamp("now", onCreate) }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
    ],
  },
  {
    ref: "messages",
    label: l("Email"),
    labelPlural: l("Emails"),
    keyField: "kind",
    columns: [
      id,
      choice("kind", "Kind", EMAIL_KINDS),
      choice("status", "Status", { queued: "Going out", sent: "Sent", failed: "Not sent", skipped: "Skipped" }, {
        default: "queued",
        tones: { queued: "info", sent: "pos", failed: "danger", skipped: "neutral" },
      }),
      text("to_address", 254, "Sent to", { ...opt, semantic: "email" }),
      text("language", 16, "Language", opt),
      fk("order_id", "orders", "Order", opt),
      fk("enquiry_id", "enquiries", "Large order", opt),
      fk("customer_id", "customers", "Customer", opt),
      at("due", "Due", opt),
      at("created_at", "Created", { ...opt, rules: stamp("now", onCreate) }),
      at("sent_at", "Sent", opt),
      text("error", 500, "What went wrong", opt),
      // Which hand-over a receipt was sent for, as Adminium's digest of it.
      text("repeat_key", 64, "Resend key", opt),
      // A text's outcome as Adminium's code (`sent`, `no-number`, `stopped`, `daily-limit`…), beside its sentence in `error`.
      text("text_reason", 40, "Text outcome", opt),
      choice("skip_reason", "Why it was skipped", {
        overtaken: "A later email took its place",
        paid: "Paid",
        void: "Void",
        "no-longer-needed": "No longer needed",
        "by-hand": "Skipped by hand",
      }, opt),
    ],
  },
];

/**
 * A move back, the kitchen's Undo: only by the screen that saw the row where
 * it is now, and only within a minute of the move it takes back.
 */
function undo(to: string, stamped: string) {
  return { to, roles: ["kitchen", "manager"], undo: true, requires: { time: { before: { column: stamped, plus: { minutes: 1 } } } } };
}

/** A stamp an Undo empties again. */
function undone(rule: { stamp: Record<string, unknown> }) {
  return { stamp: { ...rule.stamp, clearOnBack: true } };
}

/** A move to cancelled: always with its reason. */
function cancel() {
  return { to: "cancelled", requires: { where: [{ column: "cancel_code", isNull: false }] } };
}

/** The day's closing time, on the pickup's weekday. */
function closing(plusMinutes?: number) {
  return {
    column: "pickup_at",
    time: { hours: { table: "hours", weekday: "weekday", open: "open", closes: "closes" }, edge: "closes" },
    ...(plusMinutes === undefined ? {} : { plus: { minutes: plusMinutes } }),
  };
}

export const TABLE_REFS = TABLES.map((t) => t.ref);
