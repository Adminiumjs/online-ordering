/**
 * EVERY COLOUR PAIR A BUILT-IN SKIN IS HELD TO, MEASURED ON ITS OWN TOKENS
 * (test-only: each skin's `tokens.test.ts` runs it; never bundled).
 *
 * A skin's tokens are scoped to it, over the kitchen's own (`src/styles/tokens.css`):
 * what it leaves alone is the kitchen's. So the table here is the cascade a diner
 * gets (`measure.ts`): the kitchen's blocks, then the skin's, light and dark. On
 * it, the cases the family's skins are held to in Maker Shop, Print Shop,
 * Bookings and Hotel (their `tokens.test.ts`, the same cases), the kit's own
 * pairs (`aaPairs`), and the kitchen's own:
 *
 *   - the text tokens on the four grounds, 4.5:1;
 *   - a control's edge and the focus ring (the accent) on the four grounds, 3:1;
 *   - the accents' own words on them, 4.5:1;
 *   - each status tone on the kit's 12% chip and on the skin's own --*-soft, 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1, the scrim at .60 or more;
 *   - the accent on its own tint over every ground, 4.5:1 (the page draws the
 *     current place in the nav, "Today" in the hours and a few-left tag that way);
 *   - the kitchen's own: the danger and done buttons' words, the accent as
 *     words (`--accent-ink`, the skin's accent under a skin) on every ground;
 *   - the order button ("Order and pay"), whose colour follows the worn skin's
 *     accent (owner, 2026-12-03): its words on it, its ring on every ground;
 *
 * and the owner's accent, held by `../../app/brand.ts` to the skin's grounds
 * rather than the kitchen's, reads on every one of them in both themes.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { aaPairs, appAaPairs, contrast, holdOwnerTheme, type AppAaPair } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import type { HoldLook } from "@adminiumjs/skin-kit";
import { facesOf, flatten, hexOf, measure, ratio, skinBlocks, topLevel, WHITE } from "./measure.ts";

const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-ink", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

/** The colours a skin sets itself: every one must be its own, not the kitchen's left showing through. */
const OWN = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--jn-accent", "--jn-accent-fg", "--accent-soft", "--accent-2", "--accent-2-fg", "--pos", "--pos-soft", "--warn", "--warn-soft", "--danger", "--danger-soft", "--info", "--info-soft", "--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--scrim-photo", "--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--font-display", "--font-heading", "--font-text"];

/** The colours a skin sets again for dark. */
const DARK_OWN = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--jn-accent", "--jn-accent-fg", "--accent-soft", "--accent-2", "--accent-2-fg", "--pos", "--pos-soft", "--warn", "--warn-soft", "--danger", "--danger-soft", "--info", "--info-soft", "--shadow-color"];

/** The kitchen's own pairs on a skin: the danger button's words, the done button's words (fixed, the kitchen's). */
const KITCHEN_PAIRS: AppAaPair[] = [
  { fg: "--on-danger", on: "--danger", need: 4.5 },
  { fg: "--on-pos", on: "--pos", need: 4.5 },
];

export interface SkinSpec {
  id: string;
  name: string;
  look: HoldLook;
  /** How each face token's stack starts. */
  faces: { display: RegExp; heading: RegExp; text: RegExp };
  /** The generic families its stacks end on. */
  generic: string[];
  /** How many `@font-face` rules its sheet has. */
  faceCount: number;
  licences: string[];
  /** Its Arabic face, served for Arabic letters only. */
  arabic: string;
}

