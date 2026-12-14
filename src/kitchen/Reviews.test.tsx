// @vitest-environment happy-dom
/**
 * The kitchen's Reviews tab over the demo's kitchen: a manager's only (a cook has no tab, and their door reads no
 * review); what is waiting, published and hidden; publish, hide for one of Forms' reasons (the author's own ask among
 * them), answer; nothing published while the order page shows no reviews, and a review sent in such a spell never
 * offered Publish; the card that says asking is off, and the two switches with the warning beside "show"; how new
 * reviews go out, the one-time note that offers "publish at once", what the filter found under a waiting review, and
 * Delete (the Super Admin's and the Admin's: here the demo's manager stands in) with a reason and no undo.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { setSources } from "../data/sources.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { refreshAll, useKitchen } from "../state/kitchen.ts";
import { useUi } from "../state/ui.ts";
import KitchenApp from "./KitchenApp.tsx";
import { HIDE_REASONS, mayPublish, stateOf } from "./Reviews.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReactRoot | null = null;
let host: HTMLElement;
let demo: DemoAdminium;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}

async function open(): Promise<void> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root!.render(
      <I18nProvider>
        <KitchenApp />
      </I18nProvider>,
    ),
  );
  await settle();
  const tab = host.querySelector<HTMLButtonElement>("#jn-ktab-reviews");
  if (tab !== null) await act(async () => tab.click());
  await settle();
}

const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const buttons = (within: Element, words: string) => Array.from(within.querySelectorAll("button")).filter((b) => text(b) === words);
const cardOf = (name: string) => Array.from(host.querySelectorAll("article")).find((a) => text(a).includes(name))!;
/** The tab's own tabs (the kitchen's tabs come first). */
const reviewTabs = () => Array.from(host.querySelectorAll('[role="tablist"]')).at(-1)!;
const showTab = async (words: string) => {
  const tab = Array.from(reviewTabs().querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((b) => text(b).startsWith(words))!;
  await act(async () => tab.click());
  await settle();
};
const kitchenSets = async (values: Record<string, unknown>) => {
  demo.world.update("settings", demo.world.settings().id, values);
  await act(async () => refreshAll());
};

beforeEach(() => {
  setHostLocale("en-US");
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useKitchen.setState({ tab: "queue", signedOut: false });
  useUi.setState({ persona: "kitchen", staffScreen: "kitchen" });
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});

describe("mayPublish", () => {
  const review = (at: string) => ({ id: 1, submitted_at: at });
  it("lets a review be published only while the order page shows reviews, and only one sent since they last went on", () => {
    expect(mayPublish(null, review("2026-09-01T10:00:00Z"))).toBe(false);
    expect(mayPublish({ id: 1, reviews_public: false }, review("2026-09-01T10:00:00Z"))).toBe(false);
    expect(mayPublish({ id: 1, reviews_public: 0 }, review("2026-09-01T10:00:00Z"))).toBe(false);
    // On since the install: every review.
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: null }, review("2020-01-01T00:00:00Z"))).toBe(true);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-09-01T10:00:00Z" }, review("2026-09-01T10:00:00Z"))).toBe(true);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-09-01T10:00:00Z" }, review("2026-09-01T09:59:59Z"))).toBe(false);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-09-01T10:00:00Z" }, { id: 2, submitted_at: null })).toBe(false);
  });

  it("goes by Adminium's note of a review where it keeps one: never one taken private, whatever the stamp", () => {
    const since = { id: 1, reviews_public: true, reviews_public_since: "2026-09-01T10:00:00Z" };
    const before = { id: 2, submitted_at: "2026-09-01T09:00:00Z" };
    expect(mayPublish(since, before, { id: "2", reasons: [], private: null, mode: "check", held: false })).toBe(true);
    expect(mayPublish(since, { id: 2, submitted_at: "2026-09-02T09:00:00Z" }, { id: "2", reasons: [], private: "site-off", mode: "check", held: false })).toBe(false);
    expect(mayPublish({ id: 1, reviews_public: false }, before, { id: "2", reasons: [], private: null, mode: "open", held: false })).toBe(false);
  });

  it("files a review by its state, and names a word for each of Forms' five reasons", () => {
    expect([stateOf({ id: 1, state: "published" }), stateOf({ id: 1, state: "hidden" }), stateOf({ id: 1, state: "waiting" }), stateOf({ id: 1, state: null })]).toEqual(["published", "hidden", "waiting", "waiting"]);
    expect(Object.keys(HIDE_REASONS).sort()).toEqual(["abusive", "author-asked", "looks-fake", "names-someone", "not-about-us"]);
  });
});

