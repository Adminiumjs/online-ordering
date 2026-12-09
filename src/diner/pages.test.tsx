/**
 * The kitchen's Landing pages on the order page: the config's `pages` taken
 * only as two paths on the page's host (the list's may name the site format,
 * `?v=2`), the read asking for each page in that format (`?v=2`) and taking
 * its answers only as a one-page site document or the kit's version 1
 * document, a page's route id, and the order page drawing a live page at
 * `/pages/<address>` inside its header and footer (in the site format, or in
 * version 1 from a server that still sends it), naming it in the nav and
 * the footer (the phone menu in the visual run), and answering a draft (or an address nobody
 * made, or an install with no Landing pages) with its own not-found page.
 */
import { readShopPage } from "@adminiumjs/skin-kit";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../data/sources.ts", async (load) => {
  const real = await load<typeof import("../data/sources.ts")>();
  return { ...real, useNow: () => real.sources().clock.now() };
});

import DinerApp from "../app/DinerApp.tsx";
import { ownerPages, pageEntry, pagesOf, readPages, servedPage, type ServedPage } from "../app/pages.ts";
import type { DinerPort } from "../data/ports.ts";
import { setSources } from "../data/sources.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { demoPage, demoPageList, servePages } from "../demo/pages.ts";
import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { loadDiner, useDiner } from "../state/diner.ts";
import { forgetPages, readPage, readPageList, usePages } from "../state/pages.ts";
import { goDiner, useUi } from "../state/ui.ts";
import { pathOfRoute } from "./skin/kit.tsx";
import { hrefOf, pageRoute, routeOf } from "./skin/routes.ts";

const NOT_FOUND = "That page isn&#x27;t on the menu.";

/** "Our story" as a server without sites (or an Adminium before 0.3.96) serves it: version 1. */
const STORY_V1: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How a wood oven on Junction Ave became Juniper Kitchen.",
  language: "en-US",
  blocks: [
    { id: "hero", kind: "hero", heading: "Our story", text: "How one wood oven on Junction Ave became a kitchen the whole street orders from." },
    { id: "start", kind: "heading", text: "It started with the oven" },
    { id: "start-text", kind: "text", text: "In 2014 we found a bakery's old wood oven behind a shuttered shop on the corner of 3rd, and built a kitchen around it." },
    { id: "how", kind: "features", title: "How we cook", items: [{ icon: "leaf", heading: "From the market", text: "Greens and grains from the Saturday market." }] },
  ],
};

beforeEach(async () => {
  setHostLocale("en-US");
  const demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ mobileMenu: false, category: "all" });
  usePages.setState({ list: [], read: {} });
  await loadDiner();
});

afterEach(() => servePages(false));

/** The order page at a page's address, with the demo's Landing pages served or not. */
async function at(address: string, served: boolean): Promise<string> {
  servePages(served);
  await readPageList();
  await readPage(address);
  goDiner("page", { page: address });
  Object.assign(useUi.getInitialState(), useUi.getState());
  Object.assign(useDiner.getInitialState(), useDiner.getState());
  Object.assign(usePages.getInitialState(), usePages.getState());
  return renderToString(
    <I18nProvider>
      <DinerApp link={null} />
    </I18nProvider>,
  );
}

