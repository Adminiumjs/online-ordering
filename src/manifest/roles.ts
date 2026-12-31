/**
 * Who may do what, enforced by Adminium on every read and write.
 *
 *   kitchen   the kitchen's own screens, never the dashboard. Reads the menu,
 *             the orders (with the diner's phone and email, to call them), the
 *             hours, closures and paused slots, and whether an order's ready
 *             text went (never to whom). Moves an order along, cancels it
 *             with a reason, hands it over with how it was paid; takes a phone
 *             order; pauses and reopens slots; switches dishes and options on
 *             and off and sets today's portions. Never the settings, the
 *             hours, the closures, the customers or the points program's rules;
 *   manager   everything: the dashboard section, the settings, the hours and
 *             closures, whether online orders are taken, the enquiries, the
 *             menu, the customers, the emails; giving back what a diner
 *             paid, online or at the counter; carrying the points program's
 *             rules over from Offers & gift cards; and reading and answering
 *             what diners text back. A payment and a refund are made, never
 *             changed or taken away: what is wrong is put right by the next.
 *
 * A one-person kitchen is simply the workspace's admin.
 *
 * The kitchen's screens show or hide a button by the role, but the grant and
 * the limits below are what refuse the write — a hidden button is not a lock.
 */
import { ADDRESS, DOOR_ASKED, HEARD, NEXT_ROUND } from "./delivery.ts";
import { PAGE_REFS } from "./pages.ts";
import { KITCHEN_CANCEL_CODES, MENU_TABLES, TABLE_REFS, TABLES } from "./tables.ts";

const grant = (table: string, ...actions: string[]) => actions.map((action) => `table:@${table}:${action}`);
const view = (page: string) => `page:@${page}:view`;
/** Seeing a table's personal columns (a diner's phone and email). */
const pii = (table: string) => `table:@${table}:read_pii`;

/** What the kitchen reads to run the day. */
const KITCHEN_READS = [...MENU_TABLES, "orders", "order_items", "order_item_modifiers", "payments", "payment_refunds", "settings", "hours", "closures", "slot_pauses", "points_rules", "delivery_areas"];

/**
 * What a desk role reads of the add-ons' own tables, column by column. A code
 * that is scanned or typed is looked up, and the look-up answers only what the
 * caller may read: a card's state, balance and expiry, never its code or its
 * holder. Nothing here is held while the add-on is away.
 */
const OFFERS_LOOK_UP = [
  { addOn: "offers", table: "gift_cards", actions: ["read"], limit: { readable: ["kind", "label", "status", "balance", "expires_on"] } },
  { addOn: "offers", table: "vouchers", actions: ["read"], limit: { readable: ["code_last4", "worth", "value", "what", "units", "public_name", "uses_left", "uses_total", "status", "expires_on"] } },
  { addOn: "offers", table: "codes", actions: ["read"], limit: { readable: ["offer_id", "active", "valid_until"] } },
];
/** The reductions of an order, as the dashboard's order page lists them: a manager's, never the kitchen screens'. */
const APPLIED_READ = { addOn: "offers", table: "applied", actions: ["read"], limit: { readable: ["source_table", "source_row", "source_line", "name", "kind", "amount", "typed", "at"] } };
/**
 * A guest's points beside their order, and the program's own rules for the order page (`points_rules`): read, never
 * changed. Who joins, swaps or leaves is the guest, on the order page.
 */
const POINTS_READ = [
  { addOn: "offers", table: "settings", actions: ["read"], limit: { readable: ["points_state", "points_by", "points_each", "points_from", "points_months", "points_warn_days", "points_terms"] } },
  { addOn: "offers", table: "points_members", actions: ["read", "read_pii"], limit: { readable: ["id", "name", "email", "state", "merged_into", "forgotten", "balance", "ever", "level_id"] } },
  { addOn: "offers", table: "points_levels", actions: ["read"], limit: { readable: ["id", "name", "from_points"] } },
];
const KITCHEN_ADD_ON_TABLES = [
  // What a dish is made of and how much is in, for the kitchen's own stock words.
  { addOn: "inventory", table: "items", actions: ["read"], limit: { readable: ["id", "name", "unit", "decimals", "active"] } },
  { addOn: "inventory", table: "stock_points", actions: ["read"], limit: { readable: ["id", "item_id", "place_id", "on_hand", "available", "low", "state"] } },
  ...OFFERS_LOOK_UP,
  ...POINTS_READ,
];

