/**
 * THE OWNER'S THEME OVER EVERY SKIN, HELD.
 *
 * Whatever the owner types, over the kitchen's own look and each built-in
 * skin (Soft, Poster, Menu Board) and over an install's own skin package, in
 * both themes, the order page draws what reads: every text token at 4.5:1 and
 * every control edge at 3:1 on every ground, the accent as words on every
 * ground and on its own tint (at the skin's own share), its own words on it
 * (the order button's: its colour is the accent in force), the second accent
 * under its own words. Measured as the page applies the sheet `brandCss`
 * writes, over the skin's own colours (`../diner/skins/looks.ts`, held equal
 * to each `tokens.css` elsewhere). Faces come from the worn skin's own list
 * only, never a heading-only face as text; the corners are the kit's. The
 * line under the name and the rest reach the page from the settings row.
 */
import { contrast, HOLD_GROUNDS, HOLD_TEXTS, mix, SHAPE_RADII, type HoldLook, type OwnerTheme, type ResolvedTokens } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { FACES, LOOKS, SKIN_IDS, type SkinId } from "../diner/skins/looks.ts";
import { brandCss, heldAccent, KITCHEN_LOOK, packageLook } from "./brand.ts";
import { ownerThemeOf } from "./theme.ts";
import { venueOf } from "./venue.ts";

type Theme = "light" | "dark";
const THEMES = ["light", "dark"] as const;
const ROOT = ":root:root:root:root";
const LIGHT = `${ROOT}[data-theme="light"]`;
const DARK = `${ROOT}[data-theme="dark"]`;
const NO_THEME: OwnerTheme = ownerThemeOf({});

/** The values a rule sheet sets, by selector. */
function rules(css: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const m of css.matchAll(/([^{}]+?)\s*\{\s*([^{}]*?)\s*\}/g)) {
    const selector = m[1]!.trim();
    out[selector] = { ...out[selector], ...Object.fromEntries([...m[2]!.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((d) => [d[1]!, d[2]!.trim()])) };
  }
  return out;
}

/**
 * The kitchen's own accent as words and the colour its tint is mixed from (`tokens.css`): its red reads 4.35:1 as
 * words, so its words are drawn darker; in dark its tint mixes the light red. A skin's are its accent.
 */
const KITCHEN_INK: Record<Theme, { ink: string; tint: string }> = { light: { ink: "#be123c", tint: "#e11d48" }, dark: { ink: "#f07f98", tint: "#e11d48" } };

/** A theme's colours as the page draws them: the look's, then that theme's rule. */
function drawn(css: string | null, look: HoldLook, theme: Theme): Record<string, string> {
  const r = rules(css ?? "");
  const own = look.accent === KITCHEN_LOOK.accent ? KITCHEN_INK[theme] : { ink: look.accent[theme], tint: look.accent[theme] };
  const t: Record<string, string> = { ...look.tokens[theme], "--accent": look.accent[theme], "--accent-ink": own.ink, "--jn-tint": own.tint };
  for (const sel of theme === "light" ? [LIGHT] : [DARK]) {
    for (const [name, value] of Object.entries(r[sel] ?? {})) t[name === "--jn-accent" ? "--accent" : name === "--jn-accent-fg" ? "--accent-fg" : name === "--jn-accent-ink" ? "--accent-ink" : name] = value;
  }
  return t;
}

/** The accent's share in its tint, as each skin draws it. */
const soft = (look: HoldLook, theme: Theme) => ((look as { accentSoft?: Record<Theme, number> }).accentSoft?.[theme] ?? (theme === "light" ? 0.1 : 0.2)) * 100;

/** Every pair the page draws, held: what fails, as `pair: ratio`. */
function failures(t: Record<string, string>, look: HoldLook, theme: Theme): string[] {
  const out: string[] = [];
  const need = (what: string, ratio: number, min: number) => {
    if (ratio < min) out.push(`${what} ${ratio.toFixed(2)}`);
  };
  for (const ground of HOLD_GROUNDS) {
    for (const text of HOLD_TEXTS) need(`${text} on ${ground}`, contrast(t[text]!, t[ground]!), 4.5);
    need(`--border-control on ${ground}`, contrast(t["--border-control"]!, t[ground]!), 3);
    need(`--accent-ink on ${ground}`, contrast(t["--accent-ink"]!, t[ground]!), 4.5);
  }
  // The order button: the accent with its own words on it, and its ring (the accent) on every ground, above.
  need("--accent-fg on --accent (the order button)", contrast(t["--accent-fg"]!, t["--accent"]!), 4.5);
  // Its tint over the card ground, as the page draws it.
  need("--accent-ink on its tint", contrast(t["--accent-ink"]!, mix(t["--jn-tint"]!, t["--surface"]!, soft(look, theme))), 4.5);
  if (t["--accent-2"] !== undefined) need("--accent-2-fg on --accent-2", contrast(t["--accent-2-fg"]!, t["--accent-2"]!), 4.5);
  return out;
}

