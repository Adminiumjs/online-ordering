/**
 * THE BUILT-IN SKIN A PREVIEW OR THROWAWAY SERVER NAMES in the served config
 * (`surface-config.json`, its `look`), for this page load only: held here and
 * nowhere else (no setting, no storage), so the next load wears the kitchen's
 * choice again. It stands in for the kitchen's saved choice (`useVenue`); a
 * preview tab's unsaved skin still wins over it, and a skin package still
 * draws over it. Apart from `./choose.ts`, so the screens that read the
 * kitchen (`../../app/venue.ts`) never read the build's flags.
 */
import { isSkinId, type SkinId } from "./looks.ts";

let served: SkinId | null = null;

/** Take the served config's `look`: one of the page's own ids, or nothing (an unknown id, a non-string or "" is ignored). */
export function takeServedLook(value: unknown): void {
  served = isSkinId(value) ? value : null;
}

/** The served config's skin for this page load, or null. */
export const servedLook = (): SkinId | null => served;
