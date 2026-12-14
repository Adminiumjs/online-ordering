/**
 * Online Ordering's own nav, as the kit's `surface.json` writer and URL sync read it: both sides build in every
 * language the app ships, the Skin row is offered only to who may write the settings, and the order page's two
 * parameter paths (its pages and its legal pages). The writer and the sync are the kit's, and tested there;
 * `src/testing/surfaceBuild.test.ts` greps the real build's output.
 */
import { paramForPath, pathForParam, type SurfaceParamEntry } from "@adminiumjs/app-kit/url";
import { buildSurfaceJson } from "@adminiumjs/app-kit/vite";
import { describe, expect, it } from "vitest";

import { MESSAGES } from "./i18n/messages/index.ts";
import { APP_KEY, APP_LABEL_KEY, LEGAL_PAGE, PAGE_ADDRESS, SURFACE_NAV, SURFACE_PARAMS } from "./surface-nav.ts";

const OPTS = { appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: MESSAGES };

describe("Online Ordering's surface.json", () => {
  it("builds both sides, every row labelled in every language the app ships", () => {
    for (const side of ["staff", "customer"] as const) {
      const doc = buildSurfaceJson(side, OPTS);
      expect(doc.appKey).toBe("ordering");
      expect(doc.nav.length).toBeGreaterThan(0);
      for (const row of doc.nav) expect(Object.keys(row.labels).sort()).toEqual(Object.keys(MESSAGES).sort());
    }
  });

  it("offers the kitchen's Skin row only to who may write the settings, as a manager may", async () => {
    const rows = SURFACE_NAV.filter((entry) => entry.side === "staff" && "requires" in entry);
    expect(rows.map((entry) => [entry.id, (entry as { requires?: string }).requires])).toEqual([["skin", "table:@settings:update"]]);
    const { default: manifest } = await import("../manifest.json", { with: { type: "json" } });
    const grants = Object.fromEntries(manifest.roles.map((role: { key: string; permissions: string[] }) => [role.key, role.permissions.includes("table:@settings:update")]));
    expect(grants).toEqual({ kitchen: false, manager: true });
  });
});

describe("a path with one parameter: the kitchen's pages at pages/<address>", () => {
  const PARAMS: SurfaceParamEntry<"page" | "home">[] = [{ id: "page", path: "pages", view: "page", side: "customer", rest: PAGE_ADDRESS }];

  it("reads the address as the screen's own value, one segment held to the slug rule", () => {
    expect(paramForPath(PARAMS, "pages/our-story")).toEqual({ entry: PARAMS[0], rest: "our-story" });
    for (const bad of ["pages", "pages/", "pages/Our-Story", "pages/our_story", "pages/a/b", "pages/..", "pages/%2e%2e", "pages/-x", "pages/%C3%28", "menu/our-story"]) {
      expect(paramForPath(PARAMS, bad), bad).toBeNull();
    }
    expect(pathForParam(PARAMS, "page", "our-story")).toBe("pages/our-story");
    expect(pathForParam(PARAMS, "page", null)).toBeNull();
    expect(pathForParam(PARAMS, "home", "our-story")).toBeNull();
  });

  it("is one of the order page's two parameter entries (the other the legal pages), with no sidebar row, and shadows no screen's path", () => {
    expect(SURFACE_PARAMS.map((p) => [p.path, p.side])).toEqual([["pages", "customer"], ["legal", "customer"]]);
    const paths: readonly string[] = SURFACE_NAV.map((e) => e.path);
    for (const path of paths) expect(path === "pages" || path.startsWith("pages/") || path === "legal" || path.startsWith("legal/"), path).toBe(false);
    // The rule is the Landing pages' slug rule, as the skin kit writes it.
    expect(PAGE_ADDRESS.source).toBe("^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$");
  });
});

describe("a path with one parameter: the kitchen's legal pages at legal/<page>", () => {
  it("reaches the legal screen for the three pages and nothing else, and reflects it back", () => {
    for (const page of ["legal-notice", "terms", "privacy"]) {
      expect(paramForPath(SURFACE_PARAMS, `legal/${page}`)).toEqual({ entry: SURFACE_PARAMS[1], rest: page });
      expect(SURFACE_PARAMS[1].view).toBe("legal");
      expect(pathForParam(SURFACE_PARAMS, "legal", page)).toBe(`legal/${page}`);
    }
    expect(paramForPath(SURFACE_PARAMS, "legal/withdrawal")).toBeNull();
    expect(pathForParam(SURFACE_PARAMS, "legal", "imprint")).toBeNull();
    expect(LEGAL_PAGE.source).toBe("^(?:legal-notice|terms|privacy)$");
  });
});
