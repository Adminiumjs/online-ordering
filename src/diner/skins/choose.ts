/**
 * WHICH BUILT-IN SKIN THE ORDER PAGE WEARS: the kitchen's choice (Kitchen
 * settings › Skin), or its own. Apart from the drawings (`./index.ts`), so the
 * slots never read the build's flags.
 */
import { DEMO } from "../../surface.ts";
import { isSkinId, type SkinId } from "./looks.ts";

/** The address as the page opened: the demo's `?skin=` must outlive anything that rewrites it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * The built-in skin a preview or throwaway server names in the served config (`look`, plan 86 K2), for this page load
 * only: held here and nowhere else (no setting, no storage), so the next load wears the kitchen's choice again.
 */
let served: SkinId | null = null;

/** Take the served config's `look`: one of the page's own ids, or nothing (an unknown id, a non-string or "" is ignored). */
export function takeServedLook(value: unknown): void {
  served = isSkinId(value) ? value : null;
}

/**
 * The served config's skin for this page load, or null. It stands in for the kitchen's saved choice (`useVenue`); a
 * preview tab's unsaved choice still wins over it.
 */
export const servedLook = (): SkinId | null => served;

/**
 * The skin the order page wears: the kitchen's choice, or its own. The demo also takes `?skin=<id>`, read as the page
 * opens, so the website and the visual run can show each (a hosted page reads only `?skin=off`, the kit's, which takes
 * a skin package off).
 */
export function skinOf(chosen: unknown, search: string = OPENED_WITH): SkinId {
  if (DEMO) {
    const asked = new URLSearchParams(search).get("skin");
    if (isSkinId(asked)) return asked;
  }
  return isSkinId(chosen) ? chosen : "kitchen";
}
