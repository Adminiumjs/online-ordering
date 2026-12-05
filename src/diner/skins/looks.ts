/**
 * WHAT THE PAGE KNOWS OF EACH BUILT-IN SKIN, AS PLAIN DATA: its id, and its
 * colours in each theme (the grounds an owner's accent is held to, every text
 * token drawn on them, its accents and their words). No drawing and no
 * stylesheet: the order page's hold (`../../app/brand.ts`) reads the same
 * values the skin's `tokens.css` writes, and each skin's `tokens.test.ts`
 * holds the two equal.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";

import { KITCHEN_LOOK } from "../../app/brand.ts";

/**
 * The skins, the kitchen's own first: it keeps its id (`kitchen`) and its shown name is the app's own. Soft and Poster
 * are the family's (every shop app wears them, with the same values); Menu Board is Online Ordering's own.
 */
export const SKIN_IDS = ["kitchen", "soft", "poster", "board"] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export const isSkinId = (value: unknown): value is SkinId => typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value);

/** Soft's colours (`soft/tokens.css`): the family's, as Maker Shop, Bookings and Hotel wear them. */
export const SOFT_LOOK: HoldLook = {
  accent: { light: "#a83c62", dark: "#f4a9c3" },
  tokens: {
    light: { "--bg": "#fbf6f2", "--surface": "#ffffff", "--surface-2": "#fdf9f6", "--surface-3": "#f6ece6", "--fg": "#2b2131", "--fg-muted": "#584b5c", "--fg-subtle": "#66596a", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc", "--border-control": "#8e7870", "--accent-fg": "#ffffff", "--accent-2": "#dfeee4", "--accent-2-fg": "#244a37" },
    dark: { "--bg": "#16121a", "--surface": "#1f1a24", "--surface-2": "#26202c", "--surface-3": "#2f2836", "--fg": "#f7eff4", "--fg-muted": "#d2c4cd", "--fg-subtle": "#b8aab3", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff", "--border-control": "#8a7c8f", "--accent-fg": "#1d1219", "--accent-2": "#2a3b31", "--accent-2-fg": "#b9e3c9" },
  },
};

/** Poster's colours (`poster/tokens.css`): the family's, as Maker Shop and Print Shop wear them. */
export const POSTER_LOOK: HoldLook = {
  accent: { light: "#1c3dd1", dark: "#93a8ff" },
  tokens: {
    light: { "--bg": "#fff8e6", "--surface": "#ffffff", "--surface-2": "#fff2d1", "--surface-3": "#ffe6a6", "--border-control": "#18181c", "--fg": "#111114", "--fg-muted": "#3b3b43", "--fg-subtle": "#4a4a53", "--accent-fg": "#ffffff", "--accent-2": "#ff6a3d", "--accent-2-fg": "#111114", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#0e0e11", "--surface": "#18181d", "--surface-2": "#202027", "--surface-3": "#2b2b34", "--border-control": "#f3f1ea", "--fg": "#f8f6f0", "--fg-muted": "#cecbc3", "--fg-subtle": "#b3b0a8", "--accent-fg": "#0e0e11", "--accent-2": "#ff8c66", "--accent-2-fg": "#0e0e11", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
};

/** Menu Board's colours (`board/tokens.css`): the comp's (`Juniper Kitchen Looks`, its `[data-skin=board]` block). */
export const BOARD_LOOK: HoldLook = {
  accent: { light: "#1e4a33", dark: "#93cfa6" },
  tokens: {
    light: { "--bg": "#f4ecda", "--surface": "#fbf6ea", "--surface-2": "#f8f1e2", "--surface-3": "#ece2cb", "--border-control": "#776a50", "--fg": "#1b1f17", "--fg-muted": "#40463a", "--fg-subtle": "#51574a", "--accent-fg": "#fbf6ea", "--accent-2": "#e0ac2e", "--accent-2-fg": "#1b1f17", "--pos": "#25652f", "--warn": "#874600", "--danger": "#a3271c", "--info": "#1f5590" },
    dark: { "--bg": "#13160f", "--surface": "#1a1e16", "--surface-2": "#20251c", "--surface-3": "#292f24", "--border-control": "#8e9680", "--fg": "#f2ecda", "--fg-muted": "#d0c9b4", "--fg-subtle": "#b7b09b", "--accent-fg": "#10170f", "--accent-2": "#e8bd4a", "--accent-2-fg": "#13160f", "--pos": "#72d08e", "--warn": "#e7ab5b", "--danger": "#ff7c6c", "--info": "#86b6ee" },
  },
};

export const LOOKS: Readonly<Record<SkinId, HoldLook>> = { kitchen: KITCHEN_LOOK, soft: SOFT_LOOK, poster: POSTER_LOOK, board: BOARD_LOOK };