export function describeSkinTokens(spec: SkinSpec): void {
  const { id, name, look } = spec;
  const SKIN = skinBlocks(id);
  const worst: { theme: string; pair: string; ratio: number }[] = [];

  for (const theme of ["light", "dark"] as const) {
    describe(`${name}'s tokens, ${theme}`, () => {
      const { tokens, color, ground, on, hex } = measure(id, theme);
      const held = (pair: string, r: number) => {
        worst.push({ theme, pair, ratio: r });
        return r;
      };

      it("sets every token of its own, in its own blocks", () => {
        const own = new Map<string, string>();
        for (const m of SKIN.light) m.forEach((v, k) => own.set(k, v));
        expect(OWN.filter((n) => !own.has(n))).toEqual([]);
        if (theme === "dark") {
          const dark = new Map<string, string>();
          for (const m of SKIN.dark) m.forEach((v, k) => dark.set(k, v));
          expect(DARK_OWN.filter((n) => !dark.has(n))).toEqual([]);
        }
      });

      for (const g of GROUNDS) {
        it(`reads every text token on ${g} at 4.5:1`, () => {
          const low = TEXTS.map((t) => [t, held(`${t} on ${g}`, on(t, ground(g)))] as const).filter(([, r]) => r < 4.5);
          expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
        });
        it(`draws a control's edge and the focus ring on ${g} at 3:1`, () => {
          expect(held(`--border-control on ${g}`, on("--border-control", ground(g)))).toBeGreaterThanOrEqual(3);
          expect(held(`--focus-ring (the ring) on ${g}`, on("--focus-ring", ground(g)))).toBeGreaterThanOrEqual(3);
        });
        it(`reads the accent on its own tint over ${g} at 4.5:1`, () => {
          expect(held(`--accent on --accent-soft over ${g}`, on("--accent", flatten(color("--accent-soft"), ground(g))))).toBeGreaterThanOrEqual(4.5);
        });
        it(`rings the contract button on ${g} at 3:1`, () => {
          expect(held(`--app-contract-ring on ${g}`, on("--app-contract-ring", ground(g)))).toBeGreaterThanOrEqual(3);
        });
      }

      it("reads each accent's own words on it at 4.5:1, the contract button's among them", () => {
        expect(held("--accent-fg on --accent", on("--accent-fg", ground("--accent")))).toBeGreaterThanOrEqual(4.5);
        expect(held("--accent-2-fg on --accent-2", on("--accent-2-fg", ground("--accent-2")))).toBeGreaterThanOrEqual(4.5);
        expect(held("--app-contract-fg on --app-contract-bg", on("--app-contract-fg", ground("--app-contract-bg")))).toBeGreaterThanOrEqual(4.5);
      });

      it("colours the contract button in its own accent", () => {
        expect(hexOf(ground("--app-contract-bg"))).toBe(look.accent[theme]);
      });

      for (const s of STATUSES) {
        it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip and the skin's own ${s}-soft`, () => {
          const surface = ground("--surface");
          const derived = flatten({ ...color(s), a: 0.12 }, surface);
          expect(held(`${s} on its 12% chip`, ratio(color(s), derived))).toBeGreaterThanOrEqual(4.5);
          expect(held(`${s} on ${s}-soft`, on(s, flatten(color(`${s}-soft`), surface)))).toBeGreaterThanOrEqual(4.5);
        });
      }

      it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
        const scrim = color("--scrim-photo");
        expect(scrim.a).toBeGreaterThanOrEqual(0.6);
        expect(held("--scrim-fg on --scrim-photo over white", ratio(color("--scrim-fg"), flatten(scrim, WHITE)))).toBeGreaterThanOrEqual(4.5);
      });

      it("reads every pair the kit holds a skin to, and the kitchen's own", () => {
        const own = (t: "light" | "dark") => {
          const m = measure(id, t);
          return Object.fromEntries(["--on-danger", "--on-pos"].map((n) => [n, hexOf(flatten(m.color(n), m.ground("--surface")))]));
        };
        const all = { light: { ...measure(id, "light").hex, ...own("light") }, dark: { ...measure(id, "dark").hex, ...own("dark") } };
        const pairs = [...aaPairs(all), ...appAaPairs(all, KITCHEN_PAIRS)].filter((p) => p.theme === theme);
        // Every pair measured: the kit's 47 per theme and the kitchen's own, none dropped for a colour left unresolved.
        expect(pairs.length).toBe(47 + KITCHEN_PAIRS.length);
        expect(pairs.filter((p) => p.ratio < p.need).map((p) => `${p.fg} on ${p.on} ${p.ratio.toFixed(2)} < ${String(p.need)}`)).toEqual([]);
      });

      it("keeps the shadow colour at .6 or under and every shadow on it (or none at all)", () => {
        expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
        for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) {
          if (tokens.get(s) === "none") continue;
          for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
        }
      });

      it("writes its colours as #rrggbb and its radii in the kit's grammar", () => {
        for (const t of ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--jn-accent", "--jn-accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--scrim-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
        for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(tokens.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
      });

      it("names its own faces, and never the kitchen's locked ones", () => {
        expect(tokens.get("--font-display")).toMatch(spec.faces.display);
        expect(tokens.get("--font-heading")).toMatch(spec.faces.heading);
        expect(tokens.get("--font-text")).toMatch(spec.faces.text);
        expect([...SKIN.light, ...SKIN.dark].some((m) => m.has("--app-font-mono") || m.has("--font-mono") || m.has("--app-font-text"))).toBe(false);
      });

      it("never sets the order button's own tokens, nor its locked corners", () => {
        expect([...SKIN.light, ...SKIN.dark, ...SKIN.media].some((m) => [...m.keys()].some((k) => k.startsWith("--app-") || k.startsWith("--jn-contract")))).toBe(false);
      });

      it(`holds the owner's accent to ${name}'s grounds: whatever is typed reads on them`, () => {
        for (const typed of ["#ffcc00", "#3366ff", "#a83c62", "#f0f0f0", "#111111", "#7fd1b9"]) {
          const pair = holdOwnerTheme(look, { accent: typed }).accentPair!;
          const accent = pair[theme];
          for (const g of ["--accent-fg", "--bg", "--surface", "--surface-2", "--surface-3"]) {
            expect(contrast(accent, hex[g]!), `${typed} → ${accent} on ${g}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      });

      it("is the colours the hold keeps an owner's accent to (its look in `looks.ts`)", () => {
        for (const [token, value] of Object.entries(look.tokens[theme])) expect(value, `${theme} ${token}`).toBe(hex[token]);
        expect(look.accent[theme]).toBe(hex["--accent"]);
      });
    });
  }

  describe(`${name}'s dark theme`, () => {
    it("gives the same values for the device's preference as for the diner's choice", () => {
      expect(SKIN.media.length).toBe(1);
      expect(SKIN.dark.length).toBe(1);
      expect(Object.fromEntries(SKIN.media[0]!)).toEqual(Object.fromEntries(SKIN.dark[0]!));
    });

    it("sets in dark every colour the light block sets, so no light value reaches a dark page", () => {
      const light = [...SKIN.light[0]!.keys()].filter((k) => !/^--(radius|font|sk)-|^--scrim-/.test(k));
      expect(light.filter((k) => !SKIN.dark[0]!.has(k))).toEqual([]);
    });
  });

  describe(`${name}'s faces`, () => {
    const faces = facesOf(id);

    it("names only families its own sheet serves, and generic keywords", () => {
      const served = new Set(faces.map((f) => `"${f.family}"`));
      const generic = new Set(spec.generic);
      const light = measure(id, "light").tokens;
      for (const t of ["--font-display", "--font-heading", "--font-text"]) {
        const stray = light.get(t)!.split(",").map((f) => f.trim()).filter((f) => !served.has(f) && !generic.has(f));
        expect(stray, t).toEqual([]);
      }
    });

    it("serves each face from its own file, swapped in, with its licence beside it", () => {
      expect(faces.length).toBe(spec.faceCount);
      for (const face of faces) {
        expect(face.url).toMatch(new RegExp(`^/fonts/${id}/[a-z0-9-]+\\.woff2$`));
        expect(existsSync(join(process.cwd(), "public", face.url)), face.url).toBe(true);
        expect(face.display, face.url).toBe("swap");
      }
      for (const licence of spec.licences) {
        const text = readFileSync(join(process.cwd(), `public/fonts/${id}`, licence), "utf8");
        expect(text, licence).toContain("SIL Open Font License, Version 1.1");
      }
    });

    it(`serves ${spec.arabic} for Arabic letters only`, () => {
      const arabic = faces.filter((f) => f.family === spec.arabic);
      expect(arabic.length).toBe(1);
      expect(arabic[0]!.range).toMatch(/^U\+0600-06FF/);
      expect(arabic[0]!.range).not.toMatch(/U\+00|U\+01|U\+02/);
    });
  });

  describe(`${name}'s worst pairs`, () => {
    it("are printed, both themes", () => {
      const sorted = [...worst].sort((a, b) => a.ratio - b.ratio);
      const lines = (w: (typeof worst)[number]) => /border-control|ring/.test(w.pair);
      // The 3:1 pairs (an edge, a ring) and the 4.5:1 pairs (words), each at its lowest.
      const lowest = [...sorted.filter(lines).slice(0, 3), ...sorted.filter((w) => !lines(w)).slice(0, 4)];
      // eslint-disable-next-line no-console
      console.log(lowest.map((w) => `${id} ${w.theme} ${w.pair}: ${w.ratio.toFixed(2)}`).join("\n"));
      expect(lowest.length).toBeGreaterThan(0);
    });
  });
}
