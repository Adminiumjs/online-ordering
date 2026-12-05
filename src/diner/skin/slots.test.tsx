/**
 * The order page's slots: where each is, what it is given, and what never is
 * one. Drawn by the server renderer from the demo's own Juniper Kitchen, as the
 * order page draws it, with no skin worn: each slot's wrapper (`data-slot`)
 * holds the kitchen's own drawing. The browser run (`e2e/visual/order.visual.ts`)
 * proves the drawing is the kitchen's, pixel for pixel.
 */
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
import { loadDiner, useDiner } from "../../state/diner.ts";
import { goDiner, useUi, type DinerView } from "../../state/ui.ts";
import { FREE_VIEWS } from "../Shell.tsx";
import { menuModel } from "../../lib/menu.ts";
import { useDishItem } from "./build.ts";
import { HOST_DRAWERS } from "./hosts.tsx";
import { KITCHEN, KITCHEN_LOOK_ID } from "./kitchen.tsx";
import { HOSTS, RULES_SLOTS, SLOT_HOSTS, type SlotId, type SlotProps } from "./props.ts";
import { ROUTES, routeOf } from "./routes.ts";
import { WORDS } from "./slot.tsx";

let demo: DemoAdminium;

beforeEach(async () => {
  setHostLocale("en-US");
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ mobileMenu: false, category: "all" });
  useDiner.setState({ drawer: false, sheet: null });
  await loadDiner();
});

/**
 * The server renderer reads a store's first state (zustand's server snapshot): the stores' first states are set to
 * what they hold now, so it draws the page as a browser would.
 */
function asServerSees(): void {
  Object.assign(useUi.getInitialState(), useUi.getState());
  Object.assign(useDiner.getInitialState(), useDiner.getState());
}

/** The demo's order page on a view, as the server renderer draws it. */
function page(view: DinerView): string {
  goDiner(view);
  asServerSees();
  return renderToString(
    <I18nProvider>
      <DinerApp link={null} />
    </I18nProvider>,
  );
}

const slotsIn = (html: string) => [...html.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1]!);
const mainOf = (html: string) => /<main[\s\S]*<\/main>/.exec(html)?.[0] ?? "";

describe("the slots", () => {
  it("cut the home page into the header, the hero, its strip, the featured dishes and their cards, the sections, the hours, finding the kitchen and the footer", () => {
    const html = page("home");
    const slots = slotsIn(html);
    expect(slots.filter((s) => s !== "dish.card")).toEqual(["header", "home.hero", "home.strip", "home.featured", "home.categories", "home.hours", "home.findus", "footer"]);
    // Every featured dish is a card slot inside the featured slot.
    const featured = html.slice(html.indexOf('data-slot="home.featured"'), html.indexOf('data-slot="home.categories"'));
    expect(slotsIn(featured).filter((s) => s === "dish.card").length).toBeGreaterThan(1);
    // The home page's anchors are the page's, round the hours' and finding the kitchen's slots: a look never carries them.
    expect(html).toMatch(/<div id="jn-hours" class="jn-anchor"><div class="jn-slot" data-slot="home.hours">/);
    expect(html).toMatch(/<div id="jn-findus" class="jn-anchor"><div class="jn-slot" data-slot="home.findus">/);
  });

  it("draw each dish of the menu as a card, and nothing else of the menu page", () => {
    const html = page("menu");
    expect(slotsIn(html).filter((s) => s !== "dish.card")).toEqual(["header", "footer"]);
    expect(slotsIn(html).filter((s) => s === "dish.card").length).toBeGreaterThan(4);
  });

  it("are only the header and the footer on a rules screen, never inside its main", () => {
    for (const view of ["cart", "checkout", "orders", "find", "large", "giftCard"] as const) {
      const html = page(view);
      expect(slotsIn(html), view).toEqual([...RULES_SLOTS]);
      expect(mainOf(html), view).not.toContain("data-slot");
      expect(mainOf(html), view).toContain('class="jk-rules jn-page-main"');
    }
  });

  it("keep the legal band and the order button outside every slot", () => {
    const html = page("home");
    const footer = html.indexOf('data-slot="footer"');
    expect(footer).toBeGreaterThan(0);
    // Nothing after the footer's slot belongs to it but its own markup: the band is the page's (none until the legal wiring).
    expect(html.slice(html.lastIndexOf("</footer>"))).not.toContain("data-slot");
  });

  it("are the same list in the kitchen's drawings, the words and the hosts", () => {
    const ids = Object.keys(KITCHEN).sort();
    expect(Object.keys(WORDS).sort()).toEqual(ids);
    expect(Object.keys(SLOT_HOSTS).sort()).toEqual(ids);
    expect(Object.keys(HOST_DRAWERS).sort()).toEqual([...HOSTS].sort());
    for (const id of ids) for (const host of SLOT_HOSTS[id as SlotId]) expect(HOSTS).toContain(host);
    for (const id of RULES_SLOTS) expect(ids).toContain(id);
    expect(KITCHEN_LOOK_ID).toBe("kitchen");
  });

  it("name the free screens; every other diner screen is a rules screen", () => {
    expect([...FREE_VIEWS]).toEqual(["home", "menu", "page", "notfound"]);
  });
});

