// @vitest-environment happy-dom
/**
 * THE ORDER PAGE DRAWN WITH A SKIN ON, held by the kit's own checks
 * (`@adminiumjs/skin-kit/testing`) over the demo's Juniper Kitchen:
 *
 *   - on the home page (a free screen) the skin draws its own slots: its
 *     hero, its featured dishes, the reused dish card for each, "Popular" only
 *     on a dish the kitchen marks popular, and the VAT line placed and drawn
 *     as off outside EU mode;
 *   - a skin's link is the page's own navigation (a dish's card opens its
 *     sheet), at the screen's address for a new tab;
 *   - on a rules screen (checkout) no slot of the home page draws, the main
 *     content carries the kit's mark and no slot inside it, the order button
 *     sits outside every slot, and no kit token is set in a `style`; a dish's
 *     sheet and the cart's drawer carry the mark too, over a free screen;
 *   - with the skin dropped, the kitchen's own look draws every slot again.
 *
 * Whether a skin's header keeps the page's hosts readable is measured in a
 * real browser (the contract's Chromium run): happy-dom lays nothing out, so
 * the kit draws the kitchen's own header here, as it must for a host it can't
 * see.
 */
import { contractButtonProblems, inlineTokenProblems, rulesScreenProblems } from "@adminiumjs/skin-kit/testing";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import DinerApp from "../../app/DinerApp.tsx";
import { setSources } from "../../data/sources.ts";
import { DemoAdminium } from "../../demo/adminium.ts";
import { I18nProvider, setHostLocale } from "../../i18n/index.tsx";
import { addSheetToCart, loadDiner, openSheet, replaceCart, setDrawer, useDiner } from "../../state/diner.ts";
import { goDiner, useUi, type DinerView } from "../../state/ui.ts";
import { SKIN } from "./kit.tsx";
import { at, likeABrowser, SMALL_BASE, smallEntry, smallSkin } from "./testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReactRoot | null = null;
let host: HTMLElement;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

/** The order page over the demo's kitchen, on a screen. */
async function draw(view: DinerView, setup: () => void = () => undefined): Promise<void> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <DinerApp link={null} />
      </I18nProvider>,
    );
  });
  await settle();
  setup();
  await act(async () => goDiner(view));
  await settle();
}

const slots = (): string[] => Array.from(host.querySelectorAll("[data-slot]"), (el) => el.getAttribute("data-slot")!);

beforeAll(async () => {
  at("/apps/ordering/customer/");
  likeABrowser();
  const served = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => (String(input) === `${SMALL_BASE}skin.json` ? new Response(JSON.stringify(smallSkin())) : new Response("", { status: 404 }))) as typeof fetch;
  try {
    // The order page's own start-up, as its start on a real Adminium runs it with the config's entry.
    await SKIN.boot(smallEntry());
  } finally {
    globalThis.fetch = served;
  }
  expect(SKIN.getState().skin?.config.key).toBe("local-small-skin");
});

beforeEach(async () => {
  setHostLocale("en-US");
  const demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ persona: "diner", mobileMenu: false, category: "all" });
  useDiner.setState({ drawer: false, sheet: null });
  replaceCart([]);
  await loadDiner();
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});

describe("the order page with a skin on", () => {
  it("lets the skin draw the home page's hero and featured dishes, a card for each, Popular only where the kitchen marks it", async () => {
    await draw("home");
    expect(host.querySelector('[data-slot="home.hero"] h1')?.textContent).not.toBe("");
    const featured = host.querySelector('[data-slot="home.featured"]');
    const cards = Array.from(featured?.querySelectorAll('[data-kit-slot="dish.card"], [data-slot="dish.card"]') ?? []);
    expect(cards.length).toBeGreaterThan(1);
    const popular = Array.from(featured!.querySelectorAll("h3"))
      .filter((h) => h.parentElement?.textContent?.includes("Popular") === true)
      .map((h) => h.textContent)
      .sort();
    expect(popular).toEqual(["Build your own pizza", "Signature grain bowl"]);
    // The VAT line is placed and drawn as off: the kitchen is not in EU mode.
    expect(featured!.querySelector('[data-kit-host="vat"]')?.hasAttribute("data-kit-host-off")).toBe(true);
    expect(host.querySelector("main#main")?.hasAttribute("data-kit-rules-main")).toBe(false);
  });

  it("follows a skin's link with the page's own navigation: a dish's card opens its sheet, at the menu's address", async () => {
    await draw("home");
    const link = host.querySelector<HTMLAnchorElement>('[data-slot="home.featured"] a.sk-dish, [data-slot="home.featured"] a')!;
    // The page's base here is `/` (vitest's build has no mount baked in, as on a kitchen's own domain).
    expect(link.getAttribute("href")).toBe("/menu");
    await act(async () => link.click());
    await settle();
    expect(useDiner.getState().sheet).not.toBeNull();
    // The sheet holds a price and the press that adds: the page's own faces under a skin.
    expect(host.querySelector('[role="dialog"]')?.getAttribute("data-kit-rules-main")).toBe("");
  });

  it("keeps a rules screen's main the kitchen's own: no slot in it, the order button outside every slot", async () => {
    await draw("checkout", () => {
      const cookie = useDiner.getState().data!.menu.dishes.find((d) => d.name === "Brown butter cookie")!;
      openSheet(cookie.id);
      addSheetToCart();
    });
    expect(slots().filter((s) => s !== "header" && s !== "footer")).toEqual([]);
    expect(host.querySelector("main#main")?.hasAttribute("data-kit-rules-main")).toBe(true);
    expect(host.querySelector("[data-kit-contract]")).not.toBeNull();
    expect(rulesScreenProblems(host)).toEqual([]);
    expect(contractButtonProblems(host)).toEqual([]);
    expect(inlineTokenProblems(host)).toEqual([]);
  });

  it("puts the cart's drawer in the kitchen's own faces over a free screen", async () => {
    await draw("home", () => setDrawer(true));
    await act(async () => setDrawer(true));
    await settle();
    expect(host.querySelector("aside[role=dialog]")?.getAttribute("data-kit-rules-main")).toBe("");
  });

  it("draws the kitchen's own look in every slot once the skin is dropped", async () => {
    await act(async () => SKIN.drop());
    await draw("home");
    expect(slots().filter((s) => s !== "dish.card")).toEqual(["header", "home.hero", "home.strip", "home.featured", "home.categories", "home.hours", "home.findus", "footer"]);
    expect(host.querySelector('[data-slot="home.hero"] .sk-hero')).toBeNull();
    expect(host.querySelector('[data-slot="home.featured"] [data-legal="vat-note"], [data-slot="home.featured"] .jn-feat')).not.toBeNull();
  });
});
