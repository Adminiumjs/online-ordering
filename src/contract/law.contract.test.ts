/**
 * THE LAW IN FORCE, ON EVERY ENGINE (product research, not legal advice).
 *
 * A kitchen set up on this build, on a BUILT Adminium, its sample added (an
 * American kitchen: its country is the US):
 *
 *   1. the sample's settings read as a kitchen from before (no owner set it
 *      up): its EU parts off, its tax added on top; an order's tax is the rate
 *      on top of its subtotal, and its confirmation carries no EU line;
 *   2. its country set to Germany (typed "de", kept as "DE"): the EU parts
 *      show, its prices keep tax on top and the kitchen screen asks; set up
 *      afresh by its owner there, its prices include VAT (a kitchen of its
 *      own: each order names its kitchen, so one with orders keeps its
 *      settings row; the new one starts as a new kitchen does, the sample
 *      taken out, its settings made, the sample's menu back). The order page is
 *      told so (`eu_on`, `vat_in_prices`); an order
 *      placed in German keeps it (`vat_in_prices` 1): its total is its
 *      subtotal, its tax the VAT inside it, its receipt's amount before tax
 *      the two apart; its confirmation says there is no right of withdrawal,
 *      carries the legal guarantee, and shows the VAT inside the total;
 *   3. the manager says tax is added on top after all: the next order adds it
 *      again, and the order placed before keeps its own figures;
 *   4. a price conversion's plan of the whole menu is kept on the settings row
 *      exactly as written, a price is written as the plan says, and the plan
 *      gives way to the mark that the prices were converted: what the kitchen
 *      screen does, through its own door.
 *
 * And THE UPDATE OF A RELEASED 0.3.3 KITCHEN, on the Adminium 0.3.3 asks for:
 *
 *   5. the released 0.3.3 installed from its published bytes, its sample
 *      added; THIS build's order page places an order on it (the page sends
 *      nothing an install still on 0.3.3 cannot take);
 *   6. updated to this build: the plan adds the settings' seven and the
 *      order's three columns, and the kitchen's own look on its order page
 *      (its tagline and accent pair, 0.3.5) and the version of the legal texts
 *      an order was placed under (0.3.5), and the review requests (0.3.10),
 *      allowed the manager's read of Forms & surveys' reviews once asked,
 *      nothing else; every order's subtotal, tax and
 *      total are the cents 0.3.3 stored, each marked as tax on top; the
 *      kitchen has no country, so its EU parts show, and its prices still have
 *      tax added on top until the manager says otherwise (the kitchen screen
 *      asks);
 *   7. the same order costs the same after the update; the manager says the
 *      prices include VAT, and the next order's total is its subtotal, with
 *      every order from before as it was.
 *
 * It runs with `CONTRACT=1`; the update needs the published 0.3.3
 * (`CONTRACT_LAW_FROM_TARBALL`, checked against RELEASES.json).
 */
import { existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { OrderBody, Row } from "../data/wire.ts";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { GUARANTEE, NO_WITHDRAWAL } from "../legal/texts.ts";
import { buildPlan, doneText, planText } from "../lib/convert.ts";
import { instantOf, venueDay } from "../lib/venueTime.ts";
import { canConvert, lawAsks } from "../lib/vat.ts";
import { EMAIL_TRANSLATIONS } from "../manifest/emails-i18n.ts";
import { appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, releasedBundle, until, type Engine, type Server } from "../testing/contract-harness.ts";
import { ADMIN, standUp, tab, type Mail, type Stand } from "../testing/contract-stand.ts";

const REQUIRED = process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1";
const why = missing();
const LAW_FROM = process.env["CONTRACT_LAW_FROM_TARBALL"] ?? "";
const updateWhy = why ?? (LAW_FROM === "" ? "CONTRACT_LAW_FROM_TARBALL is not set (the published 0.3.3)" : existsSync(LAW_FROM) ? null : `no tarball at ${LAW_FROM}`);
if (REQUIRED && updateWhy !== null) throw new Error(`the law's contract must run here, and cannot: ${updateWhy}`);
/** After `texts.contract.test.ts`'s servers: the new kitchen's first, the updated kitchen's after them. */
const PORT_BASE = Number(process.env["CONTRACT_LAW_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 260);
const UPDATE_BASE = PORT_BASE + ENGINES.length * PORTS_PER_ENGINE;
/** The kitchen its owner sets up afresh, after the updated kitchen's. */
const FRESH_BASE = UPDATE_BASE + ENGINES.length * PORTS_PER_ENGINE;

const TODAY = venueDay(DEMO_START, DEMO_ZONE);
const at = (time: string) => new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString();
/** An email's words as they reach a reader: every run of spaces (a no-break one too) as one. */
const flat = (text: string) => text.replace(/[\s  ]+/g, " ").trim();
const cents = (value: unknown) => Math.round(Number(value) * 100);
/** The VAT inside an amount at a rate, and the rate added on top: as the manifest's formulas round them. */
const inside = (amount: unknown, rate: number) => Math.round((cents(amount) * rate) / (100 + rate));
const onTop = (amount: unknown, rate: number) => Math.round((cents(amount) * rate) / 100);
const money = (order: Record<string, unknown>) => [order["subtotal"], order["tax"], order["total"]].map(cents);
const SAMPLE_RATE = 8.25;

/** A bowl with its three options and two cookies, by this Adminium's ids. */
async function cart(diner: AdminiumDiner, values: Record<string, unknown>, time = "14:00"): Promise<OrderBody> {
  const menu = await diner.menu();
  const bowl = menu.items.find((d) => d["name"] === "Signature grain bowl")!;
  const cookie = menu.items.find((d) => d["name"] === "Brown butter cookie")!;
  const groups = menu.groups.filter((g) => g["item_id"] === bowl.id).map((g) => g.id);
  const option = (name: string) => menu.options.find((o) => o["name"] === name && groups.includes(o["group_id"] as number))!.id;
  return {
    values: { pickup_at: at(time), ...values },
    children: {
      order_items: [
        { values: { menu_item_id: bowl.id, qty: 1 }, children: { order_item_modifiers: ["Farro", "Grilled chicken", "Avocado"].map((n) => ({ values: { modifier_id: option(n) } })) } },
        { values: { menu_item_id: cookie.id, qty: 2 } },
      ],
    },
  };
}

/** A refusal with what Adminium said beside it, for a failure to show. */
async function said<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const e = error as { status?: number; code?: string; params?: unknown; details?: unknown };
    throw new Error(`${String(e.status)} ${String(e.code)} ${JSON.stringify(e.params ?? e.details ?? {})}`);
  }
}

/** Priced by Adminium, then placed at that price: the page's two steps. */
async function place(diner: AdminiumDiner, body: OrderBody, key: string): Promise<Row> {
  const quote = await said(() => diner.quote(body));
  return (await said(() => diner.place({ ...body, expect: { total: String(quote.data["total"]) } }, `${key}-0123456789abcdefgh`.replace(/[^A-Za-z0-9-]/g, "").toLowerCase()))).data;
}

describe.skipIf(why !== null)(`the law in force on a kitchen set up on this build${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let diner: AdminiumDiner;
      const address = (who: string) => `${who}.law.${engine}@juniper-diners.dev`;
      const settings = async () => (await stand.rows("settings"))[0]!;
      const setSettings = async (values: Record<string, unknown>) => {
        const row = await settings();
        const reply = await stand.staff.patch(`${stand.data("settings")}/${String(row.id)}`, { values });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 800)).toBe(200);
        return settings();
      };
      const confirmation = async (who: string, made: Row, before: number): Promise<Mail> => {
        await until(async () => (await stand.messagesOf(made.id)).find((m) => m["kind"] === "order-confirmation" && m["status"] === "sent"), `the confirmation to ${who}`, 150_000);
        return stand.mailTo(address(who), before);
      };
      let german: Row;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_law_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`);
        await stand.server.setClock(DEMO_START - 30_000);
        diner = await stand.dinerOf();
      }, 300_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("keeps the American sample's settings as a kitchen from before: EU parts off, tax added on top, nothing asked, no EU line in its confirmation", async () => {
        const row = await settings();
        // The sample's row is not a kitchen set up by its owner: no stamp, so its prices keep tax on top until it says.
        expect([row["home_country"], row["eu_on"] ?? null, row["tax_mode"] ?? null, row["set_up_at"] ?? null, Number(row["vat_in_prices"])]).toEqual(["US", null, null, null, 0]);
        expect(lawAsks(row)).toEqual({ country: false, vat: null, resume: false });
        const served = await diner.settings();
        expect([served["eu_on"] ?? null, Number(served["vat_in_prices"])]).toEqual([null, 0]);

        const before = await stand.mailCount();
        const made = await place(diner, await cart(diner, { name: "Ann", email: address("ann"), language: "en-US" }), `ann-${engine}`);
        expect(Number(made["vat_in_prices"])).toBe(0);
        expect(cents(made["tax"])).toBe(onTop(made["subtotal"], SAMPLE_RATE));
        expect(cents(made["total"])).toBe(cents(made["subtotal"]) + cents(made["tax"]));
        const mail = await confirmation("ann", made, before);
        expect(flat(mail.text)).not.toContain(NO_WITHDRAWAL["en-US"]);
        expect(flat(mail.text)).not.toContain(GUARANTEE["en-US"].title);
      }, 300_000);

      it("moved to Germany, asks how its prices are typed and keeps tax on top meanwhile; a kitchen its owner sets up there reads its prices as including VAT, its order and confirmation carry the lines", async () => {
        const moved = await setSettings({ home_country: "de" });
        expect([moved["home_country"], Number(moved["eu_on"]), Number(moved["vat_in_prices"])]).toEqual(["DE", 1, 0]);
        expect(lawAsks(moved)).toEqual({ country: false, vat: "old", resume: false });
        // The owner sets a kitchen up afresh there: the settings row made by a person is stamped, and its prices include
        // VAT. Each order names its kitchen (0.3.10), so this kitchen, with orders, keeps its settings row: the fresh one
        // is a kitchen of its own, started as a new one is. The sample taken out (nothing real points at it), the
        // kitchen's settings made, the sample's menu put back around them. The rest of this run is on that kitchen.
        const kept = await stand.staff.send("DELETE", `${stand.data("settings")}/${String(moved.id)}`);
        expect([kept.status, kept.code]).toEqual([409, "CONFLICT"]);
        await stand.server.stop();
        stand = await standUp(engine as Engine, FRESH_BASE + index * PORTS_PER_ENGINE, `oo_law_fresh_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`);
        const removed = ok(await stand.staff.post<{ kept: number }>("/api/v1/apps/ordering/sample-data/remove", { keepChanged: false }));
        expect([removed.kept, (await stand.rows("settings")).length, (await stand.rows("orders")).length]).toEqual([0, 0, 0]);
        const made = await stand.staff.post(stand.data("settings"), { values: { venue_name: "Juniper Kitchen", address: "Bergmannstraße 12, Berlin", phone: "+49 30 1234567", home_country: "de", tax_rate: SAMPLE_RATE } });
        expect(made.status, JSON.stringify(made.body).slice(0, 800)).toBe(201);
        await stand.server.setClock(DEMO_START, true);
        ok(await stand.staff.post("/api/v1/apps/ordering/sample-data"));
        await until(async () => (ok(await stand.staff.get<{ loaded: boolean }>("/api/v1/apps/ordering/sample-data")).loaded ? true : undefined), "the sample's menu to be put back");
        await stand.server.setClock(DEMO_START - 30_000);
        diner = await stand.dinerOf();
        // The sample keeps the kitchen's own settings: one row, the owner's.
        expect((await stand.rows("settings")).length).toBe(1);
        const row = await settings();
        expect([row["home_country"], Number(row["eu_on"]), Number(row["vat_in_prices"]), Number.isNaN(Date.parse(String(row["set_up_at"])))]).toEqual(["DE", 1, 1, false]);
        // Asked once, so a change of country never turns the prices unseen.
        expect(lawAsks(row)).toEqual({ country: false, vat: "new", resume: false });
        const served = await diner.settings();
        expect([Number(served["eu_on"]), Number(served["vat_in_prices"])]).toEqual([1, 1]);

        const before = await stand.mailCount();
        german = await place(diner, await cart(diner, { name: "Ada", email: address("ada"), language: "de-DE" }, "14:15"), `ada-${engine}`);
        expect(Number(german["vat_in_prices"])).toBe(1);
        expect(cents(german["total"])).toBe(cents(german["subtotal"]));
        expect(cents(german["tax"])).toBe(inside(german["subtotal"], SAMPLE_RATE));
        const stored = await stand.order(String(german["number"]));
        expect(cents(stored["net_subtotal"])).toBe(cents(stored["subtotal"]) - cents(stored["tax"]));
        expect(Number(stored["vat_inside"])).toBe(1);

        const mail = await confirmation("ada", german, before);
        const text = flat(mail.text);
        expect(text).toContain(flat(NO_WITHDRAWAL["de-DE"]));
        expect(text).toContain(GUARANTEE["de-DE"].title);
        expect(text).toContain(flat(GUARANTEE["de-DE"].paras[0]));
        expect(text).toContain(EMAIL_TRANSLATIONS["de-DE"]!.vatIncluded);
        // The tax is inside the total, never a line added on top of it.
        expect(text).not.toContain(`${EMAIL_TRANSLATIONS["de-DE"]!.tax} `);
      }, 600_000);

      it("adds tax on top again once the manager says so; the order placed before keeps its own figures", async () => {
        const row = await setSettings({ tax_mode: "added" });
        expect(Number(row["vat_in_prices"])).toBe(0);
        expect(lawAsks(row).vat).toBe(null);
        const quote = await said(async () => diner.quote(await cart(diner, { name: "Bo", email: address("bo"), language: "en-US" }, "14:30")));
        expect(Number(quote.data["vat_in_prices"])).toBe(0);
        expect(cents(quote.data["total"])).toBe(cents(quote.data["subtotal"]) + onTop(quote.data["subtotal"], SAMPLE_RATE));
        expect(money(await stand.order(String(german["number"])))).toEqual(money(german));
      }, 120_000);

      it("keeps a conversion's plan of the whole menu as written, writes a price as the plan says, and clears the plan: through the kitchen's own door", async () => {
        const menu = await stand.kitchen.menu();
        const plan = buildPlan(menu, (await settings())["tax_rate"], DEMO_CURRENCY);
        expect(plan.lines.length).toBeGreaterThan(20);
        const text = planText(plan);
        await stand.kitchen.saveLaw({ vat_convert: text, tax_mode: "included" });
        const kept = await settings();
        expect([kept["vat_convert"], kept["tax_mode"], Number(kept["vat_in_prices"])]).toEqual([text, "included", 1]);
        expect(lawAsks(kept)).toEqual({ country: false, vat: null, resume: true });
        const first = plan.lines.find((l) => l.table === "menu_items")!;
        await stand.kitchen.setPrice(first.table, first.id, first.column, first.to);
        const dish = (await stand.rows("menu_items")).find((d) => Number(d.id) === first.id)!;
        expect(cents(dish["price"])).toBe(cents(first.to));
        const mark = doneText(plan.rate, new Date(DEMO_START).toISOString());
        await stand.kitchen.saveLaw({ vat_convert: mark });
        const done = await settings();
        expect([done["vat_convert"], lawAsks(done).resume, canConvert(done, false)]).toEqual([mark, false, false]);
      }, 120_000);
    });
  });
});

