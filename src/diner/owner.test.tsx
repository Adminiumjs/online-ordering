/**
 * THE OWNER'S THEME ON THE ORDER PAGE, as the server renderer draws it from the
 * demo's own Juniper Kitchen: the home page's sections in the owner's order
 * (a hidden one gone from the page, the nav and the footer, an unseen heading
 * when the hero is hidden), the announcement above the header on every
 * screen in each look, its link left out when it points at a hidden section,
 * the footer's own lines in the © line's place and the links elsewhere, and a
 * skin preview's unsaved values read as the saved row is, with its band.
 */
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../data/sources.ts", async (load) => {
  const real = await load<typeof import("../data/sources.ts")>();
  return { ...real, useNow: () => real.sources().clock.now() };
});

import DinerApp from "../app/DinerApp.tsx";
import { showPreview, stopPreview } from "../app/preview.ts";
import { setSources } from "../data/sources.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { loadDiner, useDiner } from "../state/diner.ts";
import { goDiner, useUi, type DinerView } from "../state/ui.ts";
import type { SkinId } from "./skins/looks.ts";

let demo: DemoAdminium;

const OWNER = {
  home_sections: "hero,featured,-strip,findus,-hours,sections",
  announcement_text: "Summer bowls are back, Fridays only.",
  announcement_link: "hours",
  announcement_link_label: "See the hours",
  footer_contact: "112 Junction Ave, Riverside\nhello@juniper.example",
  footer_links: "Instagram https://instagram.com/juniper\nFacebook javascript:alert(1)",
};

async function owner(values: Record<string, unknown>): Promise<void> {
  demo.world.update("settings", demo.world.settings().id, values);
  await loadDiner();
}

beforeEach(async () => {
  setHostLocale("en-US");
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ mobileMenu: false, category: "all" });
  useDiner.setState({ drawer: false, sheet: null });
  await loadDiner();
});

afterEach(() => stopPreview());

async function page(view: DinerView, skin: SkinId = "kitchen"): Promise<string> {
  if (skin !== "kitchen") await owner({ skin });
  goDiner(view);
  Object.assign(useUi.getInitialState(), useUi.getState());
  Object.assign(useDiner.getInitialState(), useDiner.getState());
  return renderToString(
    <I18nProvider>
      <DinerApp link={null} />
    </I18nProvider>,
  );
}

const slotsIn = (html: string) => [...html.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1]!).filter((s) => s !== "dish.card");

describe("the owner's theme on the order page", () => {
  it("draws the page as it ships while the owner sets nothing", async () => {
    const html = await page("home");
    expect(slotsIn(html)).toEqual(["header", "home.hero", "home.strip", "home.featured", "home.categories", "home.hours", "home.findus", "footer"]);
    expect(html).not.toContain('class="jn-ann"');
    expect(html).toContain("jn-foot-line");
  });

  it("draws the home page's sections in the owner's order, the hidden ones nowhere", async () => {
    await owner(OWNER);
    const html = await page("home");
    expect(slotsIn(html)).toEqual(["announcement", "header", "home.hero", "home.featured", "home.findus", "home.categories", "footer"]);
    expect(html).not.toContain('id="jn-hours"');
    expect(html).toContain('id="jn-findus"');
    // The footer's column and the nav no longer offer the hidden hours; finding the kitchen stays.
    const foot = html.slice(html.indexOf('data-slot="footer"'));
    expect(foot).not.toContain(">Hours<");
    expect(foot).toContain(">Find us<");
    // The hero's second press goes where the hours would have been: finding the kitchen.
    expect(html.slice(html.indexOf('data-slot="home.hero"'), html.indexOf('data-slot="home.featured"'))).toContain("Find us");
  });

  it("names the kitchen in an unseen heading when the hero is hidden", async () => {
    await owner({ home_sections: "-hero" });
    const html = await page("home");
    expect(slotsIn(html)).not.toContain("home.hero");
    expect(html).toMatch(/<h1 class="jn-sr">Juniper Kitchen<\/h1>/);
  });

  it("draws the announcement above the header on every screen, a rules screen too, its link dropped while it points at a hidden section", async () => {
    await owner(OWNER);
    for (const view of ["home", "menu", "checkout"] as const) {
      const html = await page(view);
      expect(html.indexOf('data-slot="announcement"'), view).toBeLessThan(html.indexOf('data-slot="header"'));
      expect(html).toMatch(/<div role="region" aria-label="Announcement" class="jn-ann">/);
      expect(html).toContain("Summer bowls are back, Fridays only.");
      expect(html).not.toContain("See the hours");
    }
    await owner({ announcement_link: "menu", announcement_link_label: "Order a bowl" });
    expect(await page("home")).toMatch(/<a href="menu" class="jn-ann-link">Order a bowl<\/a>/);
    await owner({ announcement_on: false });
    expect(await page("home")).not.toContain('data-slot="announcement"');
  });

  it("draws each built-in skin's announcement on its own ground, marked for its focus ring", async () => {
    await owner({ ...OWNER, announcement_link: "menu" });
    expect(await page("home", "soft")).toMatch(/class="sk-ann" data-on="accent-2"/);
    expect(await page("home", "poster")).toMatch(/class="sk-ann" data-on="accent"/);
    expect(await page("home", "board")).toMatch(/class="sk-ann" data-on="accent"/);
  });

  it("draws the owner's lines in the © line's place and only the links that check, in every look", async () => {
    await owner(OWNER);
    for (const [skin, prefix] of [["kitchen", "jn"], ["soft", "sk"], ["board", "sk"]] as const) {
      const html = await page("home", skin);
      expect(html, skin).toContain(`${prefix}-own-line`);
      expect(html, skin).toContain("hello@juniper.example");
      expect(html, skin).not.toContain(`${prefix}-foot-line`);
      expect(html, skin).toMatch(/<a href="https:\/\/instagram.com\/juniper" class="[a-z]+-social-link" rel="noopener noreferrer">Instagram<\/a>/);
      expect(html, skin).not.toContain("javascript:");
    }
  });

  it("reads a skin preview's unsaved values as a saved row, and marks the tab", async () => {
    showPreview({ skin: "board", announcement_text: "Not live yet", home_sections: "-featured", heading_face: "<b>" });
    const html = await page("home");
    expect(html).toContain('aria-label="Preview: not live"');
    expect(html).toContain("Not live yet");
    expect(slotsIn(html)).not.toContain("home.featured");
    // A value that fails its check is left as saved.
    expect(html).not.toContain("&lt;b&gt;");
    stopPreview();
    expect(await page("home")).not.toContain("Preview: not live");
  });
});
