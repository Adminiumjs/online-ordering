/**
 * THE OWNER'S THEME OVER THE SKIN THE ORDER PAGE WEARS, FROM ITS SETTINGS ROW:
 * the accent and the second accent, the page and card grounds (each a light
 * and an optional dark value), the heading and text faces, the corners
 * (`theme.ts` reads them; the kitchen's Skin pane writes them). The line under
 * the kitchen's name is drawn by the header slot (`../diner/skin/kitchen.tsx`).
 * Whatever the owner leaves empty stays as the worn skin draws it (the
 * kitchen's own: the initial on the red, no line, Manrope).
 *
 * EVERY COLOUR IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin
 * kit's own hold (`holdOwnerTheme`), the one every app's theme layer uses,
 * over the worn skin's colours (`../diner/skins/looks.ts`), not the kitchen's:
 * the accent darkened or lightened until its words read on it and it reads as
 * words on every ground and on its own tint (at the skin's own share); a
 * ground moved toward the skin's own until every text and control edge reads
 * on it. A colour that already reads is kept as it is; anything that is no
 * colour is ignored. A face is one of the worn skin's list (`allowedFace`),
 * the corners one of the kit's three shapes (`SHAPE_RADII`); the order
 * button's own corners and face stay the kitchen's whatever is chosen.
 *
 * WRITTEN AS ONE SHEET OF ITS OWN, never a `style`: the accent as the kitchen
 * names it (`--jn-accent`, its words `--jn-accent-fg`, as words
 * `--jn-accent-ink`, the colour its tint is mixed from `--jn-tint`), so
 * `--accent`, its tint and the order button follow; every other colour by its
 * token, per theme; the faces and corners whatever the theme. On four
 * `:root`s, so it outweighs `tokens.css` and a worn skin's blocks
 * (`:root[data-skin=…]` and its dark one) whatever order the sheets load in.
 * The page always names its theme on `<html>` (`App.tsx`). Every value is one
 * the hold wrote, never what was typed. The kitchen's staff screens keep the
 * page's own: the sheet is set by the order page alone (`DinerApp`).
 *
 * Over an install's own skin package (the kit's, `../diner/skin/kit.tsx`), the
 * colours and corners are held to the package's own colours (`packageLook`);
 * its faces stand (a package lists none).
 */
import { holdOwnerTheme, parseHex, type HeldTheme, type HoldLook, type OwnerTheme, type ResolvedTokens } from "@adminiumjs/skin-kit";

import { FACE_CATALOGUE, KITCHEN_SKIN_LOOK, type SkinLook } from "../diner/skins/looks.ts";
import { KITCHEN_LOOK } from "./kitchenLook.ts";

export { KITCHEN_LOOK };

type Owner = { accent?: string | null; accentDark?: string | null };

/** The share of the accent in its tint per theme, as each skin draws it (`--accent-soft`). */
const softOf = (look: HoldLook): Readonly<Record<"light" | "dark", number>> => (look as Partial<SkinLook>).accentSoft ?? { light: 0.1, dark: 0.2 };

/** The owner's theme held over a look: the kit's hold, with the look's faces and its tint's share. */
export function holdTheme(theme: OwnerTheme | null, look: HoldLook = KITCHEN_SKIN_LOOK): HeldTheme {
  return holdOwnerTheme(look, theme ?? {}, { faces: FACE_CATALOGUE, accentSoft: softOf(look) });
}

/** The owner's accent held over the look worn (the kitchen's own, or a built-in skin's): each theme's accent and its words' colour; null where the look keeps its own. */
export function heldAccent(owner: Owner | null, look: HoldLook = KITCHEN_SKIN_LOOK): { light: { accent: string; fg: string }; dark: { accent: string; fg: string } } | null {
  const held = holdTheme({ accent: owner?.accent ?? null, accentDark: owner?.accentDark ?? null }, look);
  if (held.accentPair === null) return null;
  const fg = (theme: "light" | "dark") => held.tokens[theme]["--accent-fg"] ?? look.tokens[theme]["--accent-fg"]!;
  return { light: { accent: held.accentPair.light, fg: fg("light") }, dark: { accent: held.accentPair.dark, fg: fg("dark") } };
}

/**
 * A worn skin package's own colours over the look beneath it, as the hold reads them: each of the look's tokens the
 * package sets as `#rrggbb` (its `ResolvedTokens`), and its accent. The owner's colours are then held to what a diner
 * really sees under the package.
 */
