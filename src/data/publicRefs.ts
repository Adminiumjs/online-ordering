/**
 * The public API's names for the order page's entries.
 *
 * Adminium names each entry of the manifest's `publicAccess` when it installs
 * the app: the table's real name, a suffix for what the entry is (`_claimed`
 * for a sign-in or a link's own row, `_verified` for a signed-in diner's rows,
 * `_availability` for what is still free, none for a plain read), and a
 * counter (`_2`, `_3` …) for the second entry of the same name, counted across
 * both keys in the manifest's order. The table's real name is the one the
 * server sends in `surface-config.json` (`orders` → `ordering_orders`).
 *
 * The suffixes below are the manifest's, worked out once and held by
 * `publicRefs.test.ts` against the manifest's own entries: an entry added or
 * moved fails that test before it can send a page to the wrong ref.
 */

/** Each entry the order page calls: the table, and its suffix. */
export const PUBLIC_REFS = {
  // The customer key: the kitchen, its menu and its hours.
  settings: ["settings", ""],
  categories: ["menu_categories", ""],
  dishes: ["menu_items", ""],
  groups: ["modifier_groups", ""],
  options: ["modifiers", ""],
  hours: ["hours", ""],
  closures: ["closures", ""],
  pointsRules: ["points_rules", ""],
  // What is still free: a pickup slot, a dish's portions.
  slots: ["orders", "_availability"],
  portions: ["order_items", "_availability"],
  // Whether a dish's ingredients are in (Inventory's words; answered only while Inventory is in use).
  stock: ["menu_items", "_availability"],
  // Placing an order with its lines and options, priced by Adminium; a large-order enquiry.
  place: ["orders", "_verified_2"],
  // The same order placed to pay now: made waiting for its payment, the link to pay it in the reply.
  placeToPay: ["orders", "_verified_3"],
  enquire: ["enquiries", ""],
  // A signed-in diner: their account and their own orders.
  account: ["customers", "_claimed"],
  myOrders: ["orders", "_verified"],
  myLines: ["order_items", "_verified"],
  myOptions: ["order_item_modifiers", "_verified"],
  myPayments: ["payments", "_verified"],
  // The `link` key: the one order its own link opens.
  linkOrder: ["orders", "_claimed"],
  linkLines: ["order_items", "_verified_2"],
  linkOptions: ["order_item_modifiers", "_verified_2"],
  linkPayments: ["payments", "_verified_2"],
  // Where the kitchen drives, with what each area costs; the same order to be brought there; a signed-in diner's addresses.
  areas: ["delivery_areas", ""],
  deliver: ["orders", "_verified_4"],
  deliverToPay: ["orders", "_verified_5"],
  addresses: ["customer_addresses", "_verified"],
} as const satisfies Record<string, readonly [string, string]>;

/**
 * Forms & surveys' own entries on the order page's key, while it keeps reviews for the app: the kitchen's published
 * reviews and their totals. The add-on names them, whatever the app's tables are called.
 */
export const REVIEW_REFS = { reviews: "forms_reviews", totals: "forms_review_totals" } as const;

/**
 * Offers & gift cards' entries on the order page's key for a guest's points: the rewards and levels anyone may see, the
 * signed-in guest's own balance, months, entries and vouchers, and what they do (join, swap, undo, leave).
 */
export const POINTS_REFS = {
  rewards: "offers_points_rewards",
  levels: "offers_points_levels",
  // The program itself, from the Offers that shows it to a page.
  settings: "offers_settings",
  member: "offers_points_members_verified",
  lots: "offers_points_lots_verified",
  entries: "offers_points_entries_verified",
  vouchers: "offers_vouchers_verified",
  act: "offers_points_actions_verified",
} as const;

export type RefName = keyof typeof PUBLIC_REFS;
export type Refs = Record<RefName, string>;

/** The app's key, which names its tables when the server does not say (`ordering_orders`). */
const APP_KEY = "ordering";

/** Every ref by its real name, from the server's table names. */
export function publicRefs(tables: Readonly<Record<string, string>> = {}): Refs {
  const out = {} as Refs;
  for (const [name, [table, suffix]] of Object.entries(PUBLIC_REFS) as [RefName, readonly [string, string]][]) {
    out[name] = `${tables[table] ?? `${APP_KEY}_${table}`}${suffix}`;
  }
  return out;
}
