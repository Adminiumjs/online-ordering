// @vitest-environment happy-dom
/**
 * The kitchen's legal texts on the order page, over the demo's kitchen (its sample texts published as version 1):
 * the band after the footer with only the pages written, the footer's read-only links, a legal page as a rules screen
 * through the small Markdown (text, never markup), "How your contract is made" folded above the total before the order
 * button and open on the terms page, the version shown sent with the order, and a moved version: nothing ordered, the
 * texts read again, the diner told, the next press sending the new number. And the kitchen's "texts still needed".
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import DinerApp from "../app/DinerApp.tsx";
import { setSources } from "../data/sources.ts";
import type { OrderBody } from "../data/wire.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { LawCards } from "../kitchen/Law.tsx";
import { ORDER_BUTTON } from "../legal/texts.ts";
import { lineKey, loadDiner, placeOrder, replaceCart, runQuote, setField, useDiner } from "../state/diner.ts";
import { useKitchen } from "../state/kitchen.ts";
import { openLegal, useLegal } from "../state/legal.ts";
import { goDiner, useUi, type DinerView } from "../state/ui.ts";
import { at, likeABrowser } from "./skin/testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReactRoot | null = null;
let host: HTMLElement;
let demo: DemoAdminium;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

/** The order page over the demo's kitchen, on a screen. */
async function draw(go: () => void): Promise<void> {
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
  await act(async () => go());
  await settle();
}

const view = (v: DinerView) => () => goDiner(v);
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

/** Kwame's order, priced: a grain bowl and a cookie, his details typed. */
async function kwame(): Promise<void> {
  const dish = (name: string) => useDiner.getState().data!.menu.dishes.find((d) => d.name === name)!.id;
  replaceCart([{ key: lineKey(dish("Brown butter cookie"), [], ""), dishId: dish("Brown butter cookie"), qty: 1, options: [], note: "" }]);
  setField("name", "Kwame");
  setField("email", "kwame.b@mail.example");
  await runQuote();
}

beforeAll(() => {
  at("/apps/ordering/customer/");
  likeABrowser();
});

beforeEach(async () => {
  setHostLocale("en-US");
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ persona: "diner", mobileMenu: false, category: "all", page: null });
  useLegal.setState({ moved: false, from: null });
  useDiner.setState({ drawer: false, sheet: null, placing: false, clientKey: null, placeError: null, pick: null, autoPick: true, quote: null });
  replaceCart([]);
  await loadDiner();
  await settle();
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});