describe("a slot's links", () => {
  it("go only where the page goes: its screens, its sections, a menu section and a dish", () => {
    for (const to of ROUTES) expect(routeOf(to), to).not.toBeNull();
    expect(routeOf("menu:12")).not.toBeNull();
    expect(routeOf("dish:7")).not.toBeNull();
    for (const to of ["menu:", "dish:", "dish:abc", "menu:1x", "https://example.com", "checkout", "track:", "kitchen", ""]) expect(routeOf(to), to).toBeNull();
  });

  it("open a dish's sheet and a menu section with the page's own navigation", () => {
    routeOf("menu:3")!();
    expect(useUi.getState().dinerView).toBe("menu");
    expect(useUi.getState().category).toBe(3);
    const dish = useDiner.getState().data!.menu.dishes[0]!;
    routeOf(`dish:${String(dish.id)}`)!();
    expect(useDiner.getState().sheet?.dishId).toBe(dish.id);
  });
});

describe("the kitchen's brand in the header", () => {
  const Header = KITCHEN.header;
  const draw = (brand: SlotProps["header"]["brand"]) => {
    asServerSees();
    return renderToString(
      <I18nProvider>
        <Header brand={brand} t={{}} />
      </I18nProvider>,
    );
  };

  it("draws the kitchen's initial and its name while its settings give no logo and no line", () => {
    const html = draw({ name: "Juniper Kitchen", logo: null, tagline: null });
    expect(html).toContain('class="jn-mark"');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("jn-brand-tagline");
  });

  it("draws the owner's logo in the initial's place (its name beside it) and the line under the name", () => {
    const html = draw({ name: "Juniper Kitchen", logo: { url: "https://example.test/logo.png", alt: "" }, tagline: "Bowls by the station" });
    expect(html).toContain('<img class="jn-brand-logo" src="https://example.test/logo.png" alt=""/>');
    expect(html).not.toContain('class="jn-mark"');
    expect(html).toMatch(/jn-head-name">Juniper Kitchen<\/span><span class="jn-brand-tagline">Bowls by the station<\/span>/);
  });
});

describe("a dish's card", () => {
  it("is given the dish's words, its price as a figure, its own hue and a route to its sheet", () => {
    let items: ReturnType<ReturnType<typeof useDishItem>>[] = [];
    function Probe() {
      const day = useDiner.getState().data!;
      const itemOf = useDishItem("2026-07-28", "2026-07-28");
      items = day.menu.dishes.filter((d) => d.online).map(itemOf);
      return null;
    }
    asServerSees();
    renderToString(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(items.length).toBeGreaterThan(4);
    for (const item of items) {
      expect(item.to).toMatch(/^dish:\d+$/);
      expect(item.price).toMatch(/\$\d/);
      expect(item.hue).toBeGreaterThanOrEqual(0);
      expect(item.aria).toContain(item.name);
    }
    // Popular is the kitchen's own mark, from its data: the sample marks two, every other dish is a no.
    expect(items.filter((item) => item.popular).map((item) => item.name).sort()).toEqual(["Build your own pizza", "Signature grain bowl"]);
  });

  it("reads a dish as not popular where the install's door does not serve the mark (one from before)", () => {
    const menu = menuModel({ categories: [], items: [{ id: 1, name: "Soup", price: 5, featured: true }], groups: [], options: [] });
    expect(menu.dishes[0]!.popular).toBe(false);
    expect(menuModel({ categories: [], items: [{ id: 1, name: "Soup", price: 5, popular: true }], groups: [], options: [] }).dishes[0]!.popular).toBe(true);
  });
});
