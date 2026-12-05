/**
 * THE KITCHEN'S OWN LOOK ON ITS ORDER PAGE, FROM ITS SETTINGS ROW: its logo
 * and the line under its name (drawn by the header slot,
 * `../diner/skin/kitchen.tsx`) and its accent colour in each theme (here). An
 * owner restyles the order page in Adminium (Online Ordering › Kitchen settings) with
 * no build of their own; whatever they leave empty stays as the page ships
 * (the initial on the red, no line, the kitchen's red).
 *
 * THE ACCENT IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin
 * kit's own hold (`holdOwnerTheme`), the one every app's theme layer uses: the
 * light accent is darkened until its words read on it and it reads as words
 * on every ground and on its own tint, the dark one (the owner's, or else the
 * light one) lightened until it does on the dark grounds. A colour that
 * already reads is kept as it is; anything that is no colour is ignored. The
 * held accent reads as words itself, so it is written as the kitchen's fill,
 * its words in the accent and the colour its tint is mixed from (`--jn-accent`,
 * `--jn-accent-ink`, `--jn-tint`) with its own words' colour (`--jn-accent-fg`):
 * the kitchen's own names under `--accent`, so the order button
 * (`--app-contract-*`) follows the owner's brand too, and a skin never reaches
 * them. The kitchen's staff screens keep the page's own.
 *
 * UNDER A BUILT-IN SKIN (`../diner/skins/`) the owner's accent still wins, held
 * to the worn skin's grounds and words instead of the kitchen's (each skin's
 * colours in `../diner/skins/looks.ts`), and written one step heavier than a
 * skin's own blocks, so the order the sheets land in never matters.
 */
import { holdOwnerTheme, type HeldTheme, type HoldLook } from "@adminiumjs/skin-kit";

import type { Venue } from "./venue.ts";

/** The kitchen's colours as the hold reads them: `tokens.css`'s, flattened (`tokens.test.ts` holds the two together). */
export const KITCHEN_LOOK: HoldLook = {
  tokens: {
    light: {
      "--bg": "#f6f6f8",
      "--surface": "#ffffff",
      "--surface-2": "#fafafa",
      "--surface-3": "#f1f1f4",
      "--border-control": "#84848f",
      "--fg": "#191920",
      "--fg-muted": "#4a4a54",
      "--fg-subtle": "#5a5a65",
      "--accent-fg": "#ffffff",
      "--accent-2": "#191920",
      "--accent-2-fg": "#ffffff",
      "--pos": "#0b7d59",
      "--warn": "#a95800",
      "--danger": "#cf273c",
      "--info": "#1c59e0",
    },
    dark: {
      "--bg": "#0a0a0d",
      "--surface": "#141419",
      "--surface-2": "#1a1a20",
      "--surface-3": "#24242c",
      "--border-control": "#8b8b96",
      "--fg": "#f4f4f6",
      "--fg-muted": "#b7b7c3",
      "--fg-subtle": "#a1a1ad",
      "--accent-fg": "#0f0f14",
      "--accent-2": "#f4f4f6",
      "--accent-2-fg": "#0f0f14",
      "--pos": "#3ecf8e",
      "--warn": "#e0a458",
      "--danger": "#ff6b6b",
      "--info": "#6ea8ff",
    },
  },
  // The red as a fill (its words are drawn darker, `--accent-ink`); dark: hsl(347 79% 72%).
  accent: { light: "#e11d48", dark: "#f07f98" },
};

type Owner = Pick<Venue, "accent" | "accentDark">;

/** The owner's accent held over the look worn (the kitchen's own, or a built-in skin's): each theme's accent and its words' colour; null where the page keeps its own. */
export function heldAccent(owner: Owner | null, look: HoldLook = KITCHEN_LOOK): { light: { accent: string; fg: string }; dark: { accent: string; fg: string } } | null {
  const held: HeldTheme = holdOwnerTheme(look, { accent: owner?.accent ?? null, accentDark: owner?.accentDark ?? null });
  if (held.accentPair === null) return null;
  const fg = (theme: "light" | "dark") => held.tokens[theme]["--accent-fg"] ?? look.tokens[theme]["--accent-fg"]!;
  return { light: { accent: held.accentPair.light, fg: fg("light") }, dark: { accent: held.accentPair.dark, fg: fg("dark") } };
}

/**
 * The rule the kitchen's look sets on the page, or null when it has none of its own. Every value is a colour the hold
 * wrote, never what was typed, so nothing but these properties can reach the page. Tripled so it outweighs
 * `tokens.css` and a built-in skin's own blocks on the page's root in both themes.
 */
export function brandCss(owner: Owner | null, look: HoldLook = KITCHEN_LOOK): string | null {
  const pair = heldAccent(owner, look);
  if (pair === null) return null;
  const one = (p: { accent: string; fg: string }) => `--jn-accent: ${p.accent}; --jn-accent-fg: ${p.fg}; --jn-accent-ink: ${p.accent}; --jn-tint: ${p.accent};`;
  return [`:root:root:root { ${one(pair.light)} }`, `:root:root:root[data-theme="dark"] { ${one(pair.dark)} }`].join("\n");
}

/** Set the kitchen's look (over the skin worn) on the page; gives back what puts the page as it was. */
export function applyBrand(owner: Owner | null, look: HoldLook = KITCHEN_LOOK): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(owner, look);
  if (css === null) return () => {};
  const style = document.createElement("style");
  style.dataset["brand"] = "kitchen";
  style.textContent = css;
  document.head.append(style);
  return () => style.remove();
}