export function packageLook(look: HoldLook, tokens: ResolvedTokens | null): HoldLook {
  if (tokens === null) return look;
  const over = (theme: "light" | "dark") => Object.fromEntries(Object.entries(look.tokens[theme]).map(([name, own]) => [name, parseHex(tokens[theme][name]) ?? own]));
  return {
    ...look,
    tokens: { light: over("light"), dark: over("dark") },
    accent: { light: parseHex(tokens.light["--accent"]) ?? look.accent.light, dark: parseHex(tokens.dark["--accent"]) ?? look.accent.dark },
  };
}

const rule = (selector: string, vars: Readonly<Record<string, string>>) => `${selector} { ${Object.entries(vars).map(([name, value]) => `${name}: ${value};`).join(" ")} }`;

/** Four `:root`s: outweighs `tokens.css` and a worn skin's blocks. */
const ROOT = ":root:root:root:root";

/**
 * One theme's held colours as the kitchen names them: the accent (and its words) under the kitchen's own names, so
 * `--accent`, `--accent-ink`, its tint and the order button follow; a new card ground also gives the header's glass
 * and the soft scrim (the kitchen's own literals) their ground, as a skin's do.
 */
function asKitchen(vars: Readonly<Record<string, string>>, accent: { fill: string; fg: string } | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (accent !== null) Object.assign(out, { "--jn-accent": accent.fill, "--jn-accent-fg": accent.fg, "--jn-accent-ink": accent.fill, "--jn-tint": accent.fill });
  for (const [name, value] of Object.entries(vars)) {
    if (name === "--accent") continue;
    out[name === "--accent-fg" ? "--jn-accent-fg" : name] = value;
  }
  if (vars["--surface"] !== undefined) out["--surface-header"] = "color-mix(in srgb, var(--surface) 84%, transparent)";
  if (vars["--bg"] !== undefined) out["--scrim-soft"] = "color-mix(in srgb, var(--bg) 72%, transparent)";
  return out;
}

/**
 * The rules the owner's theme sets on the page, or null when it sets none. Every value is one the hold wrote, never
 * what was typed, so nothing but these properties can reach the page. `packageWorn`: a skin package's faces stand.
 */
export function brandCss(theme: OwnerTheme | Owner | null, look: HoldLook = KITCHEN_SKIN_LOOK, options: { packageWorn?: boolean } = {}): string | null {
  const owner: OwnerTheme = theme ?? {};
  const held = holdTheme(options.packageWorn === true ? { ...owner, headingFace: null, textFace: null } : owner, look);
  const rules: string[] = [];
  for (const t of ["light", "dark"] as const) {
    // The accent of a theme the hold left as the look's own keeps the look's own names (the kitchen's darker ink).
    const moved = held.accentPair !== null && (held.held.accent[t].typed !== null || held.accentPair[t].toLowerCase() !== look.accent[t].toLowerCase());
    const accent = !moved ? null : { fill: held.accentPair![t], fg: held.tokens[t]["--accent-fg"] ?? look.tokens[t]["--accent-fg"]! };
    const vars = asKitchen(held.vars[t], accent);
    if (Object.keys(vars).length === 0) continue;
    rules.push(rule(`${ROOT}[data-theme="${t}"]`, vars));
  }
  if (Object.keys(held.common).length > 0) rules.push(rule(ROOT, held.common));
  return rules.length === 0 ? null : rules.join("\n");
}

/** A sheet of its own on the page (no inline style): adopted where the browser can, a `<style>` element otherwise. */
function putCss(css: string): () => void {
  const doc = document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
  try {
    if (Array.isArray(doc.adoptedStyleSheets) && typeof CSSStyleSheet === "function" && "replaceSync" in CSSStyleSheet.prototype) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      return () => {
        doc.adoptedStyleSheets = (doc.adoptedStyleSheets ?? []).filter((s) => s !== sheet);
      };
    }
  } catch {
    // an older browser: the element below
  }
  const el = document.createElement("style");
  el.dataset["brand"] = "kitchen";
  el.textContent = css;
  document.head.append(el);
  return () => el.remove();
}

/** Set the owner's theme on the page, held over the look it wears; gives back what puts the page as it was. */
export function applyBrand(theme: OwnerTheme | Owner | null, look: HoldLook = KITCHEN_SKIN_LOOK, options: { packageWorn?: boolean } = {}): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(theme, look, options);
  return css === null ? () => {} : putCss(css);
}
