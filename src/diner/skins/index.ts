/**
 * THE BUILT-IN SKINS: the kitchen's own, and the three a kitchen may wear
 * instead (Kitchen settings › Skin): Soft and Poster, the family every shop
 * app wears, and Menu Board, Online Ordering's own.
 *
 * A built-in skin is ours, compiled into the page: its tokens and faces in a
 * stylesheet of its own, scoped to `:root[data-skin="<id>"]` and loaded only
 * while it is worn, and its own drawing of every slot. Every skin draws the
 * same screens with the same behaviour; a slot a skin does not draw is the
 * kitchen's.
 *
 * Which drawing a slot gets, in order: an install's own skin package (the
 * kit, `../skin/kit.tsx`), then the chosen built-in skin's, then the
 * kitchen's.
 *
 * What no skin moves: the order button ("Order and pay": its face, its
 * corners and its words are the kitchen's; its colour is the worn skin's
 * accent, the owner's rule), the figures and totals on a rules screen, the
 * lines above the button, the legal band and the diner's controls (they keep
 * the page's markup, faces and order; a skin's tokens colour them as they
 * colour the page). The rules screens (a dish, the cart, checkout, an order,
 * the diner's orders, large orders, the gift card) are reached by the skin's
 * tokens only.
 */
import { useEffect, useLayoutEffect, type ComponentType } from "react";
import type { HoldLook } from "@adminiumjs/skin-kit";

import type { SlotId, SlotProps } from "../skin/props.ts";
import { BOARD } from "./board/index.tsx";
import { isSkinId, LOOKS, SKIN_IDS, type SkinId } from "./looks.ts";
import { POSTER } from "./poster/index.tsx";
import { SOFT } from "./soft/index.tsx";

export { isSkinId, SKIN_IDS, type SkinId };
export { useWorn, WornSkin } from "./worn.ts";
export { THEME_BEHIND_MENU } from "./behind.ts";

export interface BuiltInSkin {
  /** Its own drawing of a slot, where its layout is not the kitchen's. */
  drawings: { [K in SlotId]?: ComponentType<SlotProps[K]> };
  /** Its stylesheet (tokens, faces, rules), loaded while it is worn. The kitchen's is the page's own sheet. */
  sheet?: () => Promise<unknown>;
  /** Its colours as the owner's accent is held to them (`looks.ts`; its `tokens.test.ts` holds them to its `tokens.css`). */
  look: HoldLook;
}

const SKINS: Record<SkinId, BuiltInSkin> = {
  kitchen: { drawings: {}, look: LOOKS.kitchen },
  soft: { drawings: SOFT, sheet: () => import("./soft/soft.css"), look: LOOKS.soft },
  poster: { drawings: POSTER, sheet: () => import("./poster/poster.css"), look: LOOKS.poster },
  board: { drawings: BOARD, sheet: () => import("./board/board.css"), look: LOOKS.board },
};

export function skinFor(id: SkinId): BuiltInSkin {
  return SKINS[id];
}

/** Name the skin on the page (its tokens and rules hang on it) and load its sheet. Resolves once the sheet is in. */
export async function wearSkin(id: SkinId): Promise<void> {
  if (typeof document === "undefined") return;
  if (id === "kitchen") delete document.documentElement.dataset["skin"];
  else document.documentElement.dataset["skin"] = id;
  await SKINS[id].sheet?.();
}

const useBeforePaint = typeof document === "undefined" ? useEffect : useLayoutEffect;

/**
 * Wear a skin while the diner's pages are drawn, and take it off when they go (the demo draws the kitchen's staff
 * screens on the same page, which no skin reaches).
 */
export function useWornSkin(id: SkinId): void {
  useBeforePaint(() => {
    if (id === "kitchen") {
      delete document.documentElement.dataset["skin"];
      return undefined;
    }
    void wearSkin(id);
    return () => {
      if (document.documentElement.dataset["skin"] === id) delete document.documentElement.dataset["skin"];
    };
  }, [id]);
}
