/**
 * What the diner's pages may read and write, through two browser keys.
 *
 * The `customer` key is the order page's: the menu (the dishes and options
 * that are on, and sold online), the hours, the closures, the kitchen's public
 * settings and pictures; whether a slot or a dish is still free; placing an
 * order with its lines and options in one write, priced by Adminium and
 * checked against the price the diner saw; sending a large-order enquiry; and,
 * once a diner has signed in with a link emailed to them, their own orders
 * and nothing else.
 *
 * The `link` key opens one order by the code in its own link — the link its
 * confirmation email carries — so the diner can follow it without signing
 * in, and cancel it while the kitchen has not taken it yet.
 *
 * Paying online (once the kitchen takes payments): a second way to place the
 * same order, made waiting for its payment, whose reply carries the link to
 * pay it. While it waits, the diner may choose to pay at pickup after all,
 * which makes it new as any other order.
 *
 * The tick "Email me news and offers" is the newsletter's consent, given at
 * checkout and kept for its diner (`consent`): the diner account the address
 * finds or makes, or the diner signed in. A box left unticked takes back no
 * earlier yes, and a diner's own account cannot set the newsletter by hand:
 * it is set by a tick, and cleared by an unsubscribe or by deleting their
 * details.
 *
 * The box "Text me when my order is ready" is the diner's yes to one text
 * when the order is ready, for the mobile typed beside it (`textConsent`):
 * apart from the newsletter's tick, off until they tick it, never needed to
 * order, and kept in Adminium's text consent log with the lines shown.
 *
 * What never leaves through these keys: who in the kitchen moved an order (the receipt Invoices &
 * Receipts draws names who handed it over, as a till receipt does), the exact portions
 * left (only "N left" below five), anyone else's order, the order's link code
 * and retry key.
 */
import { NEWS_TICK, TEXT_BOX } from "./people.ts";
import { ADDRESS } from "./delivery.ts";
import { MENU_TABLES } from "./tables.ts";

/** What a diner sees of an order: its progress, their details, what it costs. */
export const ORDER_SELECT = [
  "id",
  "number",
  "status",
  "channel",
  "pickup_at",
  "name",
  "phone",
  "email",
  "note",
  "item_count",
  "subtotal",
  "tax_rate",
  // What codes and offers took off, and what a gift card paid: Adminium's figures, never the page's.
  "discount",
  "net",
  // 1 when its prices include VAT (the tax is the VAT inside the total), 0 when tax was added on top: the page says
  // "incl. VAT" or "Tax" by it, and never works it out.
  "vat_in_prices",
  "tax",
  "total",
  "paid",
  "due",
  "to_pay",
  // What was paid online: taken, still held, given back. Never the payment's reference or the service's own words.
  "online_taken",
  "online_paid",
  "online_refunded",
  "paid_method",
  "rest_paid_by",
  "cancel_code",
  "cancel_dish",
  "cancel_note",
  "placed_at",
  "confirmed_at",
  "preparing_at",
  "ready_at",
  "picked_up_at",
  "cancelled_at",
  "not_collected_at",
  "link_expires",
  // How it goes out, what the way costs, where to, and how far the driver is: never why the kitchen says a delivery failed.
  "way",
  "area_name",
  "delivery_fee",
  "deliver_at",
  "door_way",
  ...ADDRESS,
  "on_way_at",
  "delivery_stage",
  "window_from",
  "window_to",
];

/**
 * What placing an order answers: its figures and its progress, never the
 * diner's own details back — a create anyone may call reads no personal
 * column (the page knows what it typed).
 */
export const PLACED_SELECT = ORDER_SELECT.filter((column) => !["name", "phone", "email", ...ADDRESS].includes(column));

export const LINE_SELECT = ["id", "order_id", "position", "menu_item_id", "qty", "note", "name", "unit_price", "options_total", "unit_total", "line_total", "discount"];
export const OPTION_SELECT = ["id", "order_item_id", "modifier_id", "name", "price_delta"];

/**
 * What the owner's Visitors tab shows a look at one dish under (Adminium 0.3.98): the menu's dishes, read one at a
 * time when a diner opens a dish. Nothing else is counted: an order, a basket or an account is the diner's own.
 */
export const COUNTED_DISHES = "Dishes";

/** The menu as a diner reads it: never the portions (only "N left", from availability). */
const MENU_SELECT: Record<string, string[]> = {
  menu_categories: ["id", "slug", "name", "position", "icon", "tint"],
  menu_items: ["id", "category_id", "slug", "name", "description", "price", "image", "featured", "tags", "position", "hue", "allergens", "popular"],
  modifier_groups: ["id", "item_id", "slug", "name", "kind", "min", "max", "hint", "position"],
  modifiers: ["id", "group_id", "slug", "name", "price_delta", "position", "allergens"],
};