/**
 * What anybody reads of a gift card's payment: what it paid and kept, when,
 * by whom, and the card's last four. Never `card_code` — the whole code is
 * typed once, looked up by Adminium, and shown again by no screen.
 */
const PAYMENT_READS = TABLES.find((t) => t.ref === "payments")!.columns.map((c) => c.ref).filter((ref) => ref !== "card_code");

/** What a person writes of a refund: the payment, how much, back to a card, online or at the counter, why. Never where it stands, nor "automatically". */
const REFUND_WRITTEN = ["payment_id", "order_id", "client_key", "method", "amount", "reason"];

/** What a person types of an order's line, as in 0.2.3: never what was taken off it, nor what Adminium adds up. */
const LINE_TYPED = ["order_id", "position", "menu_item_id", "qty", "note", "name", "unit_price"];

/**
 * What an add-on's answer fills on an order, and how its prices were read when it was made (the settings' answer,
 * kept with it): nobody's to write, whatever their role.
 */
const DECIDED_ON_ORDERS: ReadonlySet<string> = new Set([
  "discount",
  "due",
  "rest_left",
  "customer_proved",
  "vat_in_prices",
  // how the order was made, when it could first be asked, what its review is about, and when it was
  // reviewed are Adminium's alone, so staff can't clear a stamp and ask (or review) an order twice. (`review_ask`, a
  // formula, no role writes anyway.)
  "channel",
  "review_ask_from",
  "venue_id",
  "reviewed_at",
  // whether points are kept, and the rate the order page showed when it was made.
  "points_on",
  "points_rated",
  "points_each",
  "points_by",
  "points_from",
  // what an area said when the order was made, what the driver takes at the door, and what Deliveries says of the stop.
  "area_name",
  "area_on",
  "area_fee",
  "area_free_from",
  "area_least",
  "way_minutes",
  "fee_taxed",
  "door_way",
  "over_on",
  ...HEARD,
]);

/** Said by staff when they make an order, and only then: that they told the diner about the review e-mail. */
export const SAID_AT_SALE: readonly string[] = ["told_reviews"];
/**
 * The legal texts the diner was shown, and when they accepted them: Adminium's, written once as the order is made
 * (`tables.ts`), never a person's to type.
 */
export const KEPT_AS_MADE: Readonly<Record<string, readonly string[]>> = { orders: ["legal_version", "terms_accepted_at", "legal_assumed"] };
/**
 * What only the diner gives, on their own order: the tick for the kitchen's news, the box for the ready
 * text, and "Don't ask me to review this order". No role writes any of them on their behalf.
 */
export const DINERS_OWN: Readonly<Record<string, readonly string[]>> = { orders: ["opt_in", "texts_ok", "no_review_request"] };

/**
 * What the board reads of the outbox: whether an order's ready text went, and why not. Never who it went to,
 * nor the diner it is linked to — only the order, and Adminium's fixed sentence, which holds no number.
 */
export const KITCHEN_MESSAGE_READS = ["id", "kind", "status", "order_id", "due", "sent_at", "error", "skip_reason", "text_reason"];
/** What Adminium writes as an order is made and as it moves: its number, when, and by whom. The day of a sale and the rate of its points go by it. */
const STAMPED = ["stamp", "sequence", "format"];
/** Every column of an order a manager writes: never one Adminium works out or stamps, Offers & gift cards decides, or the diner gives. */
const MANAGER_ORDERS = TABLES.find((t) => t.ref === "orders")!
  .columns.filter((c) => c.ref !== "id" && !DECIDED_ON_ORDERS.has(c.ref) && !KEPT_AS_MADE["orders"]!.includes(c.ref) && !DINERS_OWN["orders"]!.includes(c.ref) && c.rules?.["rollup"] === undefined && c.rules?.["formula"] === undefined && !STAMPED.some((rule) => c.rules?.[rule] !== undefined))
  .map((c) => c.ref);

/**
 * Forms & surveys' reviews of the kitchen, for its Reviews tab: a manager reads them and their totals, publishes,
 * hides with a reason and replies. No app role deletes one: Adminium's Super Admin and Admin do, with a reason.
 */
const REVIEWS = [
  { addOn: "forms", table: "reviews", actions: ["read", "update"], limit: { writable: ["state", "hide_reason", "reply"] } },
  { addOn: "forms", table: "review_totals", actions: ["read"] },
];

