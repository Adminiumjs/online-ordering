/**
 * THE ORDER PAGE'S SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * The order page's chrome, its home page and a dish's card are cut into
 * slots a look may draw: the header, the footer, the home page's hero, its
 * strip of three cards (today, how pick-up works, where the kitchen is), the
 * featured dishes, the menu's sections, the week's hours and how to find the
 * kitchen, and a dish's card (the home page's featured and the menu's list).
 * Each slot is given exactly the props below and nothing else, so a skin sees
 * what the page chooses to show and never the kitchen's rows behind it. The
 * kitchen's own look (`kitchen.tsx`) is the built-in drawing of each, from the
 * same props. The contract as data (`public/skin-contract.json`) says the
 * same, and `contract.test.ts` holds the two together.
 *
 * What is never a slot, whatever the look:
 *   - the order button ("Order and pay"), the amount and the lines above it
 *     (the no-withdrawal line, the guarantee box), and every figure on a
 *     rules screen;
 *   - the legal band (the legal pages' links, after the footer: none until
 *     the legal wiring; the footer's `legal` is read-only, a skin may repeat
 *     them, never replace them);
 *   - anything on a rules screen (a dish's sheet, the cart, checkout, an
 *     order, finding an order, the diner's orders, large orders, the gift
 *     card): only the header and the footer draw there;
 *   - the menu page's own parts (its title, the sections' tabs, the empty and
 *     loading states): the page's, restyled through tokens; its dish cards are
 *     the `dish.card` slot.
 *
 * The announcement (contract 1.2): one line of the owner's words and a link,
 * drawn above the header on every screen; not a rules slot, so a skin
 * package's drawing of it shows on a free screen only (the page's own on a
 * rules screen). The footer's own contact lines (in place of the © line) and
 * links elsewhere came with it, optional, so a 1.0 or 1.1 skin fits 1.2.
 *
 * Prop kinds, as the kit names them (`@adminiumjs/skin-kit`'s `Image`,
 * `Figure`, `Link`), and as the contract writes them:
 *   text    plain words, the page's or the kitchen's
 *   figure  words drawn in the app's mono face: a price, a time, a count
 *   bool    a yes or a no a look may ask with `when` (a dish marked popular)
 *   enum    one of a few words (where a dish's card is)
 *   image   `{ url, alt } | null`, only ever drawn through `src`
 *   route   a route id of the page's (`routes.ts`: `menu`, `dish:<id>`)
 *   target  a link the owner typed: a route id, or an `https:` or `mailto:`
 *           address the theme layer checked (`../../app/theme.ts`)
 *   icon    one of the page's own icons (`../../components/Icon.tsx`), never
 *           another name
 * A slot's own words come as `t`, each already in the diner's language. The
 * kit has no kind for a bare number: how many dishes a section holds is a
 * figure ("6").
 *
 * KITCHEN ONLY (`KITCHEN_ONLY`): a dish's or a section's own hue (0–359, the
 * kitchen's data) is given to the kitchen's own drawing, which paints its
 * tile from it, and is in no contract: the kit has no kind that holds a
 * colour or a number, and a skin draws its own pictures (a dish's `photo`).
 * Where a dish's card stands (`where`: the featured dishes or the menu's list)
 * is the kitchen's too: a reusable slot is given its item alone.
 */
import type { Figure, Image, Link as KitLink } from "@adminiumjs/skin-kit";

import type { IconName } from "../../components/Icon.tsx";
import type { RouteId } from "./routes.ts";

export type { Figure, Image };
export type Link = KitLink<RouteId>;

/** A slot's own words, each in the diner's language. */
type Words<K extends string> = { readonly [k in K]: string };
type NoWords = { readonly [k in never]: string };

/** The kitchen as its chrome shows it. */
export type Brand = {
  /** The kitchen's name (its settings). */
  name: string;
  /**
   * The kitchen's logo; null while it has none (the kitchen draws its initial on the accent). Null on every install
   * today: Adminium serves at most four pictures on the settings row, and the kitchen's four photos take them.
   */
  logo: Image;
  /** The line under its name; null while it has none. */
  tagline: string | null;
};

/** A link the owner typed (the announcement, the footer's links elsewhere): a route id of the page's, or a checked address. */
export type Target = { label: string; to: string };