const updateTitle = `the update of a released 0.3.3 kitchen to this build${updateWhy === null ? "" : ` — skipped: ${updateWhy}`}`;
describe.skipIf(updateWhy !== null)(updateTitle, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const port = UPDATE_BASE + index * PORTS_PER_ENGINE;
      const database = `oo_law_update_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`;
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let ids: Record<string, string> = {};
      let diner: AdminiumDiner;
      let before: Map<number, number[]> = new Map();
      let early: Row;
      const address = (who: string) => `${who}.update.${engine}@juniper-diners.dev`;

      const learn = async () => {
        const schema = ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${connectionId}/schema`));
        ids = Object.fromEntries(schema.model.tables.filter((t) => t.name.startsWith("ordering_")).map((t) => [t.name.slice("ordering_".length), t.id]));
      };
      const data = (ref: string) => `/api/v1/data/${connectionId}/${encodeURIComponent(ids[ref]!)}`;
      const rows = async (ref: string): Promise<Row[]> => {
        const out: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const page = ok(await staff.get<{ data: Row[] }>(`${data(ref)}?limit=200&offset=${String(offset)}`)).data;
          out.push(...page);
          if (page.length < 200) return out;
        }
      };
      const upload = async (bundle: { buffer: Buffer; integrity: string }) => {
        const reply = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
        expect([200, 201], JSON.stringify(reply.body).slice(0, 800)).toContain(reply.status);
      };
      /** This build's order page, booted from the customer config as the customer build boots it. */
      const page = async () => {
        const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string> }>("/apps/ordering/customer/surface-config.json"));
        const originFetch: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          return fetch(input, { ...init, headers });
        };
        return new AdminiumDiner(
          { baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }) },
          { fetch: originFetch, storage: tab() },
        );
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, port, DEMO_START - 60_000, { database });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
      }, 240_000);

      afterAll(async () => {
        await server?.stop();
        rmSync(join(tmpdir(), `adminium-e2e-source-sqlite-${String(port)}.db`), { force: true });
      });

      it("installs the RELEASED 0.3.3, adds its sample, and takes an order from THIS build's order page", async () => {
        const released = releasedBundle(LAW_FROM);
        expect(released.version).toBe("0.3.3");
        await upload(released);
        const body = { key: released.key, version: released.version, connectionId };
        const plan = ok(await staff.post<{ plan: { installable: boolean; checksum: string } }>("/api/v1/apps/plan", body)).plan;
        expect(plan.installable).toBe(true);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        await learn();
        await server.setClock(DEMO_START, true);
        ok(await staff.post("/api/v1/apps/ordering/sample-data"));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>("/api/v1/apps/ordering/sample-data")).loaded ? true : undefined), "the sample to be added");
        await server.setClock(DEMO_START + 30_000);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));

        // This build's page on a kitchen still on 0.3.3: no EU parts (nothing tells it to show them), and the order goes.
        diner = await page();
        const served = await diner.settings();
        expect("eu_on" in served).toBe(false);
        early = await place(diner, await cart(diner, { name: "Vera", email: address("vera"), language: "en-US" }), `vera-${engine}`);
        expect(early["status"]).toBe("placed");
        expect(cents(early["total"])).toBe(cents(early["subtotal"]) + onTop(early["subtotal"], SAMPLE_RATE));
        before = new Map((await rows("orders")).map((o) => [Number(o.id), money(o)]));
        expect(before.size).toBeGreaterThan(50);
      }, 300_000);

      it("updates to this build: the settings' and the order's new columns, the kitchen's look, nothing else", async () => {
        const app = appBundle();
        await upload(app);
        const plan = ok(
          await staff.post<{ plan: { installable: boolean; checksum: string; problems: unknown[]; tables: { ref: string; action: string; edits: { kind: string; column: string; values?: string[] }[]; blocked: unknown[] }[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId }),
        ).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const added = Object.fromEntries(
          plan.tables
            .map((t) => [t.ref, t.edits.filter((e) => e.kind === "add-column").map((e) => e.column).sort()] as const)
            .filter(([, list]) => list.length > 0),
        );
        // And the review requests (0.3.10): the kitchen's e-mail, review link and switches; an order's kitchen, its no,
        // the told-them tick and when it may be asked; the two review mails' kinds. And how new reviews go out (0.3.11).
        // And points (0.3.13), money given back at the counter and the sums and days of an order (0.3.14): the program as the order page reads it, whether an order and its refunds count, what is due. And how much of a payment may still go back (0.3.15).
        expect(added).toEqual({
          settings: ["accent", "accent_2", "accent_2_dark", "accent_dark", "announcement_link", "announcement_link_label", "announcement_on", "announcement_text", "email", "eu_on", "footer_contact", "footer_links", "heading_face", "home_country", "home_sections", "page_bg", "page_bg_dark", "review_link", "reviews_on", "reviews_public", "reviews_public_since", "reviews_publish", "reviews_publish_asked", "reviews_shown", "sells_eu", "set_up_at", "shape", "skin", "surface_bg", "surface_bg_dark", "tagline", "tax_mode", "text_face", "vat_convert", "vat_in_prices"],
          orders: ["asked_again", "asked_then", "back_ok", "books_net", "books_paid", "charged", "charged_tax", "collected", "elsewhere", "given_before", "legal_assumed", "legal_version", "net_subtotal", "no_review_request", "paid_in", "points_by", "points_due", "points_due_rated", "points_each", "points_from", "points_on", "points_rated", "receipt_net", "refunded_after", "rest_back", "rest_left", "rest_taken", "review_ask", "review_ask_from", "reviewed_at", "terms_accepted_at", "told_reviews", "vat_in_prices", "vat_inside", "venue_id"],
          menu_items: ["popular"],
          payments: ["may_return"],
          payment_refunds: ["after_pickup", "at_counter", "picked_at", "points_on", "refund_done_at"],
        });
        for (const t of plan.tables) {
          const others = t.edits.filter((e) => e.kind !== "add-column").map((e) => [e.kind, e.column, e.values]);
          expect([t.ref, t.action, t.blocked, others]).toEqual([t.ref, t.ref === "points_rules" ? "create" : "reuse", [], t.ref === "messages" ? [["enum-values", "kind", ["review-request", "review-reminder"]]] : t.ref === "payment_refunds" ? expect.arrayContaining([["enum-values", "method", ["cash", "card"]], ["drop-not-null", "payment_id", undefined]]) : []]);
        }
        const allowed = { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true };
        // The manager's read and answer of Forms & surveys' reviews is new: asked first, nothing moved, then allowed.
        const asked = await staff.post<{ error: { details: { reason: string } } }>("/api/v1/apps/ordering/update", allowed);
        expect([asked.status, asked.body.error.details.reason]).toEqual([422, "ROLE_TABLES_WIDER"]);
        const reply = await staff.post<{ from: string; to: string }>("/api/v1/apps/ordering/update", { ...allowed, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual(["0.3.3", app.version]);
        await learn();
      }, 300_000);

      it("keeps every order's subtotal, tax and total to the cent, each marked as tax on top; with no country the EU parts show, the prices still have tax on top, and the kitchen screen asks", async () => {
        const orders = await rows("orders");
        for (const order of orders) {
          const was = before.get(Number(order.id));
          if (was === undefined) continue;
          expect([order["number"], money(order)]).toEqual([order["number"], was]);
          expect([order["number"], Number(order["vat_in_prices"]), order["vat_inside"] ?? null]).toEqual([order["number"], 0, null]);
        }
        const row = (await rows("settings"))[0]!;
        expect([row["home_country"] ?? null, row["set_up_at"] ?? null, row["tax_mode"] ?? null, Number(row["eu_on"]), Number(row["vat_in_prices"])]).toEqual([null, null, null, 1, 0]);
        expect(lawAsks(row)).toEqual({ country: true, vat: "old", resume: false });
        const served = await diner.settings();
        expect([Number(served["eu_on"]), Number(served["vat_in_prices"])]).toEqual([1, 0]);
      }, 120_000);

      it("prices the same order the same after the update; once the manager says the prices include VAT the next total is its subtotal, and every order from before is as it was", async () => {
        const body = await cart(diner, { name: "Vera", email: address("vera2"), language: "en-US" });
        const same = await said(() => diner.quote(body));
        expect(money(same.data)).toEqual(money(early));
        expect(Number(same.data["vat_in_prices"])).toBe(0);

        const row = (await rows("settings"))[0]!;
        const reply = await staff.patch(`${data("settings")}/${String(row.id)}`, { values: { tax_mode: "included" } });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 800)).toBe(200);
        const now = await place(diner, await cart(diner, { name: "Wim", email: address("wim"), language: "en-US" }, "14:15"), `wim-${engine}`);
        expect(Number(now["vat_in_prices"])).toBe(1);
        expect(cents(now["total"])).toBe(cents(now["subtotal"]));
        expect(cents(now["tax"])).toBe(inside(now["subtotal"], SAMPLE_RATE));
        for (const order of await rows("orders")) {
          const was = before.get(Number(order.id));
          if (was !== undefined) expect([order["number"], money(order)]).toEqual([order["number"], was]);
        }
      }, 300_000);
    });
  });
});