const MENU_FILTERS: Record<string, unknown[]> = {
  menu_items: [
    { column: "available", op: "eq", value: true },
    { column: "online", op: "eq", value: true },
  ],
  modifiers: [{ column: "available", op: "eq", value: true }],
};

/** The kitchen's public face: its words, its photos, its rules for a slot. */
export const SETTINGS_SELECT = [
  // The row's key: its photos are addressed by it.
  "id",
  "venue_name",
  "headline",
  "intro",
  "about",
  "address",
  "area",
  "directions",
  "phone",
  "photo_hero",
  "photo_street",
  "photo_closed",
  "photo_store",
  // The kitchen's own look: the line under its name and its accent pair.
  "tagline",
  "accent",
  "accent_dark",
  // The built-in skin the order page wears; empty, the kitchen's own.
  "skin",
  // The owner's theme over it (`src/app/theme.ts`): colours, faces, corners, the home page's sections, the
  // announcement and the footer's own lines. Each empty, the skin decides.
  "accent_2",
  "accent_2_dark",
  "page_bg",
  "page_bg_dark",
  "surface_bg",
  "surface_bg_dark",
  "heading_face",
  "text_face",
  "shape",
  "home_sections",
  "announcement_on",
  "announcement_text",
  "announcement_link",
  "announcement_link_label",
  "footer_contact",
  "footer_links",
  "tax_rate",
  "slot_minutes",
  "lead_minutes",
  "preorder_days",
  "prep_minutes",
  "max_items",
  "online_on",
  // Whether a paid order cancelled in time is refunded by itself: what the cancel sheet says goes back.
  "auto_refund",
  // Whether checkout offers the box "Text me when my order is ready".
  "ready_text_on",
  // Whether the EU parts show (the line that there is no right of withdrawal, the legal guarantee, "incl. VAT"), and
  // whether the menu's prices include VAT: worked out by Adminium, the page only labels by them.
  "eu_on",
  "vat_in_prices",
  // where a diner writes to say no to review e-mails, whether the kitchen asks for reviews and shows them, and
  // its page on a review site.
  "email",
  "reviews_on",
  "reviews_public",
  "review_link",
  // How a new review goes out: what the review page promises ("it goes up now" or "we read it first").
  "reviews_publish",
  // Whether the kitchen delivers, and what the driver takes at the door.
  "delivery_on",
  "door_cash",
  "door_card",
];
/** The points program: whether it is on, what an order brings, how long points are kept, and the terms a diner says yes to. */
export const POINTS_SELECT = ["points_on", "points_rated", "points_by", "points_each", "points_from", "points_months", "points_warn_days", "points_terms"];
const VENUE_PHOTOS = ["photo_hero", "photo_street", "photo_closed", "photo_store"];

/**
 * The diner's own moves: the cancel, only while the kitchen has not taken it
 * and with their own reason (`self`, which the cancel always says); and, on
 * an order waiting for its payment, "pay when you pick up instead", which
 * makes it new unpaid. A cancel's reason never rides on that move (the
 * table's own move refuses it).
 */
const OWN_MOVES = {
  writable: ["status", "cancel_code"],
  writableValues: { status: ["cancelled", "placed"], cancel_code: ["self"] },
  writableWhen: { status: ["placed", "paying"] },
};

/** What a diner sees of a payment: how it was made, what it paid and kept, and a gift card's last four. Never the code, never what is left on it, never a reference. */
export const PAYMENT_SELECT = ["id", "order_id", "method", "amount", "returned", "kept", "card_last4"];

/** An order's lines, each line's options and its gift card payments, read where the order is. */
function linesOf(key?: string) {
  const keyed = key === undefined ? {} : { key };
  return [
    { table: "payments", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: PAYMENT_SELECT },
    { table: "order_items", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: LINE_SELECT },
    { table: "order_item_modifiers", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "order_items", via: "order_item_id" }, select: OPTION_SELECT },
  ];
}

