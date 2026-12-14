/**
 * A KITCHEN'S OWN SKIN, ON A BUILT ADMINIUM.
 *
 * One server, the app on two databases (two kitchens), and two different
 * `local-…-skin` packages uploaded as an owner uploads them (Fernlight, and
 * the same renamed Moss):
 *  - each install's config hands out its own skin, and each file route serves
 *    only its own files at its own pin; Studio says which kitchen wears which;
 *  - the hostile packages never reach a diner: a catalogue key under another
 *    publisher, a script, an SVG, a path out of the package, a file over its
 *    size, a link to `javascript:` or to another host, an input field, a prop
 *    the kitchen keeps to itself (a dish's hue), a slot on a rules screen, a
 *    legal slot, a skin for another major; a second skin attached to a
 *    kitchen that wears one is kept aside (one per customer surface);
 *  - in a real browser the skin draws its slots with the page's own controls
 *    whole and visible, "Popular" only on a dish the kitchen marks, and steps
 *    aside where it must: on a rules screen (a dish's sheet, the cart,
 *    checkout, finding an order, the gift card) only the header and the
 *    footer are its, the main content and the order button in the kitchen's
 *    own face, the button in the worn skin's accent (owner, 2026-12-03);
 *    the kitchen's legal texts once published: the band after the skin's
 *    footer, outside every slot, the footer repeating its links, a legal page
 *    a rules screen saying how the contract is made (contract 1.1);
 *    `?skin=off` draws the kitchen's own look; a skin that hides the page's
 *    controls gets the kitchen's own header; CSS that tries to leave its slot
 *    is left out.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface` (the order page's build carries the contract and the kit).
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { filterInBrowser, HOSTILE_CSS } from "@adminiumjs/skin-kit/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, skinBundle, until, type Bundle, type Engine, type Server } from "../testing/contract-harness.ts";
import { ADMIN } from "../testing/contract-stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "ordering", "customer", "skin-contract.json"));
const why = missing() ?? (built ? null : "no built order page with its skin contract (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the skins contract must run here, and cannot: ${why}`);
/** After the texts' servers' block and before the law's: three ports per engine. */
const PORT_BASE = Number(process.env["CONTRACT_SKINS_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 170);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";

type Json = Record<string, unknown>;
type Apps = { apps: { key: string; slug?: string; connectionName?: string | null }[] };
type SkinState = { shops: { wears: boolean; slug: string; problems: { path: string; message: string }[] }[] };
const edit = (files: Record<string, Buffer>, path: string, change: (doc: Json) => void) => {
  const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Json;
  change(doc);
  files[path] = Buffer.from(JSON.stringify(doc));
};
/** Fernlight under another key and name: another kitchen's own skin. */
const renamed = (key: string, name: string) => (files: Record<string, Buffer>) => {
  edit(files, "manifest.json", (m) => {
    m["key"] = key;
    m["name"] = name;
  });
  edit(files, "skin.json", (s) => {
    s["name"] = name;
  });
};
const assets = (m: Json) => ((m["addOn"] as Json)["skin"] as { assets: string[] }).assets;
type Block = { t: string; c?: Block[] } & Json;
const slotOf = (s: Json, slot: string) => (s["slots"] as Record<string, Block>)[slot]!;

describe.skipIf(why !== null)(`a kitchen's own skin on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let app: Bundle & { key: string; version: string };
      const db: Record<string, string> = {};
      const slugs: Record<string, string> = {};

      const upload = async (bundle: { buffer: Buffer; integrity: string }) => staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
      const installSkin = (key: string, connectionId: string) => staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["ordering"], connectionId });
      const skinState = async (key: string) => ok(await staff.get<SkinState>(`/api/v1/add-ons/${key}/skin`));

      /** The app on a database of its own (a file), named `name`; its address's slug. */
      async function kitchen(name: string): Promise<string> {
        const file = join(tmpdir(), `oo-skins-${engine}-${name}-${String(PORT_BASE)}.db`);
        rmSync(file, { force: true });
        writeFileSync(file, "");
        db[name] = ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        ok(await staff.patch(`/api/v1/connections/${db[name]!}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        const body = { key: app.key, version: app.version, connectionId: db[name] };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [] }));
        slugs[name] = ok(await staff.get<Apps>("/api/v1/apps")).apps.find((a) => a.key === "ordering" && a.connectionName === name)?.slug ?? "";
        return slugs[name]!;
      }
      const at = (name: string) => (slugs[name] === "" ? "/apps/ordering/customer/" : `/apps/ordering/${slugs[name]!}/customer/`);
      const config = async (path: string) => ok(await new Caller(server.base).get<{ skin?: { key: string; base: string } }>(path));

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START - 60_000, { database: `oo_skins_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        app = appBundle({ built: true });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        await kitchen("fern");
        // Juniper Kitchen's sample in the first kitchen, so its home page and menu draw: written for 11:40 on the dot.
        await server.setClock(DEMO_START, true);
        ok(await staff.post(`/api/v1/apps/ordering/sample-data?connectionId=${encodeURIComponent(db["fern"]!)}`));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>(`/api/v1/apps/ordering/sample-data?connectionId=${encodeURIComponent(db["fern"]!)}`)).loaded ? true : undefined), "the sample to be added", 300_000);
        await server.setClock(DEMO_START);
        await kitchen("moss");
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        ok(await upload(skinBundle("skins/fernlight")));
        ok(await upload(skinBundle("skins/fernlight", renamed("local-moss-skin", "Moss"))));
        ok(await installSkin("local-fernlight-skin", db["fern"]!));
        ok(await installSkin("local-moss-skin", db["moss"]!));
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("hands each kitchen's order page its own skin, and serves each only its own files", async () => {
        const fern = (await config(`${at("fern")}surface-config.json`)).skin;
        const moss = (await config(`${at("moss")}surface-config.json`)).skin;
        expect(fern?.key).toBe("local-fernlight-skin");
        expect(moss?.key).toBe("local-moss-skin");
        const read = async (url: string) => fetch(`${server.base}${url}`);
        expect(((await (await read(`${fern!.base}skin.json`)).json()) as Json)["name"]).toBe("Fernlight");
        expect(((await (await read(`${moss!.base}skin.json`)).json()) as Json)["name"]).toBe("Moss");
        const font = await read(`${fern!.base}fonts/archivo.woff2`);
        expect([font.status, font.headers.get("content-type"), font.headers.get("x-content-type-options")]).toEqual([200, "font/woff2", "nosniff"]);
        const css = await read(`${fern!.base}css/header.css`);
        expect([css.status, css.headers.get("content-type")?.split(";")[0]]).toEqual([200, "text/css"]);
        // One kitchen's pin on the other's path, and a file the package doesn't serve: nothing.
        expect((await read(`${at("moss")}_skin/${fern!.base.split("/_skin/")[1]!}skin.json`)).status).toBe(404);
        expect((await read(`${fern!.base}manifest.json`)).status).toBe(404);
        // The order page's build carries the contract Adminium read it from.
        const contract = (await (await read(`${at("fern")}skin-contract.json`)).json()) as Json;
        expect([contract["app"], contract["contract"]]).toEqual(["ordering", "1.5"]);
      });

      it("says in Studio which kitchen wears which skin", async () => {
        expect((await skinState("local-fernlight-skin")).shops).toEqual([expect.objectContaining({ wears: true, slug: slugs["fern"] })]);
        expect((await skinState("local-moss-skin")).shops).toEqual([expect.objectContaining({ wears: true, slug: slugs["moss"] })]);
      });

      it("never lets a hostile package reach a diner", async () => {
        // A catalogue key under Adminium's name, from a file: refused, nothing kept. Live chat: a catalogue add-on this
        // harness never trusts as a developer's (Forms & surveys now is, for the reviews).
        const squat = await upload(
          skinBundle("skins/fernlight", (f) =>
            edit(f, "manifest.json", (m) => {
              m["key"] = "live-chat";
              m["publisher"] = { id: "adminium", name: "Adminium" };
            }),
          ),
        );
        expect([squat.status, squat.details["reason"]]).toEqual([422, "UPLOAD_NOT_LOCAL"]);
        // A script, an SVG, a path out of the package, a file over its cap: the package is refused.
        const refusedPackages: [string, (f: Record<string, Buffer>) => void][] = [
          ["script", (f) => ((f["js/app.js"] = Buffer.from("alert(1)")), edit(f, "manifest.json", (m) => assets(m).push("js/app.js")))],
          ["svg", (f) => ((f["img/logo.svg"] = Buffer.from("<svg onload=alert(1)/>")), edit(f, "manifest.json", (m) => assets(m).push("img/logo.svg")))],
          ["climb", (f) => edit(f, "manifest.json", (m) => assets(m).push("../manifest.json"))],
          ["huge", (f) => (f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n/*${"x".repeat(70 * 1024)}*/\n`))],
        ];
        for (const [name, change] of refusedPackages) {
          const reply = await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed(`local-${name}-skin`, name)(f);
              change(f);
            }),
          );
          if (reply.status === 422) continue;
          // A package the upload takes is never worn: attached to a kitchen, its config hands out no skin.
          await kitchen(name);
          ok(reply);
          ok(await installSkin(`local-${name}-skin`, db[name]!));
          expect((await config(`${at(name)}surface-config.json`)).skin, name).toBeUndefined();
          expect((await skinState(`local-${name}-skin`)).shops[0]?.problems.length, name).toBeGreaterThan(0);
        }
        // A second skin on a kitchen that wears one (one per customer surface): attached, and the kitchen keeps
        // wearing the first until a surface picks the second.
        ok(await upload(skinBundle("skins/fernlight", renamed("local-second-skin", "Second"))));
        expect((await installSkin("local-second-skin", db["fern"]!)).status).toBe(200);
        expect((await config(`${at("fern")}surface-config.json`)).skin?.key).toBe("local-fernlight-skin");
        // A skin for another major: refused at attach, by the contract the order page speaks.
        await kitchen("future");
        ok(
          await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed("local-future-skin", "Future")(f);
              edit(f, "manifest.json", (m) => {
                ((m["addOn"] as Json)["skin"] as Json)["of"] = { app: "ordering", contract: "2.0" };
              });
            }),
          ),
        );
        const future = await installSkin("local-future-skin", db["future"]!);
        expect(future.status).toBe(422);
        expect(JSON.stringify(future.body)).toContain("SKIN_CONTRACT");
        // What skin.json may not hold: the package installs, the kitchen's page never wears it, and Studio says where.
        const breaks: [string, (s: Json) => void, string][] = [
          ["input", (s) => slotOf(s, "header").c!.push({ t: "input", name: "card" }), 'block type "input"'],
          ["script-link", (s) => slotOf(s, "home.hero").c!.push({ t: "link", to: "javascript:alert(1)", text: "{title}" }), "javascript:alert(1)"],
          ["far-link", (s) => slotOf(s, "home.hero").c!.push({ t: "link", to: "//evil.example/x", text: "{title}" }), "//evil.example/x"],
          ["hue", (s) => slotOf(s, "dish.card").c!.push({ t: "text", text: "{item.hue}" }), "hue"],
          ["rules-slot", (s) => ((s["slots"] as Json)["checkout"] = { t: "stack", c: [] }), "checkout"],
          ["legal-slot", (s) => ((s["slots"] as Json)["legal"] = { t: "stack", c: [] }), "legal"],
        ];
        for (const [name, change, said] of breaks) {
          ok(await upload(skinBundle("skins/fernlight", (f) => (renamed(`local-${name}-skin`, name)(f), edit(f, "skin.json", change)))));
          const shop = `b${name.replace(/-/g, "")}`;
          await kitchen(shop);
          ok(await installSkin(`local-${name}-skin`, db[shop]!));
          expect((await config(`${at(shop)}surface-config.json`)).skin, name).toBeUndefined();
          const state = await skinState(`local-${name}-skin`);
          expect(state.shops[0]?.wears, name).toBe(false);
          expect((state.shops[0]?.problems ?? []).map((q) => `${q.path} ${q.message}`).join(" | "), name).toContain(said);
        }
      }, 600_000);

      it("leaves out every rule of CSS that tries to leave its slot, in a real browser's parser", async () => {
        const slots = Object.fromEntries(HOSTILE_CSS.map((h, i) => [`header-${String(i)}`, h.css]));
        const { kept } = await filterInBrowser(slots, { container: "kitchen", appColors: ["--accent-soft"] });
        HOSTILE_CSS.forEach((h, i) => {
          const text = JSON.stringify(kept[`header-${String(i)}`] ?? []);
          for (const bad of h.mustNotKeep) expect(text, `${h.name}: ${bad}`).not.toContain(bad);
        });
      }, 120_000);

      it("draws the skin in a real browser, keeps the page's controls whole, and steps aside where it must", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US", timezoneId: DEMO_ZONE });
          const errors: string[] = [];
          const said: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          page.on("console", (m) => said.push(`${m.type()}: ${m.text()}`));
          const open = async (who: string, path: string, selector: string) => {
            await page.goto(`${server.base}${at(who)}${path}`);
            await page.waitForSelector(selector, { timeout: 30_000 }).catch(async (e: unknown) => {
              throw new Error(`${String(e)}\nconsole: ${said.join(" | ").slice(0, 2000)}\nerrors: ${errors.join(" | ")}\nbody: ${(await page.locator("body").innerHTML()).slice(0, 1500)}`);
            });
          };
          const face = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);
          const box = (selector: string) =>
            page
              .locator(selector)
              .first()
              .evaluate((el) => {
                const r = el.getBoundingClientRect();
                return { display: getComputedStyle(el).display, height: r.height, width: r.width };
              });
          const others = '[data-kit-slot]:not([data-kit-slot="header"]):not([data-kit-slot="footer"])';

          // The home page: the skin's header, footer, hero and featured dishes (its dish card reused for each).
          await open("fern", "", '[data-kit-slot="header"]');
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-fernlight-skin");
          for (const slot of ["footer", "home.hero", "home.featured", "dish.card"]) await page.waitForSelector(`[data-kit-slot="${slot}"]`, { timeout: 20_000 });
          const cards = page.locator('[data-kit-slot="home.featured"] [data-kit-slot="dish.card"]');
          expect(await cards.count()).toBe(3);
          // "Popular" only on the two dishes the kitchen marks (the sample's), never on the third.
          const popular = await cards.evaluateAll((els) => els.filter((el) => /Popular/.test(el.textContent ?? "")).map((el) => el.querySelector("h3")?.textContent ?? "").sort());
          expect(popular).toEqual(["Build your own pizza", "Signature grain bowl"]);
          // The page's own controls, placed by the skin, each a real box a diner can see and press; the VAT line placed
          // and drawn as off (the kitchen is not in EU mode).
          for (const [slot, host] of [["header", "nav"], ["header", "theme"], ["header", "cart"], ["header", "open"], ["footer", "language"]] as const) {
            const where = `[data-kit-slot="${slot}"] .kit-host[data-kit-host="${host}"]`;
            expect(await page.locator(where).isVisible(), host).toBe(true);
            const b = await box(where);
            expect([b.height >= 24, b.width >= 24], host).toEqual([true, true]);
          }
          expect(await page.locator('[data-kit-slot="home.featured"] .kit-host[data-kit-host="vat"]').getAttribute("data-kit-host-off")).toBe("");
          expect(await page.locator('[data-kit-slot="header"] nav button', { hasText: "Menu" }).isVisible()).toBe(true);
          // The page's own parts between the slots: the strip, the sections, the hours and finding the kitchen, with
          // the anchors the nav scrolls to.
          expect(await page.locator('[data-slot="home.strip"] [data-kit-slot]').count()).toBe(0);
          expect(await page.locator("#jn-hours").isVisible()).toBe(true);
          expect(await page.locator("#jn-findus").isVisible()).toBe(true);
          // A dish's card opens its sheet at the page's own address (the menu's, for a new tab).
          expect(await cards.first().locator("a").first().getAttribute("href")).toBe(`${at("fern")}menu`);
          // The skin's colours and faces reached the page; the free home page is in its faces.
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe("#1f4b36");
          expect(await face("main#main")).toContain("Archivo");
          expect(await page.locator("main#main[data-kit-rules-main]").count()).toBe(0);
          expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-kit-slot="header"]')!).contain)).toContain("paint");
          // The accent as words is the skin's accent (the kitchen's darker ink is its own red's).
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent-ink").trim())).toBe("#1f4b36");
          // In dark too, the skin's own dark tokens.
          await page.locator('[data-kit-slot="header"] .kit-host[data-kit-host="theme"] button').click();
          await page.waitForFunction(() => document.documentElement.dataset["theme"] === "dark");
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe("#d2bc8e");
          await page.locator('[data-kit-slot="header"] .kit-host[data-kit-host="theme"] button').click();
          await page.waitForFunction(() => document.documentElement.dataset["theme"] === "light");

          // The menu: a free screen, each dish a card of the skin's.
          await page.locator('[data-kit-slot="header"] nav button', { hasText: "Menu" }).click();
          await page.waitForSelector('main#main [data-kit-slot="dish.card"]', { timeout: 20_000 });
          expect(await page.locator('main#main [data-kit-slot="dish.card"]').count()).toBeGreaterThan(10);
          expect(await page.locator("main#main[data-kit-rules-main]").count()).toBe(0);

          // A dish's sheet holds its price and the press that adds: in the kitchen's own face over the free menu.
          await page.locator('main#main [data-kit-slot="dish.card"] a', { hasText: "Brown butter cookie" }).first().click();
          const sheet = page.locator('[role="dialog"][data-kit-rules-main]');
          await sheet.waitFor({ timeout: 20_000 });
          expect(await sheet.locator("[data-kit-slot]").count()).toBe(0);
          expect(await face('[role="dialog"][data-kit-rules-main]')).toContain("Manrope");
          await sheet.getByRole("button", { name: /^Add to order/ }).click();

          // Checkout is a rules screen: only the header and the footer are the skin's; the main content and the order
          // button keep the kitchen's own face; the button's colour is the worn skin's accent.
          await open("fern", "checkout", "main#main[data-kit-rules-main] #jn-co-name");
          expect(await page.locator(others).count()).toBe(0);
          expect(await face("main#main")).toContain("Manrope");
          await page.fill("#jn-co-name", "Kwame");
          await page.fill("#jn-co-email", "kwame.skins@juniper-diners.dev");
          await page.fill("#jn-co-phone", "(555) 019-2205");
          const press = page.locator("[data-kit-contract]").first();
          await page.waitForSelector('[data-kit-contract]:not([aria-disabled="true"])', { timeout: 20_000 }).catch(async (e: unknown) => {
            throw new Error(`${String(e)}\nmain: ${(await page.locator("main").innerText()).slice(0, 1500)}`);
          });
          expect(await press.evaluate((el) => el.closest("[data-kit-slot], [data-slot]") === null)).toBe(true);
          expect(await press.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Manrope");
          expect(await press.evaluate((el) => el.classList.contains("kit-contract") && !(el as HTMLButtonElement).disabled)).toBe(true);
          expect(await press.textContent()).not.toMatch(/[$€£]|\d/);
          // Once its colour has eased from the greyed "not yet" to the press (the page's own transition).
          await page.waitForFunction(() => getComputedStyle(document.querySelector("[data-kit-contract]")!).backgroundColor === "rgb(31, 75, 54)", null, { timeout: 10_000 }).catch(() => undefined);
          expect(await press.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(31, 75, 54)");

          // The cart, finding an order, the diner's orders, large orders and the gift card are rules screens too.
          for (const path of ["cart", "find", "orders", "large", "gift-card"]) {
            await open("fern", path, '[data-kit-slot="header"]');
            await page.waitForSelector("main#main", { timeout: 20_000 });
            expect(await page.locator("main#main[data-kit-rules-main]").count(), path).toBe(1);
            expect(await page.locator(others).count(), path).toBe(0);
            expect(await face("main#main"), path).toContain("Manrope");
          }
          // A page's address is held (the not-found screen until the kitchen draws pages): a free screen.
          await open("fern", "pages/our-story", '[data-kit-slot="header"]');
          expect(new URL(page.url()).pathname).toBe(`${at("fern")}pages/our-story`);
          expect(await page.locator("[data-kit-rules-main]").count()).toBe(0);

          // The kitchen's legal texts (contract 1.1): published in Studio, the band after the skin's footer, outside every
          // slot, links each written page at its own address; the skin's footer repeats them read-only; a legal page is a
          // rules screen in the kitchen's own face, the terms page saying how the contract is made.
          const one = `?connectionId=${encodeURIComponent(db["fern"]!)}`;
          for (const [kind, text] of Object.entries({ legal_notice: "Juniper Kitchen, 112 Junction Ave.", privacy: "We keep your name and e-mail.", terms: "## Your order\nOur terms." })) ok(await staff.put(`/api/v1/legal/apps/ordering/drafts/${kind}${one}`, { body: text }));
          ok(await staff.post(`/api/v1/legal/apps/ordering/publish${one}`, {}));
          await open("fern", "", "nav[data-kit-band] a");
          const band = page.locator("nav[data-kit-band]");
          expect(await band.isVisible()).toBe(true);
          expect(await band.evaluate((el) => el.closest("[data-kit-slot], [data-slot]") === null)).toBe(true);
          expect(await band.locator("a").allTextContents()).toEqual(["Legal notice", "Terms and conditions", "Privacy"]);
          expect(await band.locator("a").nth(1).getAttribute("href")).toBe(`${at("fern")}legal/terms`);
          expect(await page.locator('[data-kit-slot="footer"]').innerText()).toContain("Terms and conditions");
          await band.locator("a").nth(1).click();
          await page.waitForSelector('main#main[data-kit-rules-main] [data-legal="contract-steps"]', { timeout: 20_000 });
          expect(new URL(page.url()).pathname).toBe(`${at("fern")}legal/terms`);
          expect(await page.locator(others).count()).toBe(0);
          expect(await face("main#main")).toContain("Manrope");
          expect(await page.locator("main#main h1").innerText()).toBe("Terms and conditions");
          expect(await page.locator('main#main [data-legal="contract-steps"] h2').innerText()).toBe("How your contract is made");

          // The page without its skin: the kitchen's own look.
          await open("fern", "?skin=off", "header.jn-head");
          expect(await page.locator("[data-kit-slot]").count()).toBe(0);
          expect(await page.getAttribute("html", "data-kit-skin")).toBeNull();

          // The second kitchen's page wears its own skin.
          await open("moss", "", '[data-kit-slot="header"]');
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-moss-skin");

          // A skin that hides the page's controls, and one that tries to cover the page: the kitchen's own header,
          // and the cover left out.
          await kitchen("hide");
          ok(
            await upload(
              skinBundle("skins/fernlight", (f) => {
                renamed("local-hide-skin", "Hide")(f);
                f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n.tools{display:none}\n`);
                f["css/footer.css"] = Buffer.from(`${(f["css/footer.css"] as Buffer).toString("utf8")}\n.ft ~ *{display:none}\nmain{display:none}\n.ft{position:fixed;inset:0;z-index:999}\n`);
              }),
            ),
          );
          ok(await installSkin("local-hide-skin", db["hide"]!));
          await open("hide", "", '[data-kit-slot="footer"]');
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-hide-skin");
          expect(await page.locator('[data-kit-slot="header"]').count()).toBe(0);
          expect(await page.locator("header.jn-head button[aria-label]").first().isVisible()).toBe(true);
          expect(await page.locator("main#main").isVisible()).toBe(true);
          expect(await page.locator('[data-kit-slot="footer"]').evaluate((el) => getComputedStyle(el.firstElementChild ?? el).position)).not.toBe("fixed");
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 300_000);
    });
  });
});