describe("the Reviews tab", () => {
  it("is a manager's: what waits, what is published and what is hidden, with why", async () => {
    await open();
    expect(text(host.querySelector("#jn-ktab-reviews"))).toContain("Reviews");
    expect(useKitchen.getState().tab).toBe("reviews");
    expect(text(reviewTabs())).toBe(["Waiting2", "Published4", "Hidden1"].join(""));
    expect(text(cardOf("Hana K."))).toContain("Lemonade!");
    await showTab("Hidden");
    expect(text(cardOf("Sam D."))).toContain("Hidden · Names another person");
    expect(buttons(cardOf("Sam D."), "Show it again")).toHaveLength(1);
  });

  it("publishes, hides for the author's own ask, and answers under the kitchen's name", async () => {
    await open();
    await act(async () => buttons(cardOf("Hana K."), "Publish")[0]!.click());
    await settle();
    expect(demo.diner.reviews.all().find((r) => r["shown_name"] === "Hana K.")!["state"]).toBe("published");
    await showTab("Published");
    const owen = cardOf("Owen P.");
    await act(async () => buttons(owen, "Hide")[0]!.click());
    const reasons = Array.from(owen.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(reasons.map((r) => text(r.closest("label")))).toHaveLength(5);
    await act(async () => reasons.find((r) => /asked/.test(text(r.closest("label"))))!.click());
    await act(async () => buttons(owen.querySelector("fieldset")!, "Hide")[0]!.click());
    await settle();
    const hidden = demo.diner.reviews.all().find((r) => r["shown_name"] === "Owen P.")!;
    expect([hidden["state"], hidden["hide_reason"]]).toEqual(["hidden", "author-asked"]);
    const maya = cardOf("Maya L.");
    await act(async () => buttons(maya, "Reply")[0]!.click());
    const box = maya.querySelector("textarea")!;
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    await act(async () => {
      set.call(box, "Thanks, Maya!");
      box.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => buttons(maya, "Post the reply")[0]!.click());
    await settle();
    expect(demo.diner.reviews.all().find((r) => r["shown_name"] === "Maya L.")!["reply"]).toBe("Thanks, Maya!");
    expect(text(cardOf("Maya L."))).toContain("Reply from Juniper Kitchen");
  });

  it("publishes nothing while the order page shows no reviews, and says so", async () => {
    await kitchenSets({ reviews_public: false });
    await open();
    expect(host.querySelector('[role="note"]')).not.toBeNull();
    expect(buttons(cardOf("Hana K."), "Publish")).toHaveLength(0);
    // Off means off: not even the public key reads them.
    expect(text(host.querySelector("#jn-krv-settings"))).toContain("none is shown, not even through its public key");
  });

  it("never offers Publish for a review sent while reviews were not shown", async () => {
    await kitchenSets({ reviews_public: true, reviews_public_since: new Date(demo.now).toISOString() });
    await open();
    const hana = cardOf("Hana K.");
    expect(buttons(hana, "Publish")).toHaveLength(0);
    expect(buttons(hana, "Hide")).toHaveLength(1);
  });

  it("says asking is off, as every kitchen starts, and its switch turns it on", async () => {
    await open();
    expect(demo.world.settings()["reviews_on"]).toBe(false);
    const ask = host.querySelector('[role="note"] a[href="#jn-krv-settings"]');
    expect(ask).not.toBeNull();
    const toggle = host.querySelectorAll<HTMLButtonElement>('#jn-krv-settings [role="switch"]')[0]!;
    await act(async () => toggle.click());
    await settle();
    expect(demo.world.settings()["reviews_on"]).toBe(true);
    expect(host.querySelector('[role="note"] a[href="#jn-krv-settings"]')).toBeNull();
  });

  it("stamps when the order page starts showing reviews again", async () => {
    await kitchenSets({ reviews_public: false });
    await open();
    const show = host.querySelectorAll<HTMLButtonElement>('#jn-krv-settings [role="switch"]')[1]!;
    await act(async () => show.click());
    await settle();
    expect(demo.world.settings()["reviews_public"]).toBe(true);
    expect(demo.world.settings()["reviews_public_since"]).toBe(new Date(demo.now).toISOString());
  });

  it("dates a review by the kitchen's clock, and lets a diner's words and name read their own direction", async () => {
    // Sent at 10:30 PM in Riverside, which is already the next day in UTC.
    const rows = (demo.diner.reviews as unknown as { rows: Record<string, unknown>[] }).rows;
    rows.find((r) => r["shown_name"] === "Hana K.")!["submitted_at"] = "2026-07-28T05:30:00.000Z";
    await open();
    const hana = cardOf("Hana K.");
    expect(text(hana)).toContain("Mon, Jul 27");
    expect(text(hana)).not.toContain("Jul 28");
    expect(text(hana.querySelector("bdi"))).toBe("Hana K.");
    const own = Array.from(hana.querySelectorAll('[dir="auto"]')).map(text);
    expect(own).toEqual(["Lemonade!", "Come for the bowls, stay for the lemonade."]);
  });

  it("counts each tab in the reader's digits", async () => {
    setHostLocale("ar-EG");
    await open();
    expect(Array.from(reviewTabs().querySelectorAll('[role="tab"] .jk-mono')).map(text)).toEqual(["٢", "٤", "١"]);
  });

  it("says how new reviews go out, offers publishing at once once, and keeps the answer", async () => {
    await open();
    const note = Array.from(host.querySelectorAll('[role="note"]')).find((n) => text(n).includes("Reviews can now go up at once"))!;
    expect(note).toBeDefined();
    const modes = Array.from(host.querySelectorAll<HTMLInputElement>('#jn-krv-settings input[name="jn-krv-mode"]'));
    expect([modes.map((m) => m.value), modes.find((m) => m.checked)?.value]).toEqual([["check", "hold", "open"], "check"]);
    expect(text(host.querySelector("#jn-krv-settings"))).toContain("A change applies to reviews sent after it.");
    await act(async () => buttons(note, "Publish at once, hold flagged ones")[0]!.click());
    await settle();
    expect(demo.world.settings()["reviews_publish"]).toBe("hold");
    expect(demo.world.settings()["reviews_publish_asked"]).toBe(new Date(demo.now).toISOString());
    expect(Array.from(host.querySelectorAll('[role="note"]')).some((n) => text(n).includes("Reviews can now go up at once"))).toBe(false);
    // Back to checking each first: chosen, so the note stays answered.
    await act(async () => host.querySelector<HTMLInputElement>('#jn-krv-settings input[value="check"]')!.click());
    await settle();
    expect(demo.world.settings()["reviews_publish"]).toBe("check");
    expect(Array.from(host.querySelectorAll('[role="note"]')).some((n) => text(n).includes("Reviews can now go up at once"))).toBe(false);
  });

  it("says what the filter found: advice while each is checked first, the hold itself when it held it", async () => {
    await open();
    expect(text(cardOf("Tom B."))).toContain("The filter found shouting. Check before you publish.");
    expect(text(cardOf("Hana K."))).not.toContain("The filter found");
    await kitchenSets({ reviews_publish: "hold" });
    await open();
    expect(text(cardOf("Tom B."))).toContain("Held for a manager: shouting.");
  });

  it("deletes a review for good, only with a reason, saying it can't be undone", async () => {
    await open();
    const tom = cardOf("Tom B.");
    await act(async () => buttons(tom, "Delete")[0]!.click());
    expect(text(tom)).toContain("This can't be undone.");
    await act(async () => buttons(tom, "Delete for good")[0]!.click());
    expect(text(tom.querySelector('[role="alert"]'))).toBe("Choose a reason first.");
    const reasons = Array.from(tom.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(reasons).toHaveLength(5);
    await act(async () => reasons.find((r) => /fake/i.test(text(r.closest("label"))))!.click());
    await act(async () => buttons(tom, "Delete for good")[0]!.click());
    await settle();
    expect(demo.diner.reviews.all().some((r) => r["shown_name"] === "Tom B.")).toBe(false);
    expect(Array.from(host.querySelectorAll("article")).some((a) => text(a).includes("Tom B."))).toBe(false);
  });

  it("offers Delete to nobody Adminium does not let delete", async () => {
    demo.kitchen.mayDeleteReviews = async () => false;
    await open();
    expect(buttons(cardOf("Tom B."), "Delete")).toHaveLength(0);
  });

  it("is no tab of a cook's, and a cook's door reads no review", async () => {
    demo.kitchen.person.roles.splice(0, demo.kitchen.person.roles.length, "kitchen");
    await open();
    expect(host.querySelector("#jn-ktab-reviews")).toBeNull();
    expect(await demo.kitchen.reviews()).toBeNull();
  });
});