/** Placing an order with its lines and options in one write, priced by Adminium and checked against the price the diner saw. */
const PLACE = {
  table: "orders",
  methods: ["POST"],
  humanCheck: true,
  level: "verified",
  select: PLACED_SELECT,
  // …and the version of the legal texts the page showed: the page sends it only where the install's config names the
  // column for this door (an install still on 0.3.4 takes none), and Adminium keeps it (`tables.ts`).
  // …and the diner's own "Don't ask me to review this order": this order only, no consent kept (the newsletter's
  // tick is this door's one consent box).
  // …and the points program's rate as the page showed it: Offers & gift cards holds it to the rates it really had then.
  writable: ["name", "email", "phone", "language", "pickup_at", "note", "client_key", "opt_in", "texts_ok", "legal_version", "no_review_request", "points_each", "points_by", "points_from"],
  requires: ["name", "email"],
  // The manager's switch in Hours; the kitchen's phone orders never pass here.
  requireSetting: [{ table: "settings", column: "online_on" }],
  claimedBy: { table: "customers", column: "customer_id", optional: true },
  // A diner met for the first time is made with the name and the language of this order.
  // …and with its mobile: where the ready text they ask for goes. A diner already on file keeps their own.
  identity: { table: "customers", email: "email", link: "customer_id", fill: { name: "name", language: "language", phone: "phone" } },
  consent: NEWS_TICK,
  // "Text me when my order is ready": a box of its own, shown once a mobile is typed, never needed to order.
  textConsent: TEXT_BOX,
  shareLink: "link_token",
  // A note may hold a few digits ("2 without onions", "table 12") and runs the length its column holds.
  anonymous: { perValue: { columns: ["email"], n: 10 }, perIpHour: 10, perKeyHour: 300, plainText: ["name", { column: "note", digits: 4, max: 140 }] },
  // A signed-in diner holds at most three orders still to pick up: the caps above are for strangers.
  // An order waiting for its payment counts too.
  maxOpen: { column: "status", values: ["paying", "placed", "confirmed", "preparing", "ready", "on_way"], n: 3, upcoming: "pickup_at" },
  children: {
    order_items: {
      via: "order_id",
      writable: ["menu_item_id", "qty", "note"],
      select: LINE_SELECT.filter((c) => c !== "order_id"),
      position: "position",
      min: 1,
      max: 20,
      plainText: [{ column: "note", digits: 4, max: 80 }],
      sumMax: { column: "qty", max: { table: "settings", column: "max_items" } },
      children: {
        order_item_modifiers: {
          via: "order_item_id",
          writable: ["modifier_id"],
          select: OPTION_SELECT.filter((c) => c !== "order_item_id"),
          max: 20,
          agrees: [{ column: "modifier_id", path: ["group_id", "item_id"], eq: { parent: "menu_item_id" } }],
          counts: [{ by: ["modifier_id", "group_id"], every: { column: "item_id", eq: { parent: "menu_item_id" } }, min: "min", max: "max" }],
        },
      },
    },
    // A code is typed when the order is placed; Adminium finds what it is, and the page never names one.
    order_codes: { via: "order_id", writable: ["typed"], select: ["id", "typed"], max: 12 },
    // One gift card, by its code: what it pays is the card's and the order's to say.
    payments: { via: "order_id", writable: ["card_code"], select: ["id", "amount", "card_last4"], max: 1 },
  },
  dryRun: true,
  expect: "total",
  clientKey: "client_key",
};

/**
 * The same order, to be brought to the door: a door of its own, so that the one above takes nothing it did not take
 * before. The page says where, which area, and when; what that area costs and how long it takes is read by Adminium. Open
 * only while the kitchen delivers.
 */
const DELIVER = {
  ...PLACE,
  defaults: { way: "delivery" },
  writable: [...PLACE.writable, "area_id", "deliver_at", ...ADDRESS],
  requires: [...PLACE.requires, "phone", "area_id", "deliver_at", "address_line1"],
  requireSetting: [...PLACE.requireSetting, { table: "settings", column: "delivery_on" }],
  anonymous: { ...PLACE.anonymous, plainText: [...PLACE.anonymous.plainText, { column: "door_note", digits: 4, max: 140 }] },
};

export const PUBLIC_KEYS = { link: {} };

