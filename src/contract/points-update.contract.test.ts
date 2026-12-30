/**
 * THE UPDATE OF A KITCHEN WHOSE OFFERS & GIFT CARDS KEEPS NO POINTS YET.
 *
 * 0.3.12 (`CONTRACT_POINTS_FROM`: the published bytes), the last release that goes in beside the add-on's release
 * before points (`CONTRACT_OLD_ADD_ONS_REPO`), updated in place to this build and the
 * add-on left as it is: codes and gift cards work, no points are spoken of,
 * and orders, those taken before the update too, are handed over and
 * refunded. The add-on updated after it, and the program switched on: the
 * same guest joins and collects.
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { instantOf, venueDay } from "../lib/venueTime.ts";
import { addOnBundle, appBundle, ENGINES, missing, missingAddOn, ok, OLD_ADD_ONS_REPO, PORTS_PER_ENGINE, releasedBundle, type Engine } from "../testing/contract-harness.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const FROM = process.env["CONTRACT_POINTS_FROM"] ?? "";
const why = missing() ?? (FROM === "" ? "CONTRACT_POINTS_FROM is not set (the published 0.3.12 package)" : existsSync(FROM) ? null : `no package at ${FROM}`) ?? missingAddOn("offers") ?? (OLD_ADD_ONS_REPO === "" ? "CONTRACT_OLD_ADD_ONS_REPO is not set" : missingAddOn("offers", OLD_ADD_ONS_REPO));
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_POINTS_UPDATE_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 310);

const TODAY = venueDay(DEMO_START, DEMO_ZONE);
const cents = (value: unknown) => Number(value).toFixed(2);
const key = () => randomBytes(18).toString("base64url");

describe.skipIf(why !== null)(`an Offers & gift cards from before points, and the update${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const email = `old.${engine}@juniper-diners.dev`;
      let stand: Stand;
      let before: Row;
      let code = "";

      const change = async (table: string, id: unknown, values: Record<string, unknown>) => ok(await stand.staff.patch<{ data: Row }>(`${stand.data(table)}/${String(id)}`, { values }));
      const learn = async () => {
        const schema = ok(await stand.staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        for (const table of schema.model.tables) stand.ids[table.name.replace(/^ordering_/, "")] ??= table.id;
      };
      const order = async (id: unknown) => (await stand.rows("orders")).find((one) => String(one.id) === String(id))!;
      const place = async (diner: AdminiumDiner, time: string): Promise<Row> => {
        const dish = (await diner.menu()).items.find((one) => one["name"] === "Margherita")!.id;
        const body = { values: { name: "Olu", email, language: "en-US", pickup_at: new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString() }, children: { order_items: [{ values: { menu_item_id: dish, qty: 1 } }], payments: [{ values: { card_code: code } }] } };
        const quote = await diner.quote(body);
        return (await diner.place({ ...body, expect: { total: cents(quote.data["total"]) } }, key())).data;
      };
      const handOver = async (id: unknown) => {
        const door = await stand.kitchenAgain();
        for (const [from, to] of [["placed", "confirmed"], ["confirmed", "preparing"], ["preparing", "ready"]] as const) await door.move(Number(id), from, to);
        await door.handOff(Number(id), "gift_card");
        expect((await order(id))["status"]).toBe("picked_up");
      };
      const refund = async (id: unknown, amount: string) => {
        const payment = (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(id))!;
        ok(await stand.staff.post(stand.data("payment_refunds"), { values: { payment_id: payment.id, order_id: id, amount, reason: "Cold", client_key: key() } }), 201);
        return cents((await stand.rows("payments")).find((one) => one.id === payment.id)!["kept"]);
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_points_up_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { app: releasedBundle(FROM), addOns: ["offers"], addOnsRepo: OLD_ADD_ONS_REPO });
        await stand.server.setClock(DEMO_START - 30_000);
        const schema = ok(await stand.staff.get<{ model: { relations: { id: string; from: { tableId: string; columns: string[] } }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        const actions = schema.model.relations.find((relation) => relation.from.tableId === stand.ids["offers_card_actions"] && relation.from.columns.join() === "card_id")!.id;
        const card = ok(await stand.staff.post<{ data: Row }>(stand.data("offers_gift_cards"), { values: { kind: "card" }, children: { [actions]: [{ values: { action: "issue", amount: "90.00", reason: "Sold at the desk", paid_by: "cash" } }] } }), 201).data;
        code = String(ok(await stand.staff.get<{ data: Row }>(`${stand.data("offers_gift_cards")}/${String(card.id)}`)).data["code"]);
        before = await place(await stand.dinerOf(), "12:15");
      }, 400_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("updates with the add-on as it is, and asks the operator what its people may do more", async () => {
        const app = appBundle();
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
        const plan = ok(await stand.staff.post<{ plan: { installable: boolean; problems: unknown[]; checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const asked: string[] = [];
        const said: Record<string, true> = {};
        for (;;) {
          const reply = await stand.staff.post<{ to?: string; error?: { details?: { reason?: string } } }>("/api/v1/apps/ordering/update", { planChecksum: plan.checksum, publicAccess: true, ...said });
          if (reply.status === 200) break;
          const reason = String(reply.body.error?.details?.reason);
          const answer = { ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables", PUBLIC_WIDER: "publicWider" }[reason];
          expect(answer !== undefined && asked.length < 4, JSON.stringify(reply.body).slice(0, 1500)).toBe(true);
          asked.push(reason);
          said[answer!] = true;
        }
        console.info(`[update beside an older Offers, ${engine}] the operator is asked: ${asked.join(", ")}`);
        await learn();
      }, 240_000);

      it("takes, hands over and refunds orders, one from before the update too, and speaks of no points", async () => {
        // What each payment from before may still give back, filled by the update.
        const payments = await stand.rows("payments");
        expect(payments.length).toBeGreaterThan(0);
        for (const one of payments) expect([one.id, cents(one["may_return"])]).toEqual([one.id, cents(Number(one["amount"]) - Number(one["returned"]) - Number(one["refunded_elsewhere"] ?? 0))]);
        const door = await stand.kitchenAgain();
        await door.carryPoints();
        const guest = await stand.dinerOf();
        expect([(await guest.config()).offers, await guest.pointsProgram(), await door.guestPoints(email), await stand.rows("points_rules")]).toEqual([true, null, null, []]);
        await handOver(before.id);
        expect(await refund(before.id, "4.61")).toBe("10.00");
        const now = await place(guest, "12:45");
        await handOver(now.id);
        expect(await refund(now.id, "4.61")).toBe("10.00");
      }, 180_000);

      it("collects once the add-on is updated and its owner switches points on; the orders before stay as they were", async () => {
        const offers = addOnBundle("offers");
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(offers.integrity)}`, offers.buffer)).status);
        const planned = ok(await stand.staff.post<{ checksum?: string }>("/api/v1/add-ons/offers/update/plan", { to: offers.version }));
        const reply = await stand.staff.post("/api/v1/add-ons/offers/update", { to: offers.version, ...(planned.checksum === undefined ? {} : { planChecksum: planned.checksum }), publicAccess: true, publicWider: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        await learn();
        await change("offers_settings", (await stand.rows("offers_settings"))[0]!.id, { points_state: "on", points_by: "money", points_each: "1.00", points_terms: "You can leave at any time.", points_terms_version: "1" });
        await (await stand.kitchenAgain()).carryPoints();

        if (!(await stand.rows("customers")).some((one) => one["email"] === email)) ok(await stand.staff.post(stand.data("customers"), { values: { email, name: "Olu" } }), 201);
        const diner = await stand.dinerOf();
        const mails = await stand.mailCount();
        await diner.requestSignIn(email, "en-US");
        await diner.verifyCode(email, /\b(\d{6})\b/.exec((await stand.mailTo(email, mails)).text)?.[1] ?? "");
        const program = (await diner.pointsProgram())!;
        expect(program.rules.each).toBe(1);
        await diner.pointsAct({ kind: "join", name: "Olu", language: "en-US" }, key());
        const next = await place(diner, "13:15");
        await handOver(next.id);
        const mine = await diner.myPoints(program, DEMO_START);
        expect([mine.member!.balance, mine.entries.map((one) => one.label)]).toEqual([13, [String(next["number"])]]);
        expect((await (await stand.kitchenAgain()).guestPoints(email))?.balance).toBe(13);
      }, 240_000);
    });
  });
});
