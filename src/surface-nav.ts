/**
 * This app's screens, as data — the ONE declaration two build outputs and one
 * runtime all read: `App.tsx` (which components a build renders), the kit's URL sync
 * (which path selects which screen) and `surface.json` (which sections
 * Adminium's sidebar offers).
 *
 * Icons are lucide NAMES in kebab-case, never imported components: this module
 * is read by the Vite config to emit `surface.json`.
 */

import type { View } from "./state/views.ts";
import type { MessageKey } from "./i18n/messages/index.ts";
import type { SurfaceNavEntry, SurfaceParamEntry } from "@adminiumjs/app-kit/url";

export const APP_KEY = "ordering";

/** The sidebar section heading when this app is blended into Adminium. */
export const APP_LABEL_KEY: MessageKey = "shell.brand";

type Entry = SurfaceNavEntry<View> & { labelKey: MessageKey };

/**
 * The NAVIGABLE screens. The diner's come first: a build that carries both
 * sides reads the empty path as the order page's Home.
 *
 * An order's own link lands on `o` with its code in the fragment, and an
 * emailed sign-in link on `c` — the same screen as `orders`, which it signs in
 * to (`orders` is listed first, so that is the address the screen shows after).
 *
 * The kitchen side has one address for its board; its tabs are the screen's
 * own, but the Skin tab (a manager's) has an address of its own, `skin`, so
 * Adminium's sidebar can offer it.
 */
export const SURFACE_NAV = [
  { id: "home", path: "", view: "home", side: "customer", labelKey: "shell.nav.home" },
  { id: "menu", path: "menu", view: "menu", side: "customer", labelKey: "shell.nav.menu" },
  { id: "cart", path: "cart", view: "cart", side: "customer", labelKey: "shell.footer.cart" },
  { id: "checkout", path: "checkout", view: "checkout", side: "customer", labelKey: "co.title" },
  { id: "track", path: "o", view: "track", side: "customer", labelKey: "shell.nav.track" },
  { id: "find", path: "find", view: "find", side: "customer", labelKey: "find.title" },
  { id: "orders", path: "orders", view: "orders", side: "customer", labelKey: "shell.nav.orders" },
  { id: "signin", path: "c", view: "orders", side: "customer", labelKey: "shell.nav.orders" },
  { id: "large", path: "large", view: "large", side: "customer", labelKey: "shell.nav.large" },
  // A gift card's balance: where Offers & gift cards' own email sends its holder (the manifest's `giftCard` route).
  { id: "giftCard", path: "gift-card", view: "giftCard", side: "customer", labelKey: "card.title" },
  // Every published review of the kitchen, and the page a review e-mail's link opens (`/review#<code>`).
  { id: "reviews", path: "reviews", view: "reviews", side: "customer", labelKey: "rv.page.title" },
  { id: "review", path: "review", view: "review", side: "customer", labelKey: "rv.form.title" },
  { id: "kitchen", path: "", view: "kitchen", side: "staff", icon: "chef-hat", labelKey: "shell.kitchen" },
  // What diners see of the order page: its skin and the owner's theme over it, the kitchen screen's Skin tab. A
  // manager's (owner 2026-12-04): Adminium 0.3.89 offers the row only to who may write the settings; the screen says
  // so to anyone who opens it by its address.
  { id: "skin", path: "skin", view: "skin", side: "staff", icon: "palette", labelKey: "kskin.tab", requires: "table:@settings:update" },
] as const satisfies readonly Entry[];

/** A page's address after `/pages/`: the Landing pages' slug rule (the skin kit's `PAGE_ADDRESS_RE`). */
export const PAGE_ADDRESS = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

/** A legal page's address after `legal/` (`state/legal.ts`'s pages). */
export const LEGAL_PAGE = /^(?:legal-notice|terms|privacy)$/;

/** Where the order page shows pages (a Landing page the owner made, a skin's own): the skin contract names it. */
export const PAGES_PREFIX = "pages";

/**
 * The screens a path with ONE parameter reaches, with no sidebar row:
 * `pages/<address>` and the legal pages at `legal/<page>`. The order page
 * routes by state, so the address is the screen's own value (`page` in the
 * page's state), kept in the URL and read back on a reload. A page of the
 * kitchen's (`diner/OwnerPage.tsx`): a live Landing page, or the worn skin
 * package's own; any other address is the not-found page.
 */
export const SURFACE_PARAMS = [
  { id: "page", path: PAGES_PREFIX, view: "page", side: "customer", rest: PAGE_ADDRESS },
  // The kitchen's legal texts: `legal/legal-notice`, `legal/terms`, `legal/privacy` (a page is linked once it is written).
  { id: "legal", path: "legal", view: "legal", side: "customer", rest: LEGAL_PAGE },
] as const satisfies readonly SurfaceParamEntry<View>[];

/**
 * The kitchen's own modules, which the order page's build must not carry: its
 * screens, its state and its door into Adminium (the staff session). The
 * surface gate reads this list and looks for each in the customer bundle's
 * source maps.
 */
/**
 * Where the sample's fiction lives (Juniper Kitchen's Tuesday): the surface gate fingerprints it
 * and looks for it in both hosted bundles, which must carry none of it.
 */
export const SURFACE_DEMO_DATA = "src/sample/juniper.ts";

export const SURFACE_STAFF_ONLY = [
  "src/screens/Kitchen.tsx",
  "src/kitchen/KitchenApp.tsx",
  "src/kitchen/Board.tsx",
  "src/kitchen/Phone.tsx",
  "src/kitchen/Hours.tsx",
  "src/kitchen/Skin.tsx",
  "src/kitchen/Reviews.tsx",
  "src/state/kitchen.ts",
  "src/data/adminiumKitchen.ts",
  // The kitchen door into Adminium: the session transport, from the kit.
  "node_modules/@adminiumjs/app-kit/dist/staff/session.js",
] as const;

/**
 * Screens a side renders without an address of their own: the not-found
 * page, and the customer surface's gate (`app/gate.ts`), drawn at whatever
 * address a visitor it keeps out asked for.
 */
export const SURFACE_EXTRAS = {
  staff: ["notfound"],
  customer: ["notfound", "gate"],
} as const satisfies Record<"staff" | "customer", readonly View[]>;

/**
 * Every screen the order page's router reaches: each path's, each parameter
 * path's, and the ones no path names. The skin contract's screens are held to
 * this list (`diner/skin/contract.test.ts`), never to the manifest's routes.
 */
export const DINER_VIEWS: readonly View[] = [
  ...new Set<View>([
    ...SURFACE_NAV.filter((e) => e.side === "customer").map((e) => e.view),
    ...SURFACE_PARAMS.filter((e) => e.side === "customer").map((e) => e.view),
    ...SURFACE_EXTRAS.customer,
  ]),
];

export type StaffView =
  | Extract<(typeof SURFACE_NAV)[number], { side: "staff" }>["view"]
  | (typeof SURFACE_EXTRAS)["staff"][number];

export type CustomerView =
  | Extract<(typeof SURFACE_NAV)[number], { side: "customer" }>["view"]
  | Extract<(typeof SURFACE_PARAMS)[number], { side: "customer" }>["view"]
  | (typeof SURFACE_EXTRAS)["customer"][number];