export const PUBLIC_ACCESS = [
  // ── the diner who signs in with a link emailed to them ──────────────────────
  {
    table: "customers",
    methods: ["GET", "PATCH"],
    select: ["name", "email"],
    writable: ["name"],
    claim: { verify: "email-link", email: "email" },
    humanCheck: true,
    // "Delete my details" also stops every link the diner's orders were emailed with, and takes back the newsletter (Adminium records the withdrawal first).
    // With the addresses they saved, the ones on their orders and on the stops made of them (`people.ts`); an order's name and money stay, as the law keeps a sale.
    forget: { columns: ["email", "name", "phone", "opt_in"], stamp: "forgotten_at", links: true, copies: true },
  },
  // Their own orders, newest first on the page; and the cancel while the kitchen has not taken it.
  { table: "orders", methods: ["GET", "PATCH"], level: "verified", claimedBy: { table: "customers", column: "customer_id" }, select: ORDER_SELECT, ...OWN_MOVES },
  ...linesOf(),

  // Whether a pickup slot is still free, and a dish still has portions ("3 left" only below five).
  { table: "orders", kind: "availability", methods: ["GET"] },
  { table: "order_items", kind: "availability", methods: ["GET"], showLeft: { below: 5 } },
  // Whether a dish's ingredients are in: Inventory's own words, and how much is left only as its owner set it.
  { table: "menu_items", kind: "availability", methods: ["GET"], words: "inventory:stock" },

  // ── the menu, the hours, the kitchen ─────────────────────────────────────────
  ...MENU_TABLES.map((table) => ({
    table,
    methods: ["GET"],
    select: MENU_SELECT[table],
    ...(MENU_FILTERS[table] === undefined ? {} : { filters: MENU_FILTERS[table] }),
    // A look at one dish (its sheet opened) is counted for the owner's Visitors tab, from Adminium 0.3.98.
    ...(table === "menu_items" ? { pictures: ["image"], counted: COUNTED_DISHES } : {}),
  })),
  { table: "hours", methods: ["GET"], select: ["id", "weekday", "open", "opens", "closes"] },
  {
    table: "closures",
    methods: ["GET"],
    select: ["id", "from_date", "to_date", "reason"],
    filters: [
      { column: "active", op: "eq", value: true },
      { column: "to_date", op: "from-today" },
    ],
  },
  // Open on every customer surface, a closed one and one for invited diners too: the kitchen's name, address, phone and
  // look its gate, its legal pages and its footer say.
  { table: "settings", methods: ["GET"], select: SETTINGS_SELECT, pictures: VENUE_PHOTOS, everySurface: true },

  // The points program's rules, beside Offers & gift cards' own entries for a diner's points.
  { table: "points_rules", methods: ["GET"], select: POINTS_SELECT },

  // ── placing an order ─────────────────────────────────────────────────────────
  PLACE,

  // ── a large order: an enquiry the kitchen calls back about ──────────────────
  {
    table: "enquiries",
    methods: ["POST"],
    humanCheck: true,
    select: ["id", "ref", "heads", "wanted_on", "status"],
    writable: ["heads", "wanted_on", "notes", "name", "phone", "email", "language", "client_key"],
    requires: ["heads", "wanted_on", "name", "phone", "email"],
    anonymous: { perValue: { columns: ["email"], n: 5 }, perIpHour: 3, perKeyHour: 60, plainText: ["name", { column: "notes", digits: 4, max: 200 }] },
    clientKey: "client_key",
  },

  // ── one order, by its own link ───────────────────────────────────────────────
  {
    table: "orders",
    key: "link",
    methods: ["GET", "PATCH"],
    select: ORDER_SELECT,
    claim: { by: "token", column: "link_token", expires: "link_expires", stopped: "link_stopped", own: true, address: "email" },
    ...OWN_MOVES,
  },
  ...linesOf("link"),

  // ── paying online (after every older entry, so each one keeps its name) ──────
  // The same order, placed to be paid now: made waiting for its payment, its slot held,
  // and the reply carries the link to pay it. The payment makes it new. Open only while
  // the kitchen takes payments online: no order is held waiting for a payment that cannot come.
  { ...PLACE, defaults: { status: "paying" }, pay: true, requirePayments: "on" },

  // ── delivery ─────────────────────────────────────────────────────────────────
  // Where the kitchen drives, what it costs and how long it takes: open to everyone, as the menu is.
  {
    table: "delivery_areas",
    methods: ["GET"],
    select: ["id", "name", "postcodes", "fee", "free_from", "least", "minutes", "position"],
    filters: [{ column: "active", op: "eq", value: true }],
  },
  DELIVER,
  { ...DELIVER, defaults: { way: "delivery", status: "paying" }, pay: true, requirePayments: "on" },
  // A signed-in diner's own addresses: kept, used again and removed by them alone (a removal empties the row).
  {
    table: "customer_addresses",
    methods: ["GET", "POST", "PATCH"],
    level: "verified",
    claimedBy: { table: "customers", column: "customer_id" },
    select: ["id", ...ADDRESS, "created_at"],
    writable: [...ADDRESS, "kept"],
    // Kept is what a new one is: Adminium 0.4.29 refuses a row whose left-out column takes a value not named here.
    // One removed can't be brought back: only a kept one is written at all.
    writableValues: { kept: [true, false] },
    writableWhen: { kept: [true] },
    filters: [{ column: "kept", op: "eq", value: true }],
  },
];
