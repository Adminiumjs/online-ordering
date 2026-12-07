// @vitest-environment happy-dom
/**
 * The kitchen's Skin pane, drawn: the bar says what is live, every field marks
 * it changed, a field that can't be saved keeps "Make it live" off and the bar
 * names it, the save writes only what changed and only the columns the row
 * has, a row a release behind is told to update, someone who is no manager is
 * told whose it is, and a section's move keeps the focus on its button. Then
 * the kitchen's own screen over the demo's kitchen: its manager has the Skin
 * tab and its save reaches the settings row and the order page; a cook has
 * no Skin tab, and the tab's own address tells them whose it is.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { THEME_COLUMNS } from "../app/theme.ts";
import { setSources } from "../data/sources.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { useKitchen } from "../state/kitchen.ts";
import { currentView, goView, useUi } from "../state/ui.ts";
import KitchenApp from "./KitchenApp.tsx";
import { SkinPane, type SkinPaneProps } from "./Skin.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ROW: Record<string, unknown> = { id: 1, venue_name: "Juniper Kitchen", skin: null, tagline: null, ...Object.fromEntries(THEME_COLUMNS.map((c) => [c, null])) };

let root: ReactRoot | null = null;
let host: HTMLElement;

beforeEach(() => setHostLocale("en-US"));

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});

async function mount(node: React.ReactNode): Promise<void> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<I18nProvider>{node}</I18nProvider>));
}

async function draw(props: Partial<SkinPaneProps> = {}): Promise<{ saved: Record<string, unknown>[] }> {
  const saved: Record<string, unknown>[] = [];
  const all: SkinPaneProps = {
    settings: ROW,
    mayEdit: true,
    save: (values) => {
      saved.push(values);
      return Promise.resolve(true);
    },
    customerAt: null,
    skinPackage: () => Promise.resolve(null),
    ...props,
  };
  await mount(<SkinPane {...all} />);
  return { saved };
}

const q = <T extends Element = HTMLElement>(sel: string) => host.querySelector<T>(sel)!;
const bar = () => q("#jn-sk-bar-line").textContent ?? "";
const makeLive = () => [...host.querySelectorAll<HTMLButtonElement>(".jn-sk-bar button")].find((b) => b.textContent === "Make it live")!;

/** Types into a field as React hears it. */
async function type(el: HTMLInputElement, value: string): Promise<void> {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("the Skin pane", () => {
  it("says everything is live, with four skins and the kitchen's own chosen", async () => {
    await draw();
    expect(bar()).toBe("Everything here is live.");
    expect(makeLive().disabled).toBe(true);
    const names = [...host.querySelectorAll(".jn-sk-thumb-head span")].map((n) => n.textContent);
    expect(names).toEqual(["Kitchen", "Soft", "Poster", "Menu Board"]);
    expect(host.querySelector(".jn-sk-thumb[data-checked] .jn-sk-thumb-head span")!.textContent).toBe("Kitchen");
  });

  it("marks a change, makes it live with only what changed", async () => {
    const { saved } = await draw();
    await act(async () => host.querySelectorAll<HTMLInputElement>(".jn-sk-thumb input")[3]!.click());
    expect(bar()).toBe("Not live yet: skin. Diners still see the live page.");
    await type(q<HTMLInputElement>("#jn-sk-ann-text"), "Summer bowls are back");
    await type(q<HTMLInputElement>("#jn-sk-tag"), "Bowls by the station");
    expect(bar()).toBe("Not live yet: skin, tagline, announcement. Diners still see the live page.");
    expect(makeLive().disabled).toBe(false);
    await act(async () => makeLive().click());
    expect(saved).toEqual([{ skin: "board", tagline: "Bowls by the station", announcement_text: "Summer bowls are back" }]);
    expect(bar()).toBe("Everything here is live.");
  });

  it("keeps an invalid field from going live, the bar naming it", async () => {
    await draw();
    await type(q<HTMLInputElement>("#jn-sk-c-accent-light"), "navy");
    expect(bar()).toBe("Can't be made live until these are fixed: Accent, light theme.");
    expect(makeLive().disabled).toBe(true);
    expect(q("#jn-sk-c-accent-light").getAttribute("aria-invalid")).toBe("true");
    await type(q<HTMLInputElement>("#jn-sk-c-accent-light"), "#7a2e1f");
    expect(bar()).toBe("Not live yet: colours. Diners still see the live page.");
  });

  it("says a colour that would not read is shown as one that does", async () => {
    await draw();
    await type(q<HTMLInputElement>("#jn-sk-c-accent-light"), "#ffff00");
    expect(q("#jn-sk-c-accent-light-msg").textContent).toMatch(/^Shown as #[0-9a-f]{6} so text stays readable\.$/);
  });

  it("moves a section with its button keeping the focus", async () => {
    await draw();
    const down = q<HTMLButtonElement>("#jn-sk-sec-hero-down");
    await act(async () => {
      down.focus();
      down.click();
    });
    expect([...host.querySelectorAll(".jn-sk-item-name")].map((n) => n.textContent)).toEqual(["Today and pick-up", "Welcome", "Featured dishes", "Menu sections", "Opening hours", "Finding us"]);
    expect(document.activeElement?.id).toBe("jn-sk-sec-hero-down");
    expect(bar()).toBe("Not live yet: home page. Diners still see the live page.");
  });

  it("says nothing of a package when none is worn", async () => {
    await draw({ mayOpenStudioSkins: () => Promise.resolve(true) });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(host.querySelector(".jn-sk-note")).toBeNull();
    expect(host.querySelector(".jn-sk-note-link")).toBeNull();
  });

  it("names a skin package worn over the skin, with no link for who can't open Studio", async () => {
    await draw({ skinPackage: () => Promise.resolve({ name: "Fernlight", server: false }), mayOpenStudioSkins: () => Promise.resolve(false) });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(q(".jn-sk-note").textContent).toBe(
      "Your own skin package is worn over Kitchen: Fernlight. Its layout is the package's; your colours and corners still apply, and its own faces stay. It is chosen in Studio › Skins.",
    );
    expect(host.querySelector(".jn-sk-note-link")).toBeNull();
  });

  it("links a worn package to Studio › Skins for who may open it", async () => {
    await draw({ skinPackage: () => Promise.resolve({ name: "Fernlight", server: false }), mayOpenStudioSkins: () => Promise.resolve(true) });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(q(".jn-sk-note").textContent).toContain("Your own skin package is worn over Kitchen: Fernlight.");
    const link = q<HTMLAnchorElement>(".jn-sk-note-link");
    expect(link.textContent).toBe("Open Studio › Skins");
    expect(link.getAttribute("href")).toBe("/studio/add-ons#skins");
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener");
  });

  it("says the server's admin chose a package for every kitchen", async () => {
    await draw({ skinPackage: () => Promise.resolve({ name: "Fernlight", server: true }) });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(q(".jn-sk-note").textContent).toBe(
      "Fernlight was chosen by the server's admin for every kitchen, over Kitchen. Its layout is the package's; your colours and corners still apply. Only someone who manages Studio can change it.",
    );
    expect(host.querySelector(".jn-sk-note-link")).toBeNull();
  });

  it("tells an install a release behind to update", async () => {
    await draw({ settings: { id: 1, venue_name: "Juniper Kitchen", skin: null, tagline: null, accent: null, accent_dark: null } });
    expect(host.textContent).toContain("Update Online Ordering to choose a skin");
    expect(host.querySelector(".jn-sk-bar")).toBeNull();
  });

  it("is a manager's: anyone else is told so", async () => {
    await draw({ mayEdit: false });
    expect(host.textContent).toContain("The skin is a manager's to set.");
    expect(host.querySelector(".jn-sk-bar")).toBeNull();
  });
});

describe("the kitchen's Skin tab", () => {
  let demo: DemoAdminium;
  beforeEach(() => {
    demo = new DemoAdminium();
    setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
    useKitchen.setState({ tab: "queue", signedOut: false });
    useUi.setState({ persona: "kitchen", staffScreen: "kitchen" });
  });

  async function settle(): Promise<void> {
    for (let i = 0; i < 6; i += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  }

  it("is a manager's tab with an address of its own, and its save reaches the settings row", async () => {
    await mount(<KitchenApp />);
    await settle();
    const tab = host.querySelector<HTMLButtonElement>("#jn-ktab-skin");
    expect(tab?.textContent).toContain("Skin");
    await act(async () => tab!.click());
    await settle();
    expect(currentView()).toBe("skin");
    expect(host.querySelector("#jn-sk-h")?.textContent).toBe("Skin");
    await act(async () => host.querySelectorAll<HTMLInputElement>(".jn-sk-thumb input")[2]!.click());
    await act(async () => makeLive().click());
    await settle();
    expect(demo.world.settings()["skin"]).toBe("poster");
    // The board's own address leaves the tab.
    await act(async () => goView("kitchen"));
    await settle();
    expect(useKitchen.getState().tab).toBe("queue");
  });

  it("is no tab of a cook's, and its address tells them whose it is", async () => {
    demo.kitchen.person.roles.splice(0, demo.kitchen.person.roles.length, "kitchen");
    await mount(<KitchenApp />);
    await settle();
    expect(host.querySelector("#jn-ktab-skin")).toBeNull();
    await act(async () => goView("skin"));
    await settle();
    expect(host.textContent).toContain("The skin is a manager's to set.");
    expect(host.querySelector("#jn-ktab-skin")).not.toBeNull();
  });
});
