// @vitest-environment happy-dom
/**
 * WHAT THE ORDER PAGE TELLS ADMINIUM FOR THE VISITORS TAB (Adminium 0.3.97).
 *
 * The order page is drawn over the demo's kitchen, its door told to keep what
 * it is handed, and walked: each screen the diner is shown is named once, by
 * the manifest's customer route, never again on a re-render; opening a dish
 * reads that dish's one row (the look Adminium counts); nothing is named
 * before the menu is read or for a closed page's gate. The real door hands the
 * name to the public client's `pageSeen` and reads the dish by its key.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import DinerApp from "./DinerApp.tsx";
import { setGate } from "./gate.ts";
import { SCREENS, shownScreen } from "./visits.ts";
import { AdminiumDiner } from "../data/adminiumDiner.ts";
import { setSources } from "../data/sources.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { at, likeABrowser } from "../diner/skin/testing.ts";
import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { CUSTOMER_ROUTES } from "../manifest/build.ts";
import { closeSheet, loadDiner, openSheet, replaceCart, useDiner } from "../state/diner.ts";
import { goDiner, toast, useUi } from "../state/ui.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReactRoot | null = null;
let host: HTMLElement;
let demo: DemoAdminium;
let screens: string[];
let looks: string[];

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

async function draw(): Promise<void> {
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
}

const move = async (to: () => void): Promise<void> => {
  await act(async () => to());
  await settle();
};

const dishId = (name: string) => useDiner.getState().data!.menu.dishes.find((d) => d.name === name)!.id;

beforeAll(() => {
  at("/apps/ordering/customer/");
  likeABrowser();
});

beforeEach(async () => {
  setHostLocale("en-US");
  demo = new DemoAdminium();
  screens = [];
  looks = [];
  // The demo's door counts nothing; here it keeps what it is handed, as the real one hands it to Adminium.
  Object.assign(demo.diner, { seen: (screen: string) => screens.push(screen), looked: (id: unknown) => looks.push(String(id)) });
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ persona: "diner", dinerView: "home", mobileMenu: false, category: "all", page: null });
  useDiner.setState({ drawer: false, sheet: null });
  replaceCart([]);
  await loadDiner();
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
  setGate(null);
});

describe("the screens' names", () => {
  it("are each a customer route the manifest declares, so Adminium counts them", () => {
    for (const name of Object.values(SCREENS)) if (name !== null) expect(Object.keys(CUSTOMER_ROUTES), name).toContain(name);
    // Every screen but the gate and the not-found page has one.
    expect(Object.entries(SCREENS).filter(([, name]) => name === null).map(([view]) => view)).toEqual(["gate", "notfound"]);
  });

  it("name nothing before the menu is first read, and a page or legal page by which one it is", () => {
    expect(shownScreen("menu", null, false)).toBeNull();
    expect(shownScreen("menu", null, true)).toBe("menu");
    expect(shownScreen("page", "our-story", true)).toBe("page\nour-story");
    expect(shownScreen("legal", "terms", true)).toBe("legal\nterms");
    expect(shownScreen("gate", null, true)).toBeNull();
  });
});

describe("walking the order page", () => {
  it("names each screen once as the diner moves, and nothing on a re-render", async () => {
    await draw();
    expect(screens).toEqual(["home"]);
    await move(() => goDiner("menu"));
    await move(() => goDiner("large"));
    await move(() => goDiner("legal", { page: "terms" }));
    await move(() => goDiner("legal", { page: "privacy" }));
    expect(screens).toEqual(["home", "menu", "large", "legal", "legal"]);
    // A toast re-renders the page, and the same screen again is no new one.
    await move(() => toast("Saved"));
    await move(() => goDiner("legal", { page: "privacy" }));
    // The menu read again (as after a sign-in) leaves the screen as it was.
    await move(() => void loadDiner());
    expect(screens).toEqual(["home", "menu", "large", "legal", "legal"]);
    expect(looks).toEqual([]);
  });

  it("reads a dish's one row each time its sheet opens, and nothing while it stays open", async () => {
    await draw();
    await move(() => goDiner("menu"));
    const cookie = dishId("Brown butter cookie");
    await move(() => openSheet(cookie));
    await move(() => toast("Saved"));
    await move(() => closeSheet());
    await move(() => openSheet(cookie));
    expect(looks).toEqual([String(cookie), String(cookie)]);
    // Opening a dish is no new screen.
    expect(screens).toEqual(["home", "menu"]);
  });

  it("names nothing for a closed page's gate", async () => {
    setGate("closed");
    await draw();
    expect(host.querySelector("main")).not.toBeNull();
    expect(screens).toEqual([]);
  });

  it("sends nothing from a door that does not count (the demo)", async () => {
    delete (demo.diner as { seen?: unknown }).seen;
    delete (demo.diner as { looked?: unknown }).looked;
    await draw();
    await move(() => openSheet(dishId("Brown butter cookie")));
    expect(screens).toEqual([]);
    expect(looks).toEqual([]);
  });
});

describe("the door", () => {
  it("hands the screen's name to the customer key's client, and reads a dish by its key", async () => {
    const asked: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      asked.push(`${init?.method ?? "GET"} ${new URL(String(input)).pathname}`);
      return new Response(JSON.stringify({ data: { id: 7, name: "Brown butter cookie" } }), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    const diner = new AdminiumDiner({ baseUrl: "https://kitchen.example", publishableKey: "adm_pub_customer", tables: { menu_items: "ordering_menu_items" } }, { fetch: fetchImpl, storage: null });
    const pageSeen = vi.spyOn((diner as unknown as { customer: { pageSeen: (name: string) => void } }).customer, "pageSeen").mockImplementation(() => undefined);
    diner.seen("cart");
    expect(pageSeen).toHaveBeenCalledWith("cart");
    diner.looked(7);
    await vi.waitFor(() => expect(asked.filter((a) => a.includes("/records/"))).toEqual(["GET /api/v1/public/records/ordering_menu_items/7"]));
  });

  it("never throws when the read of a dish fails", async () => {
    const diner = new AdminiumDiner({ baseUrl: "https://kitchen.example", publishableKey: "adm_pub_customer" }, { fetch: (async () => { throw new TypeError("offline"); }) as typeof fetch, storage: null });
    expect(() => diner.looked(7)).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
});
