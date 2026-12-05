/**
 * A BUILT-IN SKIN'S COLOURS AS THE PAGE RESOLVES THEM, FOR ITS TESTS (never bundled: only the skins'
 * `tokens.test.ts` and `skins.test.ts` import it).
 *
 * The cascade a diner gets while a skin is worn: the kitchen's own blocks (`src/styles/tokens.css`, light, then its
 * dark one, then the names every worn skin re-points, `:root[data-skin]`), then the skin's light block, then its dark
 * one. Each value is resolved as the browser does (var, color-mix premultiplied, rgba), and a colour drawn on a
 * ground is flattened onto it, the ground onto the page, the page onto white: the number measured is the one a diner
 * sees. Maker Shop's, Print Shop's, Bookings' and Hotel's skins measure themselves the same way.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

export function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

const blocks = (source: string, selector: RegExp) => [...source.matchAll(selector)].map((m) => declarationsIn(m[1]!));

const PAGE = read("src/styles/tokens.css");
const PAGE_LIGHT = blocks(PAGE, /(?:^|\n):root\s*\{([^}]*)\}/g);
const PAGE_DARK = blocks(PAGE, /(?:^|\n):root\[data-theme="dark"\]\s*\{([^}]*)\}/g);
/** What every worn skin re-points (`:root[data-skin]`, the kit's skin's twin): the accent as words, the tint, the header's glass. */
const UNDER_LIGHT = blocks(PAGE, /:root\[data-skin\]\s*\{([^}]*)\}/g);
const UNDER_DARK = blocks(PAGE, /:root\[data-skin\]\[data-theme="dark"\]\s*\{([^}]*)\}/g);

export type Theme = "light" | "dark";
export type Rgba = { r: number; g: number; b: number; a: number };

/** A skin's own blocks, read from its `tokens.css`. */
export function skinBlocks(id: string) {
  const css = read(`src/diner/skins/${id}/tokens.css`);
  return {
    css,
    light: blocks(css, new RegExp(`(?:^|\\n):root\\[data-skin="${id}"\\]\\s*\\{([^}]*)\\}`, "g")),
    dark: blocks(css, new RegExp(`:root\\[data-skin="${id}"\\]\\[data-theme="dark"\\]\\s*\\{([^}]*)\\}`, "g")),
    media: blocks(css, new RegExp(`@media \\(prefers-color-scheme: dark\\)\\s*\\{\\s*:root\\[data-skin="${id}"\\]:not\\(\\[data-theme="light"\\]\\)\\s*\\{([^}]*)\\}`, "g")),
  };
}

/** The page's values while the skin is worn, in the cascade's order. */
export function tokensFor(id: string, theme: Theme): Map<string, string> {
  const skin = skinBlocks(id);
  const layers = theme === "light" ? [PAGE_LIGHT, UNDER_LIGHT, skin.light] : [PAGE_LIGHT, PAGE_DARK, UNDER_LIGHT, UNDER_DARK, skin.light, skin.dark];
  const table = new Map<string, string>();
  for (const layer of layers) for (const block of layer) for (const [k, v] of block) table.set(k, v);
  return table;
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

/** A list's items at the top level: a comma inside parentheses does not split. */
export function topLevel(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let item = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(item.trim());
      item = "";
    } else item += ch;
  }
  return [...out, item.trim()];
}

export const hexOf = (c: Rgba) => `#${[c.r, c.g, c.b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

export const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

/** The colour tokens a skin sets, as the kit names them. */
export const COLOURS = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"];

/** One theme of a worn skin, measured. */
export function measure(id: string, theme: Theme) {
  const tokens = tokensFor(id, theme);
  const color = (name: string) => resolve(`var(${name})`, tokens);
  const page = flatten(color("--bg"), WHITE);
  /** A ground as drawn: onto the page, the page onto white. */
  const ground = (name: string) => flatten(color(name), name === "--bg" ? WHITE : page);
  /** A colour drawn on a ground: its transparency flattened onto it. */
  const on = (fg: string, under: Rgba) => ratio(flatten(color(fg), under), under);
  const hex: Record<string, string> = {};
  for (const name of COLOURS) hex[name] = hexOf(ground(name));
  hex["--scrim-photo"] = tokens.get("--scrim-photo")!;
  return { tokens, color, ground, on, hex };
}

/** Each `@font-face` in a skin's sheet: its family, its file, the letters it covers, how it shows. */
export function facesOf(id: string) {
  const sheet = read(`src/diner/skins/${id}/${id}.css`);
  return [...sheet.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => ({
    family: /font-family:\s*"([^"]+)"/.exec(m[1]!)![1]!,
    style: /font-style:\s*(\w+)/.exec(m[1]!)?.[1] ?? "normal",
    url: /url\("([^"]+)"\)/.exec(m[1]!)![1]!,
    range: /unicode-range:\s*([^;]+);/.exec(m[1]!)?.[1] ?? "",
    display: /font-display:\s*(\w+)/.exec(m[1]!)?.[1],
  }));
}
