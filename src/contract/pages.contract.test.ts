/**
 * THE KITCHEN'S LANDING PAGES INSIDE THE ORDER PAGE, ON A BUILT ADMINIUM.
 *
 * Online Ordering installed with its sample and its built order page; then the
 * Landing pages add-on installed on the same database and attached to it, the
 * privacy notice set (the pages door's rule), and two pages: "Our story" live,
 * "Catering" a draft. On each engine:
 *  - before the add-on, the config names no pages: the order page needs none,
 *    and `/pages/our-story` is its own not-found page;
 *  - with it, the config names the install's `_pages/` folder, whose list
 *    names only the live page; the draft's document is the same 404 as an
 *    address nobody made;
 *  - in a real browser, `/pages/our-story` draws the page inside the order
 *    page's header and footer, its title in the tab, the nav naming it as the
 *    page showing and the footer linking it; the nav opens it; the draft's
 *    address is the order page's own "That page isn't on the menu."
 *
 * It runs where a built Adminium (0.3.83 or later serves an app its pages)
 * and a built add-ons checkout are, after `npm run build:surface`.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { pageProblems } from "@adminiumjs/skin-kit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { servedPage } from "../app/pages.ts";
import { addOnBundle, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { standUp, type Stand } from "./stand.ts";

type Row = Record<string, unknown>;
const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "ordering", "customer", "index.html"));
const why = missing() ?? missingAddOn("pages") ?? (built ? null : "no built order page (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the pages contract must run here, and cannot: ${why}`);
// +200: from the usual base, +190 would put SQLite on 5060, a port fetch refuses to dial (SIP, the spec's "bad ports").
const PORT_BASE = Number(process.env["CONTRACT_PAGES_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 200);
const MOUNT = "/apps/ordering/customer/";

/** A Landing page's published document. */
const doc = (title: string, text: string) => ({
  v: 1,
  title,
  description: `${title}: how Juniper Kitchen began.`,
  blocks: [
    { id: "h", kind: "hero", heading: title, text },
    { id: "t", kind: "text", text: "We found a bakery's old wood oven behind a shuttered shop.\n\nWe still cook in it every day." },
  ],
});

