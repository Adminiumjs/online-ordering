/**
 * The kitchen's own look from its settings: its tagline reaches the header
 * slot, and its accent is held to AA in both themes before it reaches
 * the page, whatever was typed; an install that serves none of it (one from
 * before) reads as the page's own.
 */
import { contrast } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { brandCss, heldAccent, KITCHEN_LOOK } from "./brand.ts";
import { venueOf } from "./venue.ts";

const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];

describe("the kitchen's accent", () => {
  it("is the kitchen's own red while the owner sets none, or sets something that is no colour", () => {
    expect(brandCss(null)).toBeNull();
    expect(brandCss({ accent: null, accentDark: null })).toBeNull();
    expect(brandCss({ accent: "orange-ish", accentDark: "" })).toBeNull();
  });

  it("is held to AA in both themes: words on every ground and its own words on it", () => {
    const pair = heldAccent({ accent: "#ffd400", accentDark: null })!;
    expect(pair).not.toBeNull();
    for (const theme of ["light", "dark"] as const) {
      const look = KITCHEN_LOOK.tokens[theme];
      for (const g of GROUNDS) expect(contrast(pair[theme].accent, look[g]!), `${theme} on ${g}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(pair[theme].fg, pair[theme].accent), `${theme} words on it`).toBeGreaterThanOrEqual(4.5);
    }
    // A pale yellow cannot carry words in light: it was darkened, never taken as typed.
    expect(pair.light.accent).not.toBe("#ffd400");
  });

  it("keeps a colour that already reads as it was typed", () => {
    expect(heldAccent({ accent: "#0f5132", accentDark: "#9ee6b8" })).toEqual({ light: { accent: "#0f5132", fg: "#ffffff" }, dark: { accent: "#9ee6b8", fg: "#0f0f14" } });
  });

  it("writes the kitchen's own names only, never what was typed and never a skin's token", () => {
    const css = brandCss({ accent: "#0f5132", accentDark: "#9ee6b8" })!;
    expect(css).toContain("--jn-accent: #0f5132;");
    expect(css).toContain("--jn-accent-ink: #9ee6b8;");
    const names = [...new Set([...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1]))].sort();
    expect(names).toEqual(["--jn-accent", "--jn-accent-fg", "--jn-accent-ink", "--jn-tint"]);
    expect(brandCss({ accent: "#0f5132; } body { display: none", accentDark: null })).toBeNull();
  });
});

describe("the kitchen's settings row", () => {
  const row = { id: 1, venue_name: "Juniper Kitchen", tagline: "  Bowls and pizza by the station ", accent: "#0F5132", accent_dark: "" };

  it("hands the tagline and the accents to the page", () => {
    const v = venueOf(row);
    expect([v.tagline, v.accent, v.accentDark]).toEqual(["Bowls and pizza by the station", "#0F5132", null]);
  });

  it("reads an install that serves none of them (one from before) as the page's own", () => {
    const v = venueOf({ id: 1, venue_name: "Juniper Kitchen" });
    expect([v.tagline, v.accent, v.accentDark]).toEqual([null, null, null]);
  });
});