/** What owners type: nothing, light and dark extremes, mid tones, colours close to each skin's own text. */
const TYPED: [string, OwnerTheme][] = [
  ["nothing", NO_THEME],
  ["a white page", { ...NO_THEME, bg: "#ffffff", bgDark: "#ffffff", surface: "#ffffff", surfaceDark: "#ffffff" }],
  ["a black page", { ...NO_THEME, bg: "#000000", bgDark: "#000000", surface: "#000000", surfaceDark: "#000000" }],
  ["a grey page", { ...NO_THEME, bg: "#777777", surface: "#888888" }],
  ["a yellow accent", { ...NO_THEME, accent: "#ffe14d" }],
  ["a black accent and second accent", { ...NO_THEME, accent: "#000000", accent2: "#000000" }],
  ["a white accent and second accent", { ...NO_THEME, accent: "#ffffff", accentDark: "#ffffff", accent2: "#ffffff", accent2Dark: "#ffffff" }],
  ["a teal accent with its own dark", { ...NO_THEME, accent: "#0d9488", accentDark: "#5eead4" }],
  ["a purple accent on a cream page", { ...NO_THEME, accent: "#7c3aed", bg: "#fff8e6", surface: "#fffdf5", accent2: "#f59e0b" }],
  ["a red second accent on a navy dark page", { ...NO_THEME, accent2: "#e11d48", accent2Dark: "#e11d48", bgDark: "#0b1530", surfaceDark: "#13204a" }],
  ["everything at once", { accent: "#ff6600", accentDark: "#ffaa66", accent2: "#123456", accent2Dark: "#abcdef", bg: "#fafafa", bgDark: "#1a1a1a", surface: "#ffffff", surfaceDark: "#262626", headingFace: "serif", textFace: "system", shape: "round" }],
];

