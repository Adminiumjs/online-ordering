/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON THE KITCHEN'S OWN TOKENS.
 *
 * The order page is on the shared token set the skin kit uses, and the kit
 * refuses a skin whose pairs read under AA. The kitchen's look is the
 * built-in one, so it is held to the same pairs, here, in both themes:
 *
 *   - the text tokens on the four grounds, 4.5:1 (the accent among them as
 *     the kitchen draws it in words: `--accent-ink`; the red fill itself is
 *     never words on this page);
 *   - a control's own edge and the focus ring on the four grounds, 3:1;
 *   - the accents' own words on them, and the danger and done buttons' own;
 *   - each status tone on the kitchen's own chip (`--*-soft`), 4.5:1;
 *   - the accent's words on its own tint over each ground (the current nav
 *     item, the chosen language, a "2 left today" tag), 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1;
 *   - the contract button's words on it and its ring on every ground (its
 *     colour is the accent in force: the owner's rule, 2026-12-03).
 *
 * It resolves the token chain from `tokens.css` itself (var, color-mix, rgba,
 * hsl), flattens any transparency onto the ground it sits on, and computes the
 * WCAG ratio: what it asserts is the number a person would see. Then it hands
 * the same values to the skin kit's own checks (`aaFailures`,
 * `appFaceProblem`), so the kitchen passes what a skin must.
 *
 * Two kit pairs are read the kitchen's way on purpose. The kit's `--accent`
 * is one colour for the fill and the words; the kitchen draws its words in
 * the darker `--accent-ink` (a worn skin's or the owner's held accent reads
 * as words itself, and the ink follows it), so the kit is handed the ink as
 * the accent, and the red fill is measured here under its words. And the
 * status tone on the kit's DERIVED chip (the tone at 12% over --surface) is
 * left out: the kit derives that chip from a worn skin's own tones; the
 * kitchen draws its own fixed chips (today's look kept 1:1), measured instead.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { aaFailures, appFaceProblem, rgbToHex, type ResolvedTokens } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { KITCHEN_LOOK } from "../app/brand.ts";

const SOURCE = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

const blocks = (selector: RegExp) => [...SOURCE.matchAll(new RegExp(`(^|\\n)${selector.source}\\s*\\{([^}]*)\\}`, "g"))].map((m) => declarationsIn(m[2]!));

/** Light: the `:root` block. Dark: that, then the `:root[data-theme="dark"]` block, as the cascade resolves them. */
export function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const table = new Map<string, string>();
  for (const b of blocks(/:root/)) for (const [k, v] of b) table.set(k, v);
  if (theme === "dark") for (const b of blocks(/:root\[data-theme="dark"\]/)) for (const [k, v] of b) table.set(k, v);
  return table;
}

type Rgba = { r: number; g: number; b: number; a: number };

function hsl(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

export function resolve(expr: string, tokens: Map<string, string>, seen = new Set<string>()): Rgba {
  const value = expr.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex !== null) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join("") : hex[1]!;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(value);
  if (rgba !== null) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  const hs = /^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*(?:\/\s*([\d.]+)\s*)?\)$/.exec(value);
  if (hs !== null) {
    const [r, g, b] = hsl(Number(hs[1]), Number(hs[2]) / 100, Number(hs[3]) / 100);
    return { r, g, b, a: hs[4] === undefined ? 1 : Number(hs[4]) };
  }
  const mix = /^color-mix\(\s*in\s+srgb\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/i.exec(value);
  if (mix !== null) {
    // Premultiplied, as CSS mixes: the hue of a colour mixed toward transparent stays.
    const a = resolve(mix[1]!, tokens, seen);
    const p = Number(mix[2]) / 100;
    const b = resolve(mix[3]!, tokens, seen);
    const alpha = a.a * p + b.a * (1 - p);
    if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const ch = (x: number, y: number) => (x * a.a * p + y * b.a * (1 - p)) / alpha;
    return { r: ch(a.r, b.r), g: ch(a.g, b.g), b: ch(a.b, b.b), a: alpha };
  }
  const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(value);
  if (ref !== null) {
    const name = ref[1]!;
    if (seen.has(name)) throw new Error(`${name} refers to itself`);
    const next = tokens.get(name);
    if (next !== undefined) return resolve(next, tokens, new Set([...seen, name]));
    if (ref[2] !== undefined) return resolve(ref[2], tokens, seen);
    throw new Error(`no value for ${name}`);
  }
  throw new Error(`this test cannot resolve the colour “${value}”`);
}

