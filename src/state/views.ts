/** The app's screens by name — read by the runtime and by the build (`surface-nav.ts`), so nothing here touches the page. */

export type DinerView = "home" | "menu" | "cart" | "checkout" | "track" | "find" | "orders" | "large" | "giftCard" | "legal" | "page" | "gate" | "notfound" | "reviews" | "review";
export type KitchenView = "queue" | "slots" | "shelf" | "today" | "hours";

/** A screen with an address: the diner's views, and the kitchen's (its board, and its Skin tab). */
export type View = DinerView | "kitchen" | "skin";