describe("the owner's theme over the kitchen's own look and every built-in skin, in both themes", () => {
  for (const skin of SKIN_IDS) {
    for (const [what, owner] of TYPED) {
      it(`${skin}: ${what} reads everywhere`, () => {
        const look = LOOKS[skin];
        const css = brandCss(owner, look);
        if (what === "nothing") expect(css).toBeNull();
        for (const theme of THEMES) expect(failures(drawn(css, look, theme), look, theme), `${skin} ${theme}`).toEqual([]);
      });
    }
  }

  it("never writes what was typed where it would not read", () => {
    const r = rules(brandCss({ ...NO_THEME, bg: "#333333", accent: "#ffe14d" }, LOOKS.soft)!);
    // A dark grey page under Soft's dark words, a yellow accent on a light page: both moved until they read.
    expect(r[LIGHT]!["--bg"]).not.toBe("#333333");
    expect(r[LIGHT]!["--jn-accent"]).not.toBe("#ffe14d");
    // In the dark the same yellow reads as it is.
    expect(r[DARK]!["--jn-accent"]).toBe("#ffe14d");
  });

  it("writes only the theme's own custom properties, the accent as the kitchen names it, never anyone else's", () => {
    // The corners include the page's blocks (`--radius-block`): the skin kit writes them with the shape from 0.3.93.
    const css = brandCss(TYPED.at(-1)![1], LOOKS.poster)!;
    const declared = [...css.matchAll(/\{([^{}]*)\}/g)].flatMap((b) => [...b[1]!.matchAll(/([\w-]+)\s*:/g)].map((d) => d[1]!));
    expect(declared.length).toBeGreaterThan(0);
    for (const name of declared) expect(name).toMatch(/^--(jn-accent(-fg|-ink)?|jn-tint|accent-(2|2-fg|soft)|bg|surface(-2|-3|-header)?|scrim-soft|font-(display|heading|text)|radius-(card|control|chip|pill|block))$/);
    expect(css).not.toMatch(/url\(|expression|javascript|@import|--app-/i);
    // The order button's own corners are a literal no theme writes.
    expect(css).not.toMatch(/--jn-contract-radius|--app-contract/);
    expect(brandCss({ ...NO_THEME, accent: "#0f5132; } body { display: none" }, LOOKS.kitchen)).toBeNull();
  });
});

describe("the faces and the corners", () => {
  it("takes a face only from the worn skin's own list, never a heading-only face as text", () => {
    const head = (skin: SkinId, face: string) => rules(brandCss({ ...NO_THEME, headingFace: face, textFace: face }, LOOKS[skin]) ?? "")[ROOT] ?? {};
    expect(head("soft", "pacifico")["--font-heading"]).toBe(FACES.pacifico.stack);
    expect(head("soft", "pacifico")["--font-text"]).toBeUndefined();
    expect(head("board", "oswald")["--font-heading"]).toBe(FACES.oswald.stack);
    expect(head("board", "oswald")["--font-text"]).toBeUndefined();
    expect(head("kitchen", "nunito")).toEqual({});
    expect(head("poster", "bricolage")["--font-text"]).toBe(FACES.bricolage.stack);
    expect(head("kitchen", "serif")["--font-heading"]).toBe(FACES.serif.stack);
    expect(head("kitchen", "not-a-face")).toEqual({});
    for (const skin of SKIN_IDS) for (const use of ["heading", "text"] as const) expect(LOOKS[skin].faces[use].every((f) => f in FACES), `${skin} ${use}`).toBe(true);
  });

  it("sets the corners as the kit's four radii", () => {
    for (const shape of ["square", "soft", "round"] as const) expect(rules(brandCss({ ...NO_THEME, shape }, LOOKS.kitchen)!)[ROOT]).toEqual(SHAPE_RADII[shape]);
    expect(brandCss({ ...NO_THEME, shape: "wobbly" as never }, LOOKS.kitchen)).toBeNull();
  });
});

describe("over an install's own skin package", () => {
  /** A package's tokens as the kit applied them: a green page, its own accent. */
  const tokens: ResolvedTokens = {
    light: { "--bg": "#eef5ee", "--surface": "#ffffff", "--fg": "#10251a", "--accent": "#1b5e20", "--accent-fg": "#ffffff" },
    dark: { "--bg": "#0c1a10", "--surface": "#12241a", "--fg": "#e6f2e8", "--accent": "#81c784", "--accent-fg": "#0c1a10" },
  };
  const look = packageLook(LOOKS.kitchen, tokens);

  it("holds the owner's colours to the package's own, its faces standing", () => {
    expect(look.accent).toEqual({ light: "#1b5e20", dark: "#81c784" });
    expect(look.tokens.light["--bg"]).toBe("#eef5ee");
    for (const [, owner] of TYPED) {
      const css = brandCss(owner, look, { packageWorn: true });
      for (const theme of THEMES) expect(failures(drawn(css, look, theme), look, theme), theme).toEqual([]);
      expect(css ?? "").not.toMatch(/--font-/);
    }
    expect(packageLook(LOOKS.kitchen, null)).toBe(LOOKS.kitchen);
  });
});

describe("the kitchen's accent alone (an install that sets nothing else)", () => {
  it("is the look's own while the owner sets none, or sets something that is no colour", () => {
    expect(brandCss(null)).toBeNull();
    expect(brandCss({ accent: null, accentDark: null })).toBeNull();
    expect(brandCss({ accent: "orange-ish", accentDark: "" })).toBeNull();
  });

  it("is held to AA in both themes: words on every ground and its own words on it", () => {
    const pair = heldAccent({ accent: "#ffd400", accentDark: null })!;
    for (const theme of THEMES) {
      for (const g of HOLD_GROUNDS) expect(contrast(pair[theme].accent, KITCHEN_LOOK.tokens[theme][g]!), `${theme} on ${g}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(pair[theme].fg, pair[theme].accent), `${theme} words on it`).toBeGreaterThanOrEqual(4.5);
    }
    expect(pair.light.accent).not.toBe("#ffd400");
  });

  it("keeps a colour that already reads as it was typed, and writes it as the kitchen's own names", () => {
    expect(heldAccent({ accent: "#0f5132", accentDark: "#9ee6b8" })).toEqual({ light: { accent: "#0f5132", fg: "#ffffff" }, dark: { accent: "#9ee6b8", fg: "#0f0f14" } });
    const css = brandCss({ accent: "#0f5132", accentDark: "#9ee6b8" })!;
    expect(css).toContain("--jn-accent: #0f5132;");
    expect(css).toContain("--jn-accent-ink: #9ee6b8;");
    const names = [...new Set([...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1]))].sort();
    expect(names).toEqual(["--jn-accent", "--jn-accent-fg", "--jn-accent-ink", "--jn-tint"]);
  });
});

describe("the kitchen's settings row", () => {
  const row = { id: 1, venue_name: "Juniper Kitchen", tagline: "  Bowls and pizza by the station ", accent: "#0F5132", accent_dark: "" };

  it("hands the tagline and the accents to the page", () => {
    const v = venueOf(row);
    expect([v.tagline, v.accent, v.accentDark]).toEqual(["Bowls and pizza by the station", "#0F5132", null]);
    expect([v.theme.accent, v.theme.accentDark]).toEqual(["#0f5132", null]);
  });

  it("reads an install that serves none of them (one from before) as the page's own", () => {
    const v = venueOf({ id: 1, venue_name: "Juniper Kitchen" });
    expect([v.tagline, v.accent, v.accentDark, v.skin, v.announcement]).toEqual([null, null, null, null, null]);
    expect(v.theme).toEqual(NO_THEME);
    expect(v.sections).toEqual(["hero", "strip", "featured", "sections", "hours", "findus"]);
    expect([v.contact, v.social]).toEqual([[], []]);
    expect(brandCss(v.theme)).toBeNull();
  });
});