describe.skipIf(why !== null)(`the kitchen's Landing pages inside the order page on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let before: { pages?: unknown } = {};

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_pages_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { built: true });
        const staff = stand.staff;
        before = ok(await new Caller(stand.server.base).get<{ pages?: unknown }>(`${MOUNT}surface-config.json`));
        // The Landing pages add-on, on the kitchen's database and attached to Online Ordering; the privacy notice its pages need.
        const pages = addOnBundle("pages");
        const staged = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(pages.integrity)}`, pages.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`pages upload: ${JSON.stringify(staged.body).slice(0, 800)}`);
        ok(await staff.post("/api/v1/add-ons", { key: pages.key, version: pages.version, attachTo: ["ordering"], connectionId: stand.connectionId }));
        ok(await staff.put("/api/v1/privacy/notice", { businessName: "Juniper Kitchen", noticeUrl: "https://juniper.example/privacy" }));
        // Its pages table, as the database has it (never one of Online Ordering's own `ordering_` tables).
        const schema = JSON.stringify(ok(await staff.get<unknown>(`/api/v1/connections/${stand.connectionId}/schema`)));
        const table = [...new Set([...schema.matchAll(/"([a-z0-9_]*pages)"/g)].map((m) => m[1]!))].find((name) => !name.startsWith("ordering_") && !name.startsWith("adminium")) ?? "";
        if (table === "") throw new Error(`no pages table in ${schema.slice(0, 1500)}`);
        // A page starts as a draft; "Our story" is then published and switched live, as its editor does.
        const add = async (values: Row) => ok(await staff.post<{ data: Row }>(`/api/v1/data/${stand.connectionId}/${table}`, { values }), 201).data;
        const story = await add({ name: "Our story", slug: "our-story", language: "en-US", draft: JSON.stringify(doc("Our story", "How one wood oven became a kitchen the whole street orders from.")) });
        ok(await staff.patch(`/api/v1/data/${stand.connectionId}/${table}/${String(story["id"])}`, { values: { state: "live", published: JSON.stringify(doc("Our story", "How one wood oven became a kitchen the whole street orders from.")), published_at: "2026-07-14 09:00:00" }, from: "draft" }));
        await add({ name: "Catering", slug: "catering", language: "en-US", draft: JSON.stringify(doc("Catering", "Still being written.")) });
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("names no pages before the add-on is attached: the order page needs none", () => {
        expect(before.pages).toBeUndefined();
      });

      it("names its pages folder in the config once attached, and lists the live page only", async () => {
        const config = ok(await new Caller(stand.server.base).get<{ pages?: { base: string; list: string } }>(`${MOUNT}surface-config.json`));
        expect(config.pages).toEqual({ base: `${MOUNT}_pages/`, list: `${MOUNT}_pages/index.json` });
        const list = ok(await new Caller(stand.server.base).get<{ pages: { address: string; title: string }[] }>(config.pages!.list));
        expect(list.pages.map((p) => [p.address, p.title])).toEqual([["our-story", "Our story"]]);
        // The live page's document, as the order page reads it: what the kit's page renderer draws.
        const live = await fetch(`${stand.server.base}${MOUNT}_pages/our-story`);
        const body = (await live.json()) as unknown;
        expect(live.status, JSON.stringify(body).slice(0, 1500)).toBe(200);
        const read = servedPage(body);
        expect(read, JSON.stringify(body).slice(0, 1500)).not.toBeNull();
        expect(pageProblems(read, { kind: "served" }), JSON.stringify(body).slice(0, 1500)).toEqual([]);
        const draft = await fetch(`${stand.server.base}${MOUNT}_pages/catering`);
        const nobody = await fetch(`${stand.server.base}${MOUNT}_pages/nobody-made-this`);
        expect([draft.status, nobody.status]).toEqual([404, 404]);
        // The same answer either way, but for the request's own id.
        const bare = async (res: Response) => ({ ...((await res.json()) as { error: Row }).error, requestId: null });
        expect(await bare(draft)).toEqual(await bare(nobody));
      });

      it("draws the live page at /pages/our-story inside the order page, and the draft as its own 404", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          /** Wait for a part of the page; on a timeout, say what the page drew and what it said. */
          const drawn = (selector: string) =>
            page.waitForSelector(selector, { timeout: 30_000 }).catch(async (error: unknown) => {
              throw new Error(`${String(error)}\nthe page at ${page.url()} drew: ${(await page.locator("body").innerText()).slice(0, 1500)}\nerrors: ${errors.join("; ")}`);
            });
          await page.goto(`${stand.server.base}${MOUNT}pages/our-story`);
          await drawn("main#main .kit-page h1");
          expect(await page.locator("main#main .kit-page h1").textContent()).toBe("Our story");
          expect(await page.locator("main#main .kit-page").textContent()).toContain("We still cook in it every day.");
          // A free screen: no rules main around it.
          expect(await page.locator("main#main[data-kit-rules-main]").count()).toBe(0);
          expect(await page.locator("[data-slot='header']").count()).toBe(1);
          expect(await page.locator("[data-slot='footer']").textContent()).toContain("Our story");
          expect(await page.title()).toBe("Our story");
          // The nav names it, and says it is the page showing; nothing of the page is markup or a script.
          expect(await page.locator(".jn-head-nav .jn-head-link", { hasText: "Our story" }).getAttribute("aria-current")).toBe("page");
          expect(await page.locator("main .kit-page script, main .kit-page [onclick]").count()).toBe(0);
          // From the order page's own nav, the same page, at its own address.
          await page.goto(`${stand.server.base}${MOUNT}`);
          await drawn(".jn-head-nav .jn-head-link >> text=Our story");
          await page.locator(".jn-head-nav .jn-head-link", { hasText: "Our story" }).click();
          await drawn("main#main .kit-page h1");
          await page.waitForURL((url) => url.pathname === `${MOUNT}pages/our-story`, { timeout: 10_000 });
          // The draft: the order page's own "That page isn't on the menu."
          await page.goto(`${stand.server.base}${MOUNT}pages/catering`);
          await drawn(`main#main h1:has-text("That page isn't on the menu.")`);
          expect(await page.locator(".kit-page").count()).toBe(0);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 180_000);
    });
  });
});
