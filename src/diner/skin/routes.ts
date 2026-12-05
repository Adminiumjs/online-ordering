/**
 * THE ORDER PAGE'S ROUTE IDS: where a slot's link may go.
 *
 * A skin's link names a route id, never an address: the page follows it with
 * its own navigation (`follow`), so a skin can send a diner to the menu, a
 * section of it or a dish, but nowhere the page does not go. The page routes
 * by state (`goDiner(view)`); these are the diner's screens a link may open,
 * the home page's two sections (`hours`, `find-us`), ordering ahead for
 * tomorrow (`preorder`), and two parametrised kinds: a menu section
 * (`menu:<id>`) and a dish's sheet (`dish:<id>`). From contract 1.1 the
 * kitchen's legal pages too (`legal-notice`, `terms`, `privacy`): a page the
 * kitchen has not written is never linked, by the page or a skin.
 */
import { choosePickDay, openSheet } from "../../state/diner.ts";
import { lastLink, openTrack, useTrack } from "../../state/track.ts";
import { openLegal } from "../../state/legal.ts";
import { goDiner, useUi } from "../../state/ui.ts";

/** Scrolls to a section of Home, from any view. */
export function toSection(id: "jn-hours" | "jn-findus"): void {
  const go = () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  if (useUi.getState().dinerView !== "home") {
    goDiner("home");
    setTimeout(go, 90);
  } else {
    useUi.setState({ mobileMenu: false });
    setTimeout(go, 20);
  }
}

/** "Track an order": this device's last order, or Find my order. */
export function trackAnOrder(): void {
  const link = lastLink();
  if (link !== null) {
    window.location.hash = link;
    goDiner("track");
    if (useTrack.getState().token !== link || useTrack.getState().state !== "ok") void openTrack(link);
  } else goDiner("find");
}

export const ROUTES = ["home", "menu", "cart", "orders", "track", "large", "gift-card", "hours", "find-us", "preorder", "legal-notice", "terms", "privacy"] as const;
export type Route = (typeof ROUTES)[number];
/** A section of the menu, and a dish's sheet. */
export const MENU_PREFIX = "menu:";
export const DISH_PREFIX = "dish:";
export type RouteId = Route | `menu:${string}` | `dish:${string}`;

/** A row's id as a route carries it: whole digits only. */
const idOf = (s: string): number | null => (/^\d{1,15}$/.test(s) ? Number(s) : null);

/** What following a route id does; null for no route of the page's. */
export function routeOf(to: string): (() => void) | null {
  if (to.startsWith(MENU_PREFIX)) {
    const id = idOf(to.slice(MENU_PREFIX.length));
    return id === null ? null : () => goDiner("menu", { category: id });
  }
  if (to.startsWith(DISH_PREFIX)) {
    const id = idOf(to.slice(DISH_PREFIX.length));
    return id === null ? null : () => openSheet(id);
  }
  switch (to) {
    case "home":
    case "menu":
    case "cart":
    case "orders":
    case "large":
      return () => goDiner(to);
    case "gift-card":
      return () => goDiner("giftCard");
    case "track":
      return trackAnOrder;
    case "hours":
      return () => toSection("jn-hours");
    case "find-us":
      return () => toSection("jn-findus");
    case "preorder":
      return () => {
        choosePickDay("tomorrow");
        goDiner("menu");
      };
    case "legal-notice":
    case "terms":
    case "privacy":
      return () => openLegal(to);
    default:
      return null;
  }
}

/** Follow a route id with the page's own navigation; a route the page does not have does nothing. */
export function follow(to: string): void {
  routeOf(to)?.();
}

/** The address a link shows for a route id (it is followed by `follow`, never by the browser). */
export function hrefOf(to: RouteId): string {
  switch (to) {
    case "track":
      return "find";
    case "hours":
      return "#hours";
    case "find-us":
      return "#find-us";
    case "legal-notice":
    case "terms":
    case "privacy":
      return `legal/${to}`;
    default:
      return to;
  }
}