describe("where the pages are read", () => {
  it("takes the config's pages only as two paths on the page's host, the list's in the site format or as before", () => {
    const mine = { base: "/apps/ordering/customer/_pages/", list: "/apps/ordering/customer/_pages/index.json?v=2" };
    expect(pagesOf(mine)).toEqual(mine);
    // A server without sites names the list as it always did.
    const before = { base: "/apps/ordering/customer/_pages/", list: "/apps/ordering/customer/_pages/index.json" };
    expect(pagesOf(before)).toEqual(before);
    for (const bad of [null, "x", [], { base: "https://evil.example/_pages/", list: "/x" }, { base: "//evil.example/", list: "/x" }, { base: "/_pages", list: "/x" }, { base: "/_pages/", list: 3 }, { base: "/_pages/", list: "/x?v=3" }, { base: "/_pages/?v=2", list: "/x" }]) expect(pagesOf(bad), JSON.stringify(bad)).toBeNull();
  });

  it("takes a list's entries, and a page only as a one-page site document or the kit's version 1 document", () => {
    expect([{ address: "our-story", title: " Our story ", language: "en-US" }, { address: "Not Ok", title: "x" }, { address: "x", title: "" }, null].flatMap(pageEntry)).toEqual([{ address: "our-story", title: "Our story", language: "en-US" }]);
    const site = demoPage("our-story")!;
    expect(servedPage(site)).toBe(site);
    expect(servedPage(STORY_V1)).toBe(STORY_V1);
    const doc = site as unknown as Record<string, unknown>;
    for (const bad of [{ ...doc, v: 3 }, { ...doc, pages: [] }, { ...doc, pages: [{}, {}] }, { ...doc, words: [] }, { ...doc, words: null }, { ...doc, defaultLanguage: 1 }, { ...doc, languages: "en-US" }]) expect(servedPage(bad), JSON.stringify(bad).slice(0, 80)).toBeNull();
    for (const bad of [{ ...STORY_V1, v: 2 }, { v: 1, title: "x", description: "", blocks: "no" }, { ...STORY_V1, language: 3 }, { title: "no blocks" }, null, []]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
  });

  it("has a demo page the kit reads as a served site-format page, and a version 1 one it still reads", () => {
    expect(readShopPage(demoPage("our-story"), { kind: "served" })).toMatchObject({ ok: true, format: 2 });
    expect(readShopPage(STORY_V1, { kind: "served" })).toMatchObject({ ok: true, format: 1 });
  });

  it("reads with the page's own cookies, never cached, and any failure as none", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      asked.push([url, init]);
      if (url.endsWith("index.json?v=2")) return new Response(JSON.stringify({ pages: demoPageList() }));
      if (url.endsWith("/our-story?v=2")) return new Response(JSON.stringify(demoPage("our-story")));
      if (url.endsWith("/as-before?v=2")) return new Response(JSON.stringify(STORY_V1));
      if (url.endsWith("/old-shape?v=2")) return new Response(JSON.stringify({ address: "old-shape", title: "Old", description: "x", blocks: [] }));
      return new Response("", { status: 404 });
    }) as typeof fetch;
    const read = readPages({ base: "/c/_pages/", list: "/c/_pages/index.json?v=2" }, fetchImpl);
    expect(await read.list()).toEqual(demoPageList());
    expect(await read.page("our-story")).toEqual(demoPage("our-story"));
    // A server without sites sends version 1 to the same ask: read as before.
    expect(await read.page("as-before")).toEqual(STORY_V1);
    expect(await read.page("old-shape")).toBeNull();
    expect(await read.page("catering")).toBeNull();
    expect(await read.page("../x")).toBeNull();
    expect(asked.every(([, init]) => init?.credentials === "same-origin" && init.cache === "no-store")).toBe(true);
    expect(asked.map(([url]) => url)).toEqual(["/c/_pages/index.json?v=2", "/c/_pages/our-story?v=2", "/c/_pages/as-before?v=2", "/c/_pages/old-shape?v=2", "/c/_pages/catering?v=2"]);
    const down = readPages({ base: "/c/_pages/", list: "/c/_pages/index.json" }, (async () => Promise.reject(new Error("down"))) as typeof fetch);
    expect([await down.list(), await down.page("our-story")]).toEqual([[], null]);
  });

  it("names the Landing pages first, then a skin's own at another address", () => {
    expect(ownerPages(demoPageList(), [{ address: "our-story", title: "Skin's story" }, { address: "catering", title: "Catering" }])).toEqual([
      { address: "our-story", title: "Our story" },
      { address: "catering", title: "Catering" },
    ]);
  });

  it("reads a page once while it is held, and again once the tab forgets them", async () => {
    servePages(true);
    const port = (await import("../data/sources.ts")).sources().diner as Required<DinerPort>;
    const spy = vi.spyOn(port, "landingPage");
    await readPage("our-story");
    await readPage("our-story");
    expect(spy).toHaveBeenCalledTimes(1);
    forgetPages();
    await readPage("our-story");
    expect(spy).toHaveBeenCalledTimes(2);
    // An address no page can have is none, never asked.
    await readPage("Not Ok");
    expect([spy.mock.calls.length, usePages.getState().read["Not Ok"]]).toEqual([2, null]);
  });
});

describe("a page's route", () => {
  it("opens the page screen at its own address", () => {
    routeOf(pageRoute("our-story"))?.();
    expect([useUi.getState().dinerView, useUi.getState().page]).toEqual(["page", "our-story"]);
    expect(routeOf("page:Not Ok")).toBeNull();
    expect(pathOfRoute("page:our-story")).toBe("pages/our-story");
    expect(pathOfRoute("page:")).toBeNull();
    expect(hrefOf(pageRoute("our-story"))).toBe("pages/our-story");
  });
});

describe("the order page at /pages/<address>", () => {
  it("draws a live page inside the header and the footer, and names it in the nav and the footer", async () => {
    const html = await at("our-story", true);
    expect(html).toContain("It started with the oven");
    expect(html).toMatch(/<article class="kit-page kit-page-site"[^>]*data-format="2"/);
    expect(html).toContain('data-slot="header"');
    expect(html).toContain('data-slot="footer"');
    // A free screen: no rules main.
    expect(html).toMatch(/<main id="main" class="jn-page-main">/);
    expect(html).toMatch(/aria-current="page">Our story</);
    expect(html).not.toContain(NOT_FOUND);
    // The footer's kitchen column ends with it.
    const footer = html.slice(html.indexOf('data-slot="footer"'));
    expect(footer).toContain(">Our story<");
  });

  it("draws a version 1 page as before, from a server that still sends one", async () => {
    servePages(true);
    await readPageList();
    usePages.setState({ read: { "our-story": STORY_V1 } });
    goDiner("page", { page: "our-story" });
    Object.assign(useUi.getInitialState(), useUi.getState());
    Object.assign(useDiner.getInitialState(), useDiner.getState());
    Object.assign(usePages.getInitialState(), usePages.getState());
    const html = renderToString(
      <I18nProvider>
        <DinerApp link={null} />
      </I18nProvider>,
    );
    expect(html).toMatch(/data-format="1"/);
    expect(html).toContain("It started with the oven");
    expect(html).toMatch(/aria-current="page">Our story</);
    expect(html).not.toContain(NOT_FOUND);
  });

  it("answers a draft, and an address nobody made, with the order page's own not-found page", async () => {
    for (const address of ["catering", "nobody-made-this"]) {
      const html = await at(address, true);
      expect(html).toContain(NOT_FOUND);
      expect(html).not.toContain("It started with the oven");
    }
  });

  it("shows no pages at all without the Landing pages add-on", async () => {
    const html = await at("our-story", false);
    expect(html).toContain(NOT_FOUND);
    expect(html).not.toContain(">Our story<");
    expect(usePages.getState().list).toEqual([]);
  });
});
