// @vitest-environment happy-dom
/**
 * The kitchen's reviews on the order page, over the demo's kitchen (its four published reviews): the home page's block
 * after every section, the full page at `/reviews` with no kitchen filter, the review e-mail's page at `/review#<code>`
 * (the star chosen in the e-mail, the promise by the kitchen's switch, one review an order), the switch that hides them
 * all, and checkout's line and box while the kitchen asks for reviews.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import DinerApp from "../app/DinerApp.tsx";
import { setSources } from "../data/sources.ts";
import type { OrderBody } from "../data/wire.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { DEMO_REVIEW_LINK } from "../demo/reviews.ts";
import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { MESSAGES } from "../i18n/messages/index.ts";
import { RV_KEYS } from "../reviews-module/index.ts";
import { lineKey, loadDiner, placeOrder, replaceCart, runQuote, setField, setNoReview, useDiner } from "../state/diner.ts";
import { goDiner, useUi } from "../state/ui.ts";
import { RV_WORDS } from "./reviews.tsx";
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

/** What a reader sees: the module sets names apart with invisible isolates (FSI … PDI), left out here. */
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();

/** The kitchen's settings changed, and the order page reading them again. */
async function kitchenSets(values: Record<string, unknown>): Promise<void> {
  demo.world.update("settings", demo.world.settings().id, values);
  await loadDiner();
}

/** The review e-mail's link, opened. */
function openLink(number: string, star = 0): void {
  window.history.replaceState(null, "", `/apps/ordering/customer/review#${DEMO_REVIEW_LINK}${number}${star === 0 ? "" : `&star=${String(star)}`}`);
  goDiner("review");
}

beforeAll(() => {
  at("/apps/ordering/customer/");
  likeABrowser();
});

beforeEach(async () => {
  setHostLocale("en-US");
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ persona: "diner", mobileMenu: false, category: "all", page: null, dinerView: "home" });
  useDiner.setState({ drawer: false, sheet: null, placing: false, clientKey: null, placeError: null, pick: null, autoPick: true, quote: null });
  useDiner.setState({ form: { ...useDiner.getState().form, noReview: false } });
  replaceCart([]);
  await loadDiner();
  await settle();
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
  window.history.replaceState(null, "", "/apps/ordering/customer/");
});

describe("the module's words", () => {
  it("names a word of the order page for every one of the module's, in every language", () => {
    expect(Object.keys(RV_WORDS).sort()).toEqual([...RV_KEYS].sort());
    for (const [tag, bundle] of Object.entries(MESSAGES)) {
      for (const key of [...Object.values(RV_WORDS), "rv.note", "rv.aDiner", "co.reviews.line", "co.reviews.lineNoEmail", "co.reviews.no"]) {
        expect((bundle as Record<string, string>)[key], `${tag} ${key}`).toBeTruthy();
      }
    }
  });

  it("leaves the name's isolation to the module: no word carries its own (it would be isolated twice)", () => {
    for (const bundle of Object.values(MESSAGES)) for (const key of Object.values(RV_WORDS)) expect((bundle as Record<string, string>)[key]).not.toMatch(/[\u2066-\u2069]/);
  });
});

