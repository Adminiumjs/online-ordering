/**
 * What the order page tells Adminium for the owner's Visitors tab (Adminium 0.3.98): the screen the diner is shown, by
 * the name the manifest's customer `routes` give it, and a look at one dish, by reading its row.
 *
 * Once a change, never a render: each is an effect keyed on a plain value (the screen's name and which page, the
 * dish's id), never on a function. Nothing is sent before the menu is first read (a menu read again leaves the screen
 * as it was), for the gate, or for an address that names nothing. Adminium decides whether any of it is counted, and asks the diner first where the owner said so; the page
 * keeps no consent of its own.
 */
import { useEffect } from "react";

import { sources } from "../data/sources.ts";
import { useDiner } from "../state/diner.ts";
import { useUi, type DinerView } from "../state/ui.ts";

/** Each screen by its name in the manifest's customer `routes`; null: not counted (the gate, the not-found page). */
export const SCREENS: Readonly<Record<DinerView, string | null>> = {
  home: "home",
  menu: "menu",
  cart: "cart",
  checkout: "checkout",
  track: "track",
  find: "find",
  orders: "orders",
  large: "large",
  giftCard: "giftCard",
  legal: "legal",
  page: "page",
  gate: null,
  notfound: null,
  reviews: "reviews",
  review: "review",
};

/** The screen drawn now and which page it shows (`page\nour-story`); null before the menu is first read, or for no screen. */
export function shownScreen(view: DinerView, page: string | null, read: boolean): string | null {
  if (!read) return null;
  const name = SCREENS[view];
  if (name === null) return null;
  return view === "legal" || view === "page" ? `${name}\n${page ?? ""}` : name;
}

/** Tell Adminium each screen the diner is shown (the drawn one: the gate in its place), and each dish they open. */
export function useCountedVisits(view: DinerView): void {
  const page = useUi((s) => s.page);
  const shown = useDiner((s) => shownScreen(view, page, s.data !== null));
  // The dish whose sheet is open, by its id; null while none is, or for an id the menu has not.
  const dish = useDiner((s) => (s.sheet === null || s.data?.menu.dish(s.sheet.dishId) === undefined ? null : s.sheet.dishId));
  useEffect(() => {
    if (shown !== null) sources().diner.seen?.(shown.split("\n")[0]!);
  }, [shown]);
  useEffect(() => {
    if (dish !== null) sources().diner.looked?.(dish);
  }, [dish]);
}