export function flatten(over: Rgba, under: Rgba): Rgba {
  return { r: over.r * over.a + under.r * (1 - over.a), g: over.g * over.a + under.g * (1 - over.a), b: over.b * over.a + under.b * (1 - over.a), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}

export function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const hexOf = ({ r, g, b }: Rgba) => rgbToHex([Math.round(r), Math.round(g), Math.round(b)]);

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent-ink", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

/**
 * The kitchen's colours in one theme, each flattened onto the page as a person sees it, as the kit reads them:
 * the accent the kit measures as words is the kitchen's ink (see above).
 */
export function asKit(theme: "light" | "dark"): Record<string, string> {
  const tokens = tokensFor(theme);
  const page = flatten(resolve("var(--bg)", tokens), WHITE);
  const out: Record<string, string> = {};
  for (const name of [...GROUNDS, ...TEXTS, "--border-control", "--accent-fg", "--accent-2", "--accent-2-fg"]) out[name] = hexOf(flatten(resolve(`var(${name})`, tokens), page));
  out["--accent"] = out["--accent-ink"]!;
  delete out["--accent-ink"];
  out["--scrim-photo"] = tokens.get("--scrim-photo")!;
  return out;
}

for (const theme of ["light", "dark"] as const) {
  describe(`the kitchen's tokens, ${theme}`, () => {
    const tokens = tokensFor(theme);
    const color = (name: string) => resolve(`var(${name})`, tokens);
    /** A colour as drawn on a ground: its transparency flattened onto the ground. */
    const on = (fg: string, ground: Rgba) => ratio(flatten(color(fg), ground), ground);
    const ground = (name: string) => flatten(color(name), flatten(color("--bg"), WHITE));

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, on(t, ground(g))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's edge, the focus ring and the accent's own edge on ${g} at 3:1`, () => {
        expect(on("--border-control", ground(g))).toBeGreaterThanOrEqual(3);
        expect(on("--focus-ring", ground(g))).toBeGreaterThanOrEqual(3);
        // A field in focus and a switch that is on draw their edge in the accent.
        expect(on("--accent", ground(g))).toBeGreaterThanOrEqual(3);
      });
      it(`reads the accent's words on its own tint over ${g} at 4.5:1`, () => {
        expect(on("--accent-ink", flatten(color("--accent-soft"), ground(g)))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads each accent's own words on it at 4.5:1", () => {
      expect(on("--accent-fg", ground("--accent"))).toBeGreaterThanOrEqual(4.5);
      expect(on("--accent-2-fg", ground("--accent-2"))).toBeGreaterThanOrEqual(4.5);
    });

    it("reads the danger and the done buttons' own words at 4.5:1", () => {
      expect(on("--on-danger", ground("--danger"))).toBeGreaterThanOrEqual(4.5);
      expect(on("--on-pos", ground("--pos"))).toBeGreaterThanOrEqual(4.5);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on the kitchen's own ${s}-soft chip over --surface at 4.5:1`, () => {
        expect(on(s, flatten(color(`${s}-soft`), ground("--surface")))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      expect(ratio(color("--scrim-fg"), flatten(scrim, WHITE))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the shadow colour at .6 or under", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
    });

    it("draws the contract button's words on its own colour at 4.5:1, and its ring on every ground at 3:1", () => {
      expect(on("--app-contract-fg", ground("--app-contract-bg"))).toBeGreaterThanOrEqual(4.5);
      for (const g of GROUNDS) expect(on("--app-contract-ring", ground(g)), g).toBeGreaterThanOrEqual(3);
    });

    it("colours the contract button in the accent in force, a worn skin's too (the owner's rule), and nothing else of a skin's", () => {
      expect([tokens.get("--app-contract-bg"), tokens.get("--app-contract-fg"), tokens.get("--app-contract-ring"), tokens.get("--app-contract-edge")]).toEqual(["var(--accent)", "var(--accent-fg)", "var(--accent)", "transparent"]);
    });

    it("writes the colours a skin may set as #rrggbb where they are new to the set", () => {
      for (const t of ["--border-control", "--accent-2", "--accent-2-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
      expect(tokensFor("light").get("--scrim-fg")).toBe("#ffffff");
    });
  });
}

describe("the skin kit's own checks", () => {
  it("find no pair under AA in the kitchen, but the derived chip the kitchen does not draw", () => {
    const tokens: ResolvedTokens = { light: asKit("light"), dark: asKit("dark") };
    const failures = aaFailures(tokens).filter((p) => !/-soft$/.test(p.on));
    expect(failures.map((p) => `${p.theme} ${p.fg} on ${p.on} ${p.ratio.toFixed(2)}`)).toEqual([]);
  });

  it("hold an owner's accent over the kitchen's own colours, as this file sets them", () => {
    for (const theme of ["light", "dark"] as const) {
      const tokens = tokensFor(theme);
      const page = flatten(resolve("var(--bg)", tokens), WHITE);
      for (const [name, value] of Object.entries(KITCHEN_LOOK.tokens[theme])) expect(value, `${theme} ${name}`).toBe(hexOf(flatten(resolve(`var(${name})`, tokens), page)));
      // The look's accent is the red as a fill, as the sheet draws it.
      expect(KITCHEN_LOOK.accent[theme], `${theme} accent`).toBe(hexOf(flatten(resolve("var(--jn-accent)", tokens), page)));
    }
  });

  it("take the kitchen's own faces as literal family lists", () => {
    const light = tokensFor("light");
    expect(appFaceProblem(light.get("--app-font-text"))).toBeNull();
    expect(appFaceProblem(light.get("--app-font-mono"))).toBeNull();
  });
});

describe("the default look's AA fixes", () => {
  // The default look's AA failures, ruled fixed with the skin seam: each value as it was and as it is.
  it("draws a control's edge in #84848f (light) and #8b8b96 (dark), not --border-strong's 1.2–1.5:1", () => {
    expect(tokensFor("light").get("--border-strong")).toBe("#e2e2e8");
    expect(tokensFor("light").get("--border-control")).toBe("#84848f");
    expect(tokensFor("dark").get("--border-control")).toBe("#8b8b96");
  });
  it("keeps the red as a fill and draws its words in #be123c, which already read (4.35:1 for the red as words)", () => {
    const light = tokensFor("light");
    expect(light.get("--jn-accent")).toBe("#e11d48");
    expect(light.get("--jn-accent-ink")).toBe("#be123c");
    expect(ratio(resolve("var(--jn-accent)", light), resolve("var(--bg)", light))).toBeLessThan(4.5);
  });
});

describe("the shared names", () => {
  const light = tokensFor("light");
  it("defines every name the kit's token set lists", () => {
    const names = [
      ...["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"],
      ...["--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--font-display", "--font-heading", "--font-text", "--font-mono", "--scrim-photo", "--scrim-fg"],
      ...["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"],
      ...["--weight-normal", "--weight-medium", "--weight-semibold", "--weight-bold", "--weight-heavy", "--app-font-text", "--app-font-mono"],
      ...["--app-contract-bg", "--app-contract-fg", "--app-contract-edge", "--app-contract-ring", "--app-contract-radius", "--focus-ring"],
      ...["--pos-soft", "--warn-soft", "--danger-soft", "--info-soft", "--accent-soft", "--accent-ink"],
    ];
    expect(names.filter((n) => !light.has(n))).toEqual([]);
  });

  it("keeps the type scale rising and the radii in the kit's grammar", () => {
    const px = (n: string) => Number(/^(\d+(?:\.\d+)?)px$/.exec(light.get(n)!)?.[1]);
    const scale = ["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"].map(px);
    expect(scale.every((v, i) => i === 0 || v > scale[i - 1]!)).toBe(true);
    for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(light.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
  });

  it("gives the dark theme a value for every colour that changes with it", () => {
    const dark = new Map<string, string>();
    for (const b of blocks(/:root\[data-theme="dark"\]/)) for (const [k, v] of b) dark.set(k, v);
    for (const n of ["--bg", "--surface", "--surface-2", "--surface-3", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--jn-accent", "--jn-accent-fg", "--jn-accent-ink", "--accent-soft", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--shadow-color", "--app-contract-bg", "--app-contract-fg", "--app-contract-ring", "--focus-ring"]) {
      expect(dark.has(n), n).toBe(true);
    }
  });

  it("under a worn skin (a package's or a built-in one), draws the accent's words, its tint, the header's glass and the soft scrim from the skin's own names", () => {
    const worn = new Map<string, string>();
    for (const b of blocks(/:root\[data-kit-skin\],\s*:root\[data-skin\]/)) for (const [k, v] of b) worn.set(k, v);
    expect(Object.fromEntries(worn)).toEqual({
      "--accent-ink": "var(--accent)",
      "--jn-tint": "var(--accent)",
      "--surface-header": "color-mix(in srgb, var(--surface) 84%, transparent)",
      "--scrim-soft": "color-mix(in srgb, var(--bg) 72%, transparent)",
    });
    const wornDark = new Map<string, string>();
    for (const b of blocks(/:root\[data-kit-skin\]\[data-theme="dark"\],\s*:root\[data-skin\]\[data-theme="dark"\]/)) for (const [k, v] of b) wornDark.set(k, v);
    expect([...wornDark.keys()].sort()).toEqual(["--jn-tint", "--scrim-soft", "--surface-header"]);
    // A name, never a colour: the skin's own values come through, and the kitchen's own look is untouched.
    for (const v of [...worn.values(), ...wornDark.values()]) expect(v).not.toMatch(/#|\brgba?\(|\bhsla?\(/);
  });
});