/** One day, or a run of days with the same hours, as the week shows it. */
export type HoursRow = {
  /** The day or days ("Monday", "Monday – Thursday"). */
  days: string;
  /** Their hours ("11:30 AM – 9:00 PM"), the word for closed, or why today is closed. */
  hours: string;
  /** Whether `hours` is drawn as a figure (the week's own hours) or as words (today closed for a reason). */
  figure: boolean;
  /** Whether today is one of them. */
  today: boolean;
};

/** One dish as its card shows it. */
export type DishItem = {
  name: string;
  /** Its sheet: `dish:<id>`. */
  to: RouteId;
  /** Its price, a figure ("$12.50", "from $15.50"). */
  price: Figure;
  /** The kitchen's words about it. */
  desc: string;
  /** Its own hue (0–359), the kitchen's data: the kitchen paints its tile from it (kitchen only). */
  hue: number;
  /** Its icon (the page's own): the kitchen draws it on its tile. */
  icon: IconName | null;
  /** Its photo; null while it has none. */
  photo: Image;
  /** Its tags ("Vegetarian", "Spicy"), each with its key and what it means. */
  tags: { key: string; label: string; tip: string }[];
  /** "2 left today", while few are left; null otherwise. */
  left: string | null;
  /** The words on it when it is sold out for the day ("Sold out today"); null while it can be ordered. */
  soldOut: string | null;
  /** Whether it is built from choices ("Build it"). */
  build: boolean;
  /** Whether the kitchen marks it popular (its data). */
  popular: boolean;
  /** What a reader hears for the card ("Bowl, $12.50"). */
  aria: string;
};

/** The page's own controls a slot may place (`hosts.tsx`). */
export const HOSTS = ["nav", "menu", "open", "theme", "cart", "language", "vat"] as const;
export type HostId = (typeof HOSTS)[number];

export type SlotProps = {
  /** The owner's one line (contract 1.2): its words, and a link to one of the page's routes or a checked address. */
  announcement: { text: string; link: Target | null; t: Words<"label"> };
  header: { brand: Brand; t: NoWords };
  footer: {
    brand: Brand;
    /** The kitchen's own words about itself; null while it has none. */
    about: string | null;
    /** The Order column: the menu, the cart, the diner's orders, following one, the gift card's balance (while gift cards are taken). */
    order: Link[];
    /** The kitchen's column: its hours, finding it, large orders. */
    kitchen: Link[];
    /** The week's hours, for a look that repeats them. */
    hours: HoursRow[];
    /** The © line. */
    line: string;
    /** The legal pages' links, read-only: a skin may repeat them, never replace them. */
    legal: Link[];
    /** The owner's own contact lines (contract 1.2), drawn in place of the © line where set; empty while none. */
    lines: string[];
    /** The owner's pages elsewhere (contract 1.2): a network's name and its `https:` address. */
    social: Target[];
    t: Words<"order" | "pickupOnly">;
  };
  "home.hero": {
    /** Open (or opening later today), or closed for the day. */
    open: boolean;
    /** The small label above ("Order ahead, skip the line", "Closed tonight"). */
    eyebrow: string;
    title: string;
    /** The words under the title. */
    text: string;
    /** Whether the title and the text are the kitchen's own words (each keeps its own direction). */
    own: { title: boolean; text: boolean };
    /** The two presses: what to do first, and the other way in. */
    first: Link | null;
    second: Link;
    /** The badge on the picture: its label and its figure (the next pick-up time, the hour it opens, the phone), and whether the figure is a phone number (kept left to right); null for none. */
    badge: { label: string; value: Figure; phone: boolean } | null;
    /** A few short facts under the presses (open hero only). */
    facts: { icon: IconName; label: string }[];
    /** When closed: the next day's card (its label, its hours, the first pick-up), or null. */
    next: { label: string; hours: Figure; first: string } | null;
    picture: Image;
    t: NoWords;
  };
  "home.strip": {
    /** Today's card: the date in words, the hours (a figure, or the words for closed), the pick-up rule, a phone while orders are off. */
    today: { label: string; hours: Figure; rule: string; phone: Figure | null };
    /** Where the kitchen is: its street, its area, its street photo. */
    place: { street: string; area: string | null; picture: Image };
    /** How pick-up works, step by step, and the press that starts. */
    steps: string[];
    start: Link;
    t: Words<"how" | "findUs">;
  };
  "home.featured": {
    items: DishItem[];
    all: Link;
    t: Words<"title" | "sub">;
  };
  "home.categories": {
    /** Each section: its name, its place in the menu, how many dishes it holds (digits, and in words), its icon, and its own hue (kitchen only). */
    items: { name: string; to: RouteId; count: Figure; countLine: Figure; hue: number; icon: IconName | null }[];
    t: Words<"title">;
  };
  "home.hours": {
    rows: HoursRow[];
    /** The week in words ("Open every day.") and the pick-up rule. */
    intro: string;
    rule: string;
    phone: Figure | null;
    /** "All times are Riverside time." while the reader is elsewhere; null otherwise. */
    zone: string | null;
    t: Words<"title" | "today">;
  };
  "home.findus": {
    directions: string | null;
    address: string | null;
    openLine: string | null;
    phone: Figure | null;
    picture: Image;
    t: Words<"title">;
  };
  "dish.card": {
    item: DishItem;
    /** Where the card is: the home page's featured dishes, or the menu's list. */
    where: "featured" | "menu";
    t: NoWords;
  };
};

