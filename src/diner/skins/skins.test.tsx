/**
 * THE BUILT-IN SKINS: which one the order page wears, what each draws, and
 * what none of them may reach.
 *
 *   - the kitchen's choice, its own when it chose none or something unknown;
 *     the demo's `?skin=` only in the demo build;
 *   - the kitchen's own keeps its id and draws every slot itself; each other
 *     skin draws every slot of the kitchen's;
 *   - every rule of a skin's sheet is scoped to it, on its own classes (drawn
 *     by its slots only), the page's own controls a slot places, or the free
 *     screens' own blocks (a built-in skin may restyle them, CD43);
 *   - no skin rule touches the order button, the legal band and texts, the
 *     lines above the button or a rules screen's main: they stay the
 *     kitchen's, coloured by the skin's tokens;
 *   - Poster's "Popular" sticker only on a dish the kitchen marks popular
 *     (CD50), and the theme switch behind the phone menu only in Soft (CD44);
 *   - the settings offer exactly these skins, the kitchen's own first.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The server renderer has no clock to subscribe to: the page's clock is read once, as the first paint reads it.
vi.mock("../../data/sources.ts", async (load) => {
  const real = await load<typeof import("../../data/sources.ts")>();
  return { ...real, useNow: () => real.sources().clock.now() };
});

import DinerApp from "../../app/DinerApp.tsx";
import { setSources } from "../../data/sources.ts";
import { DemoAdminium } from "../../demo/adminium.ts";
import { I18nProvider, setHostLocale } from "../../i18n/index.tsx";
import { SETTINGS_SELECT } from "../../manifest/public.ts";
import { TABLES } from "../../manifest/tables.ts";
import { loadDiner, useDiner } from "../../state/diner.ts";
import { goDiner, useUi } from "../../state/ui.ts";
import { DEMO } from "../../surface.ts";
import { SLOT_PROPS } from "../skin/props.ts";
import { THEME_BEHIND_MENU } from "./behind.ts";
import { skinOf } from "./choose.ts";
import { isSkinId, SKIN_IDS, skinFor } from "./index.ts";
import { LOOKS } from "./looks.ts";

const BUILT_IN = ["soft", "poster", "board"] as const;
const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const sheet = (id: string) => read(`src/diner/skins/${id}/${id}.css`);

/** Every rule's selectors in a sheet, `@font-face`, `@import` and `@media` heads aside, each selector of a list apart. */
function selectors(css: string): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    const head = m[1]!.trim().split("\n").at(-1)!.trim();
    if (head.startsWith("@") || head === "") continue;
    for (const one of head.split(/,(?![^(]*\))/)) out.push(one.trim());
  }
  return out;
}

/** The page's own classes a built-in skin may restyle: the controls a slot places, and the free screens' own blocks. */
const PAGE_CLASSES = ["jn-head-nav", "jn-head-link", "jn-head-cart", "jn-head-count", "jk-iconbtn", "jk-pill", "jn-mark", "jn-menu-title", "jn-menu-tabs", "jn-menu-grid", "jk-chip", "jn-404-title"];

/** What no skin rule may name (a `:not(…)` leaving one out aside). */
const LOCKED = /kit-contract|data-kit-contract|jn-order|data-kit-band|jn-band|data-legal|jn-legal|jn-steps|jn-terms-moved|kit-rules-main|jk-rules|jn-page-main|#main|jn-co-|jn-sheet|jn-drawer/;

describe("the skin the order page wears", () => {
  it("is the kitchen's choice, or its own", () => {
    expect(skinOf("poster", "")).toBe("poster");
    expect(skinOf("board", "")).toBe("board");
    expect(skinOf(null, "")).toBe("kitchen");
    expect(skinOf("postcard", "")).toBe("kitchen");
    expect(skinOf(42, "")).toBe("kitchen");
  });

  it("takes the address's skin only in the demo, and only one the page has", () => {
    expect(skinOf("soft", "?skin=board")).toBe(DEMO ? "board" : "soft");
    expect(skinOf("soft", "?skin=off")).toBe("soft");
    expect(skinOf(null, "?skin=editorial")).toBe("kitchen");
  });

  it("knows its ids, the kitchen's own first", () => {
    expect(SKIN_IDS).toEqual(["kitchen", "soft", "poster", "board"]);
    expect(isSkinId("board")).toBe(true);
    expect(isSkinId("look")).toBe(false);
  });

  it("moves the theme switch behind the phone menu in Soft only", () => {
    expect([...THEME_BEHIND_MENU]).toEqual(["soft"]);
  });
});

describe("what each skin draws", () => {
  it("leaves the kitchen's own drawings and sheet as they are", () => {
    expect(skinFor("kitchen").drawings).toEqual({});
    expect(skinFor("kitchen").sheet).toBeUndefined();
    expect(skinFor("kitchen").look).toBe(LOOKS.kitchen);
  });

  for (const id of BUILT_IN) {
    it(`${id} draws every slot of the kitchen's and loads its own sheet`, () => {
      expect(Object.keys(skinFor(id).drawings).sort()).toEqual(Object.keys(SLOT_PROPS).sort());
      expect(skinFor(id).sheet).toBeTypeOf("function");
      expect(skinFor(id).look).toBe(LOOKS[id]);
    });
  }
});