describe("the legal band", () => {
  it("follows the footer outside every slot, linking only the pages written, each at its own address", async () => {
    await draw(view("home"));
    const band = host.querySelector("nav[data-kit-band]")!;
    expect(band.getAttribute("aria-label")).toBe("Legal");
    expect(band.closest("[data-slot]")).toBeNull();
    // After the footer's slot.
    const footer = host.querySelector('[data-slot="footer"]')!;
    expect(footer.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const links = Array.from(band.querySelectorAll("a"));
    expect(links.map((a) => a.textContent)).toEqual(["Legal notice", "Terms and conditions", "Privacy"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/legal/legal-notice", "/legal/terms", "/legal/privacy"]);
    await act(async () => links[1]!.click());
    await settle();
    expect([useUi.getState().dinerView, useUi.getState().page]).toEqual(["legal", "terms"]);
    expect(host.querySelector("nav[data-kit-band] a[aria-current=page]")?.textContent).toBe("Terms and conditions");
  });

  it("leaves out a page not written, and is not drawn at all while nothing is", async () => {
    demo.diner.legalTexts.publish({ terms: "Ours." });
    await act(async () => void (await import("../state/legal.ts")).readLegal());
    await draw(view("home"));
    expect(Array.from(host.querySelectorAll("nav[data-kit-band] a"), (a) => a.textContent)).toEqual(["Terms and conditions"]);
    await act(async () => root?.unmount());
    host.remove();
    demo.diner.legalTexts.clear();
    await act(async () => void (await import("../state/legal.ts")).readLegal());
    await draw(view("home"));
    expect(host.querySelector("nav[data-kit-band]")).toBeNull();
  });
});

describe("a legal page", () => {
  it("is a rules screen drawing the kitchen's text as text, and the terms page says how the contract is made", async () => {
    demo.diner.legalTexts.publish({ terms: "## Ordering\nWe cook it <script>alert(1)</script> for your time.\n\n- [Call us](tel:+15550142290)\n- [Bad](javascript:alert(1))", privacy: "Private." });
    await act(async () => void (await import("../state/legal.ts")).readLegal());
    await draw(() => openLegal("terms"));
    const main = host.querySelector("main#main")!;
    expect(main.hasAttribute("data-kit-rules-main")).toBe(true);
    expect(text(main.querySelector("h1"))).toBe("Terms and conditions");
    expect(text(main.querySelector(".jn-legal-text h2"))).toBe("Ordering");
    // Never markup: the script is words, and only a safe link is a link.
    expect(main.querySelector("script")).toBeNull();
    expect(text(main)).toContain("<script>alert(1)</script>");
    expect(Array.from(main.querySelectorAll(".jn-legal-text a"), (a) => a.getAttribute("href"))).toEqual(["tel:+15550142290"]);
    const steps = main.querySelector('section[data-legal="contract-steps"]')!;
    expect(text(steps.querySelector("h2"))).toBe("How your contract is made");
    expect(text(steps)).toContain(ORDER_BUTTON["en-US"]);
    // Opened from the band, there is no way back to checkout.
    expect(main.querySelector(".jn-legal-back")).toBeNull();
  });

  it("says a page is not written yet, in the kitchen's name, and an unknown page is not found", async () => {
    demo.diner.legalTexts.publish({ terms: "Ours." });
    await act(async () => void (await import("../state/legal.ts")).readLegal());
    await draw(() => openLegal("privacy"));
    expect(text(host.querySelector("main#main p.jn-legal-none"))).toBe("Juniper Kitchen has not written this page yet.");
    await act(async () => goDiner("legal", { page: "withdrawal" }));
    await settle();
    expect(host.querySelector(".jn-legal-page")).toBeNull();
    expect(host.querySelector(".jn-404")).not.toBeNull();
  });
});

describe("checkout", () => {
  it("folds how the contract is made above the total, before the order button, with the pages to read first", async () => {
    await kwame();
    await draw(view("checkout"));
    const before = host.querySelector('[data-legal="before-order"]')!;
    const fold = before.querySelector('details[data-legal="contract-steps"]')!;
    expect(fold.hasAttribute("open")).toBe(false);
    expect(text(fold.querySelector("summary"))).toBe("How your contract is made");
    const amount = before.querySelector('[data-legal="before-order-amount"]')!;
    const button = host.querySelector("[data-kit-contract]")!;
    expect(fold.compareDocumentPosition(amount) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(amount.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const read = before.querySelector('[data-legal="read-first"]')!;
    expect(Array.from(read.querySelectorAll("a"), (a) => a.textContent)).toEqual(["Terms and conditions", "Privacy"]);
    // A link from checkout leads back to it.
    await act(async () => (read.querySelector("a") as HTMLAnchorElement).click());
    await settle();
    expect(useUi.getState().dinerView).toBe("legal");
    await act(async () => (host.querySelector(".jn-legal-back") as HTMLButtonElement).click());
    await settle();
    expect(useUi.getState().dinerView).toBe("checkout");
  });

  it("sends the version shown with the order; a moved one orders nothing, reads the texts again, says so, and the next press sends the new number", async () => {
    await kwame();
    await draw(view("checkout"));
    const sent: (number | undefined)[] = [];
    const place = demo.diner.place.bind(demo.diner);
    vi.spyOn(demo.diner, "place").mockImplementation((body: OrderBody, key: string, opts?: { payNow?: boolean }) => {
      sent.push(body.legalVersion);
      return place(body, key, opts);
    });
    const orders = demo.world.all("orders").length;
    // The kitchen publishes again, three hours ago: past the two hours the version shown stays good for.
    demo.diner.legalTexts.publish(undefined, 3 * 60 * 60_000);
    let placed: unknown;
    await act(async () => {
      placed = await placeOrder("en-US");
    });
    await settle();
    expect(placed).toBeNull();
    expect(sent).toEqual([1]);
    expect(demo.world.all("orders")).toHaveLength(orders);
    expect(useLegal.getState().legal.version).toBe(2);
    const moved = host.querySelector("#jn-terms-moved")!;
    expect(moved.getAttribute("role")).toBe("alert");
    expect(text(moved)).toContain("Nothing is ordered yet");
    expect(text(moved)).toContain("“Order and pay”");
    expect(useDiner.getState().clientKey).toBeNull();
    await act(async () => {
      placed = await placeOrder("en-US");
    });
    expect(placed).not.toBeNull();
    expect(sent).toEqual([1, 2]);
    expect(useLegal.getState().moved).toBe(false);
  });

  it("sends no version while nothing is published", async () => {
    demo.diner.legalTexts.clear();
    await act(async () => void (await import("../state/legal.ts")).readLegal());
    await kwame();
    const sent: OrderBody[] = [];
    const place = demo.diner.place.bind(demo.diner);
    vi.spyOn(demo.diner, "place").mockImplementation((body: OrderBody, key: string, opts?: { payNow?: boolean }) => {
      sent.push(body);
      return place(body, key, opts);
    });
    expect(await placeOrder("en-US")).not.toBeNull();
    expect(sent[0]).not.toHaveProperty("legalVersion");
  });
});

describe("the kitchen screen", () => {
  // A page drawn on the server reads a store's first state: the state set here is made the first.
  const draw = () =>
    Object.assign(useKitchen.getInitialState(), useKitchen.getState()) &&
    renderToStaticMarkup(
      <I18nProvider>
        <LawCards />
      </I18nProvider>,
    );

  it("tells a manager the texts still needed in the legal kit's words, and where to write them; nothing when none are", () => {
    useKitchen.setState({ person: { name: "Sam", roles: ["manager"] }, settings: { id: 1, eu_on: null, home_country: "US", sells_eu: null, tax_mode: "added", set_up_at: null }, legalNeeds: { missing: ["legal_notice", "terms"], identityMissing: true } });
    const html = draw();
    expect(html).toContain('data-law="legal-needs"');
    expect(html).toContain("Legal texts this app still needs");
    expect(html).toContain("no legal notice");
    expect(html).toContain("no terms");
    expect(html).toContain("no business identity");
    expect(html).toContain("Write them in Adminium: Studio › Legal texts.");
    setHostLocale("de-DE");
    expect(draw()).toContain("kein Impressum");
    setHostLocale("en-US");
    useKitchen.setState({ legalNeeds: { missing: [], identityMissing: false } });
    expect(draw()).not.toContain('data-law="legal-needs"');
    useKitchen.setState({ legalNeeds: null });
    expect(draw()).not.toContain('data-law="legal-needs"');
    // Nothing for the kitchen role.
    useKitchen.setState({ person: { name: "Ana", roles: ["kitchen"] }, legalNeeds: { missing: ["privacy"], identityMissing: false } });
    expect(draw()).not.toContain('data-law="legal-needs"');
  });

  it("asks the demo's Adminium, which tells a manager what its sample still lacks", async () => {
    expect(await demo.kitchen.legalNeeds()).toEqual({ missing: [], identityMissing: false, importFailed: false });
    demo.diner.legalTexts.publish({ terms: "Ours." });
    expect(await demo.kitchen.legalNeeds()).toEqual({ missing: ["legal_notice", "privacy"], identityMissing: false, importFailed: false });
  });
});