export type SlotId = keyof SlotProps;

type PropName<K extends SlotId> = Exclude<keyof SlotProps[K], "t">;

/** Each slot's props by name, as the contract lists them (`contract.test.ts` holds the two together). */
export const SLOT_PROPS = {
  announcement: ["text", "link"],
  header: ["brand"],
  footer: ["brand", "about", "order", "kitchen", "hours", "line", "legal", "lines", "social"],
  "home.hero": ["open", "eyebrow", "title", "text", "own", "first", "second", "badge", "facts", "next", "picture"],
  "home.strip": ["today", "place", "steps", "start"],
  "home.featured": ["items", "all"],
  "home.categories": ["items"],
  "home.hours": ["rows", "intro", "rule", "phone", "zone"],
  "home.findus": ["directions", "address", "openLine", "phone", "picture"],
  "dish.card": ["item", "where"],
} as const satisfies { readonly [K in SlotId]: readonly PropName<K>[] };

// Every prop of each slot is in its list: a prop added to a type and not to the list fails to build.
type Unlisted = { [K in SlotId]: Exclude<PropName<K>, (typeof SLOT_PROPS)[K][number]> }[SlotId];
export const SLOT_PROPS_COMPLETE: [Unlisted] extends [never] ? true : never = true;

/** What the page hands a slot: its props, without its words (the slot adds them). */
export type SlotInput<K extends SlotId> = Omit<SlotProps[K], "t">;

/** The hosts each slot may place; the kitchen's own look places the ones it always drew. */
export const SLOT_HOSTS: { readonly [K in SlotId]: readonly HostId[] } = {
  announcement: [],
  header: ["nav", "menu", "open", "theme", "cart"],
  footer: ["language", "theme"],
  "home.hero": [],
  "home.strip": ["open"],
  "home.featured": ["vat"],
  "home.categories": [],
  "home.hours": [],
  "home.findus": [],
  "dish.card": [],
};

/**
 * The hosts a slot must place, each group by one of its hosts: the header the
 * nav or the phone menu's button (the way to the menu, the hours, finding the
 * kitchen and the diner's orders), the theme switch and the cart (the only way
 * to the cart's drawer); the footer the language menu, which is nowhere else;
 * the featured dishes the VAT line (EU mode: their prices include VAT, V13),
 * drawn as off where the EU parts don't show.
 */
export const REQUIRED_HOSTS: { readonly [K in SlotId]?: readonly (readonly HostId[])[] } = {
  header: [["nav", "menu"], ["theme"], ["cart"]],
  footer: [["language"]],
  "home.featured": [["vat"]],
};

/** The hosts the page may draw as off: the VAT line outside EU mode. An off host still stands for its group. */
export const OFF_HOSTS: readonly HostId[] = ["vat"];

/** What only the kitchen's own drawing is given, by slot and by the path of the prop: in no contract. */
export const KITCHEN_ONLY: readonly string[] = ["home.featured.items[].hue", "home.categories.items[].hue", "dish.card.item.hue", "dish.card.where"];

/** The reusable slot: a dish's card, which the featured dishes may draw for each dish. */
export const REUSABLE: readonly SlotId[] = ["dish.card"];

/** The only slots a rules screen draws: its header and its footer. */
export const RULES_SLOTS: readonly SlotId[] = ["header", "footer"];

/** The free diner screens, where every slot may draw; every other diner screen is a rules screen (the header and footer only). */
export const FREE_DINER_VIEWS = ["home", "menu", "page", "notfound"] as const;

/**
 * A view's name as the contract writes screens: kebab-case (`giftCard` →
 * `gift-card`), and the not-found screen (`notfound`) as `not-found`.
 */
export const screenName = (view: string): string => (view === "notfound" ? "not-found" : view.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