describe("the skins' sheets", () => {
  it("base.css scopes every rule to a built-in skin and styles only the skins' own classes", () => {
    const all = selectors(read("src/diner/skins/base.css"));
    expect(all.length).toBeGreaterThan(80);
    expect(all.filter((s) => !s.startsWith(":root[data-skin] "))).toEqual([]);
    expect(all.filter((s) => !/\.sk-/.test(s) && !PAGE_CLASSES.some((c) => s.includes(`.${c}`)))).toEqual([]);
    expect(all.filter((s) => LOCKED.test(s.replace(/:not\([^)]*\)/g, "")))).toEqual([]);
  });

  for (const id of BUILT_IN) {
    const all = selectors(sheet(id));

    it(`${id}: scopes every rule to the skin`, () => {
      expect(all.length).toBeGreaterThan(40);
      const scoped = (s: string) => s.startsWith(`:root[data-skin="${id}"] `) || s.startsWith(`:root[data-skin="${id}"]:lang(ar) `) || s.startsWith(`:root[dir="rtl"][data-skin="${id}"] `);
      expect(all.filter((s) => !scoped(s))).toEqual([]);
    });

    it(`${id}: styles only its own classes, the page's controls a slot places and the free screens' blocks`, () => {
      const page = all.flatMap((s) => [...s.matchAll(/\.((?:jn|jk)-[\w-]+)/g)].map((m) => m[1]!));
      expect([...new Set(page)].filter((c) => !PAGE_CLASSES.includes(c))).toEqual([]);
      expect(all.filter((s) => !/\.sk-|\.jn-|\.jk-/.test(s))).toEqual([]);
    });

    it(`${id}: never touches the order button, the legal band and texts, the lines above the button or a rules screen`, () => {
      expect(all.filter((s) => LOCKED.test(s.replace(/:not\([^)]*\)/g, "")))).toEqual([]);
    });

    it(`${id}: sets no token outside its tokens.css`, () => {
      expect(sheet(id).replace(/@font-face\s*\{[^}]*\}/g, "")).not.toMatch(/(^|[\s;{])--[\w-]+\s*:/);
    });
  }

  it("Soft keeps Pacifico (its display face) to the kitchen's name and the home page's heading (CD44)", () => {
    const display = [...sheet("soft").matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[2]!.includes("var(--font-display)")).flatMap((m) => selectors(`${m[1]!}{}`));
    expect(display.sort()).toEqual([':root[data-skin="soft"] .sk-brand', ':root[data-skin="soft"] .sk-hero-t']);
    // The family's base never draws Soft's 404 numeral or any heading but those two in the display face.
    expect(read("src/diner/skins/base.css").match(/font-family: var\(--font-display\)/g)?.length).toBe(2);
  });

  it("Poster's stickers lie flat under reduced motion (CD50)", () => {
    const css = sheet("poster");
    const reduced = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\}\s*$/.exec(css)![1]!;
    expect(reduced).toMatch(/\.sk-sticker,[\s\S]*\.sk-pop,[\s\S]*\{ transform: none; \}/);
  });
});

describe("the order page in each skin (server-drawn from the demo's kitchen)", () => {
  beforeEach(async () => {
    setHostLocale("en-US");
    const demo = new DemoAdminium();
    setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
    useUi.setState({ mobileMenu: false, category: "all" });
    useDiner.setState({ drawer: false, sheet: null });
    await loadDiner();
  });

  function home(skin: string | null): string {
    const data = useDiner.getState().data!;
    useDiner.setState({ data: { ...data, settings: { ...data.settings, skin } } });
    goDiner("home");
    Object.assign(useUi.getInitialState(), useUi.getState());
    Object.assign(useDiner.getInitialState(), useDiner.getState());
    return renderToString(
      <I18nProvider>
        <DinerApp link={null} />
      </I18nProvider>,
    );
  }

  it("draws the kitchen's own when it chose none", () => {
    const html = home(null);
    expect(html).toContain("jn-head");
    expect(html).not.toContain("sk-hdr");
  });

  for (const id of BUILT_IN) {
    it(`${id}: draws its own header, hero, cards and footer, and the order page's anchors stay the page's`, () => {
      const html = home(id);
      for (const part of ["sk-hdr", "sk-foot", id === "board" ? "sk-board-hero" : "sk-hero", "sk-dish-hit", "sk-htable", "sk-find"]) expect(html, part).toContain(part);
      expect(html).not.toContain('class="jn-head"');
      expect(html).toContain('id="jn-hours"');
      expect(html).toContain('id="jn-findus"');
    });
  }

  it("Poster draws \"Popular\" only on the dishes the kitchen marks popular, and the kitchen's own draws none", () => {
    const featured = useDiner.getState().data!.menu.dishes.filter((d) => d.featured && d.online);
    const popular = featured.filter((d) => d.popular).length;
    expect(popular).toBeGreaterThan(0);
    expect(popular).toBeLessThan(featured.length);
    expect(home("poster").match(/class="sk-pop"/g)?.length).toBe(popular);
    expect(home(null)).not.toContain("sk-pop");
  });
});

describe("the settings' choice", () => {
  it("offers the kitchen's own and the three skins, each named, empty being the kitchen's", () => {
    const settings = TABLES.find((t) => t.ref === "settings")!;
    const column = settings.columns.find((c) => c.ref === "skin")!;
    expect(column.type).toBe("enum");
    expect(column.enum).toEqual([...SKIN_IDS]);
    expect(column.nullable).toBe(true);
    expect(SETTINGS_SELECT).toContain("skin");
  });
});