export const ROLES = [
  {
    key: "kitchen",
    name: "Kitchen",
    screensOnly: true,
    permissions: [
      "app:@:staff",
      ...KITCHEN_READS.flatMap((table) => grant(table, "read")),
      pii("orders"),
      // The ready text's outcome on the board ("Text sent", "Not sent: no number"…).
      ...grant("messages", "read"),
      // A phone order: the order with its lines and options, in one write.
      ...grant("orders", "create", "update"),
      ...grant("order_items", "create"),
      ...grant("order_item_modifiers", "create"),
      // Another gift card at the counter: its own save, never a line of the hand-over.
      ...grant("payments", "create"),
      ...grant("slot_pauses", "create", "update"),
      ...grant("menu_items", "update"),
      ...grant("modifiers", "update"),
    ],
    limits: {
      orders: {
        // An address is put right while the food is not there yet (the column's own rule says until when), and the board asks for the next round as the food is ready.
        writable: ["status", "cancel_code", "cancel_dish", "cancel_note", "paid_method", "rest_paid_by", NEXT_ROUND, DOOR_ASKED, ...ADDRESS],
        writableValues: {
          // Forward, and back one step (the Undo) — never back from a hand-over.
          status: ["placed", "confirmed", "preparing", "ready", "on_way", "picked_up", "delivered", "cancelled", "not_collected"],
          cancel_code: KITCHEN_CANCEL_CODES,
        },
        // A phone order is what the kitchen makes, and all it makes: who it is for, when, a note — never a customer, a
        // link's code or how it was paid. That it is a phone order is Adminium's to stamp, never sent.
        // …and where it is brought to, when it is.
        creatable: ["name", "phone", "email", "note", "pickup_at", "way", "area_id", "deliver_at", ...ADDRESS],
      },
      // A line of a phone order: what a person says of it. What a code or an offer takes off a line is Adminium's
      // to write, also while Offers & gift cards is away and its rule is not there to refuse it.
      order_items: { creatable: LINE_TYPED },
      menu_items: { writable: ["available", "stock_today", "stock_on"] },
      modifiers: { writable: ["available"] },
      // The card's code and the order it pays, and Adminium's own time of it: what the card gives is never the kitchen's to type.
      payments: { readable: PAYMENT_READS, creatable: ["order_id", "card_code", "client_key", "paid_at"] },
      messages: { readable: KITCHEN_MESSAGE_READS },
    },
    tables: KITCHEN_ADD_ON_TABLES,
  },
  {
    key: "manager",
    name: "Manager",
    permissions: [
      "app:@:staff",
      ...TABLE_REFS.flatMap((table) =>
        // The emails are the kitchen's record of what was sent: nobody deletes from it. Nor from its record of money: a
        // payment is made and stays as it was, and of a refund only its reason is put right.
        table === "messages" || table === "payment_refunds" ? grant(table, "read", "create", "update") : table === "payments" ? grant(table, "read", "create") : grant(table, "read", "create", "update", "delete"),
      ),
      ...PAGE_REFS.flatMap((page) => [view(page), `page:@${page}:edit`]),
      ...["orders", "customers", "customer_addresses", "enquiries", "messages"].map(pii),
      // Gives back what diners paid online for the kitchen's own orders (the install review shows it, and may untick it).
      "payments:@:refund",
      // Reads and answers what diners text back to the kitchen's texts, on Adminium's Texts page.
      "texts:@:read",
      "texts:@:reply",
      // The kitchen's own legal texts and business in Adminium's Studio: this install's, never another's.
      "legal:@:edit",
    ],
    limits: {
      // "Cancelled by the customer" and "not ready by closing" are the diner's and the clock's to give, never a person's here.
      orders: {
        // Every column a person writes: never one Adminium works out, or Offers & gift cards decides.
        // …nor the diner's own tick, on an order the manager changes or makes.
        // …and "told them about the review e-mail" is said as the order is made, never changed after.
        writable: MANAGER_ORDERS.filter((c) => !SAID_AT_SALE.includes(c)),
        creatable: MANAGER_ORDERS,
        writableValues: { cancel_code: KITCHEN_CANCEL_CODES },
      },
      order_items: { creatable: LINE_TYPED, writable: LINE_TYPED },
      // A gift card's whole code is typed and never read back, by a manager either.
      // …and what a card gives is Adminium's to say: a payment is made with the order, the code and the time, nothing else.
      payments: { readable: PAYMENT_READS, creatable: ["order_id", "card_code", "client_key", "paid_at"] },
      // A refund says what it gives back, of which payment, how and why: where it stands is Adminium's to write.
      payment_refunds: { creatable: REFUND_WRITTEN, writable: ["reason"] },
    },
    tables: [APPLIED_READ, ...REVIEWS, ...KITCHEN_ADD_ON_TABLES],
  },
];
