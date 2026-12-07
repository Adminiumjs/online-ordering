// @vitest-environment happy-dom
/**
 * A SERVED LOOK (plan 86 K2): a preview or throwaway server names one of the
 * order page's built-in skins in the customer `surface-config.json` (`look`),
 * and the page wears it for that page load instead of the kitchen's choice:
 *
 *   - each of the page's skin ids is read from the config and worn (the
 *     page's `data-skin`, none for the kitchen's own);
 *   - an unknown id, a non-string or "" is ignored: the kitchen's choice stays;
 *   - nothing is stored: no setting written, nothing in local or session
 *     storage, and the next page load (nothing served) wears the choice again;
 *   - a preview tab's unsaved skin still wins over it;
 *   - the order page's start on a real Adminium takes it from the config.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import DinerApp from "../../app/DinerApp.tsx";
import { showPreview, stopPreview } from "../../app/preview.ts";
import { setSources } from "../../data/sources.ts";
import { DemoAdminium } from "../../demo/adminium.ts";
import { I18nProvider, setHostLocale } from "../../i18n/index.tsx";
import { resolveSurfaceConfig } from "../../publicConfig.ts";
import { loadDiner, useDiner } from "../../state/diner.ts";
import { goDiner, useUi } from "../../state/ui.ts";
import { likeABrowser } from "../skin/testing.ts";
import { servedLook, takeServedLook } from "./choose.ts";
import { SKIN_IDS, type SkinId } from "./looks.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let demo: DemoAdminium;
let root: Root | null = null;
let host: HTMLDivElement | null = null;

/** The customer config as a preview server serves it, with `look` as given. */
async function served(look: unknown) {
  const fetchImpl = (async (url: string) => {
    if (String(url) !== "/apps/ordering/customer/surface-config.json") return new Response(null, { status: 404 });
    return Response.json({ publishableKey: "pk_test", baseUrl: "http://kitchen.test", look });
  }) as typeof fetch;
  const read = await resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/ordering/customer/", origin: "http://kitchen.test", fetchImpl });
  if (read === null || read === "closed") throw new Error("no config read");
  return read;
}

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

/** The page loading as the order page's start does it: the config's look taken, then the page drawn over the kitchen's choice. */
async function load(look: unknown, chosen: SkinId | null): Promise<void> {
  takeServedLook((await served(look)).look);
  demo.world.update("settings", demo.world.settings().id, { skin: chosen });
  await loadDiner();
  goDiner("home");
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

async function unload(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
}

const worn = () => document.documentElement.dataset["skin"] ?? "kitchen";

beforeEach(async () => {
  likeABrowser();
  setHostLocale("en-US");
  localStorage.clear();
  sessionStorage.clear();
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ persona: "diner", mobileMenu: false, category: "all" });
  useDiner.setState({ drawer: false, sheet: null });
});

afterEach(async () => {
  await unload();
  stopPreview();
  takeServedLook(undefined);
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset["skin"];
});

describe("the served config's look", () => {
  for (const id of SKIN_IDS) {
    it(`wears ${id} when the config names it, over the kitchen's choice`, async () => {
      // The kitchen chose another skin, so wearing the served one shows.
      const chosen: SkinId = id === "poster" ? "soft" : "poster";
      expect((await served(id)).look).toBe(id);
      await load(id, chosen);
      expect(worn()).toBe(id);
    });
  }

  it("ignores an unknown id, a non-string and an empty string: the kitchen's choice stays", async () => {
    for (const look of ["glitter", "Board", 3, "", null, true, { id: "soft" }, ["soft"]]) {
      expect((await served(look)).look, JSON.stringify(look)).toBeUndefined();
    }
    await load("glitter", "board");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("board");
  });

  it("stores nothing: no setting, no storage, and the next load wears the choice again", async () => {
    await load("soft", "board");
    expect(worn()).toBe("soft");
    // The kitchen's choice is untouched: the order page has no settings write at all.
    expect(demo.world.settings()["skin"]).toBe("board");
    // Nothing the page kept for the tab or the browser names the served look.
    for (const store of [localStorage, sessionStorage]) {
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i)!;
        expect(`${key}=${store.getItem(key)}`).not.toMatch(/soft/i);
      }
    }
    // The next page load: a config with no look leaves nothing behind, and the choice is worn.
    await unload();
    await load(undefined, "board");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("board");
  });

  it("stands in for the saved choice only: a preview tab's unsaved skin still wins", async () => {
    await load("poster", "soft");
    expect(worn()).toBe("poster");
    await act(async () => showPreview({ skin: "board" }));
    await settle();
    expect(worn()).toBe("board");
    // The preview's own kitchen look (no skin) wins too.
    await act(async () => showPreview({ skin: null }));
    await settle();
    expect(worn()).toBe("kitchen");
    // The preview closed: the served look again, not the saved choice.
    await act(async () => stopPreview());
    await settle();
    expect(worn()).toBe("poster");
  });

  it("is taken from the config by the order page's start on a real Adminium, before a skin package boots", () => {
    const start = readFileSync(join(process.cwd(), "src/data/live.ts"), "utf8");
    expect(start).toMatch(/if \(SURFACE_SIDE !== "staff"\) \{\s+const \{ takeServedLook \} = await import\("\.\.\/diner\/skins\/choose\.ts"\);\s+takeServedLook\(served\.look\);/);
    expect(start.indexOf("takeServedLook(served.look)")).toBeLessThan(start.indexOf("await bootSkin("));
  });
});
