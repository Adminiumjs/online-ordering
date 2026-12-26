/**
 * POINTS IN A BROWSER, ON THE SERVED PAGES.
 *
 * The built order page and the kitchen's screens as Adminium serves them: a
 * guest follows the e-mailed link to their own page, joins with a press,
 * swaps, puts the reward on an order and places it; a cook, holding that role
 * alone, sees the guest's points on the ticket. A page whose files went with
 * an update says so and offers to load again. With `CONTRACT_SHOTS` a folder,
 * each step leaves its picture there.
 */
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

import type { Browser, Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Row } from "../data/wire.ts";
import { DEMO_START } from "../demo/world.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "../testing/contract-harness.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const why = missing() ?? missingAddOn("offers");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_POINTS_BROWSER_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 320);
const SHOTS = process.env["CONTRACT_SHOTS"] ?? "";

describe.skipIf(why !== null)(`points on the served pages${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const email = `ama.pages.${engine}@juniper-diners.dev`;
      let stand: Stand;
      let browser: Browser;
      let page: Page;
      const wrong: string[] = [];

      const shot = async (of: Page, name: string) => {
        if (SHOTS === "") return;
        mkdirSync(SHOTS, { recursive: true });
        await of.screenshot({ path: join(SHOTS, `${engine}-${name}.png`), fullPage: true });
      };
      const card = () => page.locator(".jn-acct-pts");
      const add = async (table: string, values: Record<string, unknown>): Promise<Row> => ok(await stand.staff.post<{ data: Row }>(stand.data(table), { values }), 201).data;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_points_web_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { addOns: ["offers"], built: true });
        await stand.server.setClock(DEMO_START - 30_000);
        const settings = (await stand.rows("offers_settings"))[0]!;
        ok(await stand.staff.patch(`${stand.data("offers_settings")}/${String(settings.id)}`, { values: { points_state: "on", points_by: "money", points_each: "1.00", points_terms: "You can leave at any time.", points_terms_version: "1" } }));
        await add("offers_points_rewards", { name: "$5.00 off", points: 50, worth: "amount", value: "5.00" });
        await (await stand.kitchenAgain()).carryPoints();
        await add("customers", { email, name: "Ama" });
        const { chromium } = await import("@playwright/test");
        browser = await chromium.launch();
        page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
        page.on("pageerror", (e) => wrong.push(String(e)));
      }, 400_000);
      afterAll(async () => {
        await browser?.close();
        await stand?.server.stop();
      });

      it("a guest follows the e-mailed link, and joins with a press of their own", async () => {
        await page.goto(`${stand.server.base}/apps/ordering/customer/`);
        await page.locator("nav").first().getByRole("button", { name: "Order again" }).or(page.locator("nav").first().getByRole("link", { name: "Order again" })).first().click();
        await page.locator("#main input[type=email]").fill(email);
        const before = await stand.mailCount();
        await page.locator("#main").getByRole("button", { name: "Send the link" }).click();
        const mail = await stand.mailTo(email, before);
        await page.locator("#main input:not([type=email])").or(page.getByRole("button", { name: "Use a code instead" })).first().waitFor();
        if (await page.getByRole("button", { name: "Use a code instead" }).isVisible()) await page.getByRole("button", { name: "Use a code instead" }).click();
        await page.locator("#main input:not([type=email])").first().fill(/\b(\d{6})\b/.exec(mail.text)![1]!);
        const go = page.getByRole("button", { name: "Open my orders" });
        if (await go.isVisible().catch(() => false)) await go.click().catch(() => undefined);
        await card().getByRole("heading", { name: "Collect points" }).waitFor();
        await shot(page, "1-join");
        expect(await stand.rows("offers_points_members")).toEqual([]);
        await card().getByRole("button", { name: "Join" }).click();
        await card().getByText("You are in.").waitFor();
        expect((await stand.rows("offers_points_members")).map((one) => one["email"])).toEqual([email]);
      }, 240_000);

      it("swaps on the page, puts the reward on an order at checkout, and places it", async () => {
        const member = (await stand.rows("offers_points_members"))[0]!;
        await add("offers_points_adjustments", { member_id: member.id, points: 60, reason: "Welcome" });
        await page.reload();
        await card().getByText("60", { exact: true }).first().waitFor();
        await card().getByRole("button", { name: "Swap 50 points for $5.00 off" }).click();
        await page.getByRole("dialog").getByRole("button", { name: "Swap" }).click();
        await card().getByText("Swapped. You have 10 points left.").waitFor();
        await shot(page, "2-held");
        await card().getByRole("button", { name: "Order something" }).click();
        await page.locator("#main").getByRole("button", { name: /Lemonade/ }).first().click();
        const sheet = page.getByRole("dialog");
        if (await sheet.isVisible({ timeout: 3_000 }).catch(() => false)) await sheet.getByRole("button", { name: /Add to order/ }).click();
        // The cart opens by itself with the first dish.
        await page.getByRole("button", { name: /^Checkout/ }).first().click();
        await page.locator("#jn-co-name").fill("Ama");
        await page.locator("#main input[type=email]").fill(email);
        await page.getByRole("button", { name: "Use it on this order" }).click();
        await page.getByText("Reward: $5.00 off").first().waitFor();
        await shot(page, "3-checkout");
        const orders = (await stand.rows("orders")).length;
        await page.locator("[data-kit-contract]").first().click();
        await page.locator("#jn-view-title").waitFor({ timeout: 30_000 }).catch(async (error: unknown) => {
          throw new Error(`${String(error)}\n${(await page.locator("#main").innerText()).slice(0, 2000)}`);
        });
        const made = (await stand.rows("orders")).sort((a, b) => Number(b.id) - Number(a.id));
        expect(made.length).toBe(orders + 1);
        expect([made[0]!["email"], Number(made[0]!["discount"]) > 0]).toEqual([email, true]);
      }, 240_000);

      it("a cook, holding that role alone, reads the guest's points on the ticket", async () => {
        const order = (await stand.rows("orders")).find((one) => one["email"] === email)!;
        const role = ok(await stand.staff.get<{ roles: { id: string; name: string }[] }>("/api/v1/roles")).roles.find((one) => one.name === "Kitchen")!;
        const invited = ok(await stand.staff.post<{ invite: { token: string } }>("/api/v1/users", { email: `cook.pages.${engine}@juniper-kitchen.dev`, name: "Cole", roleIds: [role.id] }), 201);
        const password = `${randomBytes(18).toString("base64url")}Aa1!`;
        const cook = new Caller(stand.server.base, { origin: stand.server.base });
        ok(await cook.post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
        await cook.signInToScreens(`cook.pages.${engine}@juniper-kitchen.dev`, password);
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
        await context.addCookies(cook.cookies.split("; ").map((pair) => ({ name: pair.slice(0, pair.indexOf("=")), value: pair.slice(pair.indexOf("=") + 1), url: stand.server.base })));
        const board = await context.newPage();
        board.on("pageerror", (e) => wrong.push(String(e)));
        await board.goto(`${stand.server.base}/apps/ordering/staff/`);
        await board.getByRole("button", { name: `Open ticket ${String(order["number"])}, Ama` }).or(board.getByRole("button", { name: `Open ticket #${String(order["number"])}` })).first().click();
        await board.getByRole("dialog").getByText(/^10 points/).waitFor();
        await shot(board, "4-ticket");
        await context.close();
        expect(wrong).toEqual([]);
      }, 240_000);

      it("a page whose files went with an update offers Load again, and loads", async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US" });
        const left = await context.newPage();
        let gone = true;
        // The page's first script is there, what it asks for next is not.
        await left.route(/\/assets\/DinerApp[^/]*\.js/, (route) => (gone ? route.fulfill({ status: 404, body: "" }) : route.continue()));
        await left.goto(`${stand.server.base}/apps/ordering/customer/`);
        await left.locator("[data-load-again]").waitFor();
        await shot(left, "5-load-again");
        gone = false;
        await left.getByRole("button", { name: "Load again" }).click();
        await left.locator("#main h1").first().waitFor();
        await context.close();
      }, 120_000);
    });
  });
});