describe("the home page", () => {
  it("shows the kitchen's reviews after its sections, outside every slot, with how they were checked and a link to all", async () => {
    await draw(() => goDiner("home"));
    const block = host.querySelector("section#reviews")!;
    expect(block).not.toBeNull();
    expect(block.closest("[data-slot]")).toBeNull();
    expect(text(block)).toContain("Reviews");
    expect(text(block)).toContain("4 reviews");
    expect(text(block)).toContain("From diners who ordered and picked up, each sent from their own order's e-mail.");
    // The newest three, never the waiting or the hidden one.
    expect(text(block)).toContain("Maya L.");
    expect(text(block)).not.toContain("Hana K.");
    expect(text(block)).not.toContain("Sam D.");
    // The home page's own sections come first.
    const hours = host.querySelector("#jn-hours")!;
    expect(hours.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const all = Array.from(block.querySelectorAll("a")).find((a) => text(a) === "See all 4 reviews")!;
    await act(async () => all.click());
    await settle();
    expect(useUi.getState().dinerView).toBe("reviews");
  });

  it("shows none while the kitchen shows no reviews on its site", async () => {
    await kitchenSets({ reviews_public: false });
    await draw(() => goDiner("home"));
    expect(host.querySelector("#jn-hours")).not.toBeNull();
    expect(host.querySelector("section#reviews")).toBeNull();
  });
});

describe("the reviews page", () => {
  it("lists every published review under the page's one main, with no kitchen filter", async () => {
    await draw(() => goDiner("reviews"));
    expect(host.querySelectorAll("main")).toHaveLength(1);
    const page = host.querySelector("main#main .rv-page")!;
    expect(text(page.querySelector("h1"))).toBe("Diners' reviews");
    expect(text(page)).toContain("Owen P.");
    expect(text(page)).toContain("Leo M.");
    expect(text(page)).toContain("Reply from Juniper Kitchen");
    expect(text(page)).not.toContain("Every kitchen");
    expect(text(page)).not.toContain("Hana K.");
  });

  it("is empty while the kitchen shows no reviews on its site", async () => {
    await kitchenSets({ reviews_public: false });
    await draw(() => goDiner("reviews"));
    expect(host.querySelector(".rv-page")).toBeNull();
  });
});

describe("the review e-mail's page", () => {
  it("opens the order's form with the e-mail's star chosen, under one main, and promises a check before it is shown", async () => {
    await draw(() => openLink("2108", 4));
    expect(host.querySelectorAll("main")).toHaveLength(1);
    const main = host.querySelector("main#main.rv-review")!;
    expect(text(main.querySelector("h1"))).toBe("How was it?");
    expect(main.querySelector('[role="radio"][aria-checked="true"]')?.getAttribute("data-star")).toBe("4");
    expect(text(main)).toContain("We read every review first.");
  });

  it("promises the review stays with the team while the kitchen shows none, and names where to write", async () => {
    await kitchenSets({ reviews_public: false, email: "hello@juniper.example" });
    await draw(() => openLink("2108"));
    const main = host.querySelector("main#main.rv-review")!;
    expect(text(main)).toContain("Only our team will read this. It won't go on our site.");
    expect(text(main)).toContain("hello@juniper.example");
  });

  it("takes one review an order: sent, it waits for the kitchen, and the link says it was reviewed", async () => {
    await kitchenSets({ review_link: "https://reviews.example/juniper-kitchen" });
    await draw(() => openLink("2108", 5));
    const main = host.querySelector("main#main.rv-review")!;
    const send = Array.from(main.querySelectorAll("button")).find((b) => text(b) === "Send review")!;
    await act(async () => send.click());
    await settle();
    expect(text(host.querySelector("main#main"))).toContain("Thank you for your review");
    // Checked first (every install starts so): the thanks say it waits, never why.
    expect(text(host.querySelector("main#main"))).toContain("We'll check it before it goes up.");
    expect(host.querySelector('main#main a[href="https://reviews.example/juniper-kitchen"]')).not.toBeNull();
    const sent = demo.diner.reviews.all()[0]!;
    expect([sent["stars"], sent["state"], sent["about_table"]]).toEqual([5, "waiting", "settings"]);
    await act(async () => root?.unmount());
    host.remove();
    await draw(() => openLink("2108"));
    expect(text(host.querySelector("main#main"))).toContain("You have already reviewed this order");
  });

  it("promises it goes up now where the kitchen publishes at once, and the thanks say it is on the page", async () => {
    await kitchenSets({ reviews_publish: "hold" });
    await draw(() => openLink("2108", 5));
    const main = host.querySelector("main#main.rv-review")!;
    expect(text(main)).toContain("It goes on our site now");
    expect(text(main)).not.toContain("We read every review first.");
    const send = Array.from(main.querySelectorAll("button")).find((b) => text(b) === "Send review")!;
    await act(async () => send.click());
    await settle();
    expect(text(host.querySelector("main#main"))).toContain("It's on our site now.");
    expect(demo.diner.reviews.all()[0]!["state"]).toBe("published");
  });

  it("says a link that names no picked-up order no longer works", async () => {
    await draw(() => openLink("2117"));
    expect(text(host.querySelector("main#main"))).toContain("This review link no longer works");
  });
});

describe("checkout", () => {
  async function kwame(): Promise<void> {
    const dish = (name: string) => useDiner.getState().data!.menu.dishes.find((d) => d.name === name)!.id;
    replaceCart([{ key: lineKey(dish("Brown butter cookie"), [], ""), dishId: dish("Brown butter cookie"), qty: 1, options: [], note: "" }]);
    setField("name", "Kwame");
    setField("email", "kwame.b@mail.example");
    await runQuote();
  }
  const sent: OrderBody[] = [];
  const spy = () => {
    sent.length = 0;
    const place = demo.diner.place.bind(demo.diner);
    vi.spyOn(demo.diner, "place").mockImplementation((body: OrderBody, key: string, opts?: { payNow?: boolean }) => {
      sent.push(body);
      return place(body, key, opts);
    });
  };

  it("says nothing of reviews, and sends no no, while the kitchen does not ask for them", async () => {
    await kwame();
    await draw(() => goDiner("checkout"));
    expect(host.querySelector("#jn-co-no-review")).toBeNull();
    spy();
    setNoReview(true);
    expect(await placeOrder("en-US")).not.toBeNull();
    expect(sent[0]).not.toHaveProperty("values.no_review_request");
    expect(JSON.stringify(sent[0])).not.toContain("no_review_request");
  });

  it("says the kitchen will ask, with its address, beside the diner's box; the box is off and sends nothing unticked", async () => {
    await kitchenSets({ reviews_on: true, email: "hello@juniper.example" });
    await kwame();
    await draw(() => goDiner("checkout"));
    const box = host.querySelector<HTMLInputElement>("#jn-co-no-review")!;
    expect(box.checked).toBe(false);
    expect(text(box.closest("label"))).toBe("Don't ask me to review this order");
    const line = host.querySelector(`#${box.getAttribute("aria-describedby")!}`)!;
    expect(text(line)).toBe("After your order we'll e-mail you to ask for a review, with one reminder. You can say no at any time, free: use the link in that e-mail or write to hello@juniper.example.");
    spy();
    expect(await placeOrder("en-US")).not.toBeNull();
    expect(JSON.stringify(sent[0])).not.toContain("no_review_request");
  });

  it("sends the no for this order when ticked, and the order is never asked", async () => {
    await kitchenSets({ reviews_on: true });
    await kwame();
    await draw(() => goDiner("checkout"));
    expect(text(host.querySelector("#jn-co-no-review-msg"))).toContain("tell us when you pick up");
    await act(async () => host.querySelector<HTMLInputElement>("#jn-co-no-review")!.click());
    expect(useDiner.getState().form.noReview).toBe(true);
    spy();
    const placed = await placeOrder("en-US");
    expect(placed).not.toBeNull();
    expect(JSON.stringify(sent[0])).toContain('"no_review_request":true');
    const order = demo.world.all("orders").at(-1)!;
    expect([order["no_review_request"], order["review_ask"]]).toEqual([true, 0]);
    // The next order starts with the box off again.
    expect(useDiner.getState().form.noReview).toBe(false);
  });
});
