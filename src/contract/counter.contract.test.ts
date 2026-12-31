/**
 * MONEY GIVEN BACK AT THE COUNTER, AND A MONTH OF THE KITCHEN'S BOOKS.
 *
 * A kitchen on the last release with Offers & gift cards and its points on
 * takes orders every way there is: cash, card, a gift card whole or in part,
 * online; some of it goes back, one is cancelled and one never collected.
 * Then the update in place to this build, more of the same, and money the
 * counter took handed back, in cash and to a card. Asked as a cook, as a
 * manager, and by a key that holds the cook's role.
 *
 *   the rows     every new column of an order or a refund from before the
 *                update says what the same trade on this build would;
 *   the counter  no more goes back than was taken there, the points follow,
 *                and a hand-over is not taken back after it;
 *   the days     payments, refunds and what the counter took, added up by the
 *                way the money came, are what was typed here, to the cent;
 *   the books    connected in Adminium, they hold every order and refund of
 *                those days, and its own comparison finds nothing apart.
 *
 * On SQLite, Postgres and MySQL. It needs the released package
 * (`CONTRACT_FROM_TARBALL`) and the add-ons' checkout.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START } from "../demo/world.ts";
import { appBundle, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, releasedBundle, releasedMissing, until, writePast, type Engine } from "../testing/contract-harness.ts";
import { cents, helpers, key, refusal } from "../testing/contract-people.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const why = missing() ?? releasedMissing() ?? missingAddOn("offers");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_COUNTER_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 330);
const DAY = 86_400_000;
const n = (value: unknown) => Math.round(Number(value ?? 0) * 100);
/** Two Margheritas with their tax at 20 %, in cents. */
const TOTAL = 3240;
/** Given back of a payment of 32.40, as the last release let a kitchen do. */
const TOO_MUCH = 5000;
/** Given back to a gift card before its order is picked up, so that the counter takes it again. */
const BEFORE = 400;

describe.skipIf(why !== null)(`the counter's refunds${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const database = `oo_counter_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`;
      let stand: Stand;
      const h = helpers(() => stand, engine);
      const ama = `ama.books.${engine}@juniper-diners.dev`;
      let page: AdminiumDiner;
      let manager: Awaited<ReturnType<typeof h.staffed>>;
      let cook: Awaited<ReturnType<typeof h.staffed>>;
      const o: Record<string, Row> = {};
      /** What was taken and given back at the counter and by card, by way, as it was typed here. */
      const money: Record<string, number> = {};
      const took = (way: string, amount: number) => void (money[way] = (money[way] ?? 0) + amount);

      const moved = (days: number) => stand.server.setClock(DEMO_START + days * DAY);
      const learn = async () => {
        const schema = ok(await stand.staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        for (const table of schema.model.tables) stand.ids[table.name.replace(/^ordering_/, "")] ??= table.id;
      };
      const placed = async (name: string, time: string, card?: string) => {
        o[name] = await h.place(page, ama, time, card === undefined ? {} : { card }).catch((error: { code?: string; status?: number; params?: unknown }) => {
          throw new Error(`${name} at ${time}: ${String(error.status)} ${String(error.code)} ${JSON.stringify(error.params)}`);
        });
        return o[name];
      };
      /** MySQL keeps whole seconds; at a counter a hand-over and a refund are minutes apart. */
      const later = () => new Promise((next) => setTimeout(next, 2_100));
      const toShelf = async (name: string) => h.walk(await stand.kitchenAgain(), o[name]!.id);
      const handOver = async (name: string, way: "cash" | "card" | "gift_card" | "online" | "mixed", rest?: "cash" | "card") => (await stand.kitchenAgain()).handOff(o[name]!.id, way, rest);
      const paymentOf = async (name: string) => (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(o[name]!.id))!;
      const toCard = async (name: string, amount: number) => {
        ok(await stand.staff.post(stand.data("payment_refunds"), { values: { payment_id: (await paymentOf(name)).id, order_id: o[name]!.id, amount: cents(amount / 100), reason: "Cold", client_key: key() } }), 201);
        took("cards", -amount);
      };
      const byHand = async (name: string, way: "cash" | "card", amount: number) => {
        await manager.door.giveBack(o[name]!.id, way, cents(amount / 100), "Cold", key());
        took(way, -amount);
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, database, { app: releasedBundle(), addOns: ["offers"] });
        await stand.server.setClock(DEMO_START - 30_000);
        ok(await h.change("settings", (await h.rows("settings"))[0]!.id, { tax_rate: "20" }));
        await h.program({ points_state: "on", points_terms: "You can leave at any time.", points_terms_version: "1" });
        await (await stand.kitchenAgain()).carryPoints();
        page = await h.signIn(ama);
        await h.join(page);
      }, 400_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("a day on the last release: every way an order is paid, and money given back", async () => {
        await placed("cash", "12:15");
        await toShelf("cash");
        await handOver("cash", "cash");
        took("cash", TOTAL);
        await placed("card", "12:30", await h.cardWith("60.00"));
        await toShelf("card");
        await handOver("card", "gift_card");
        took("cards", TOTAL);
        // MySQL keeps whole seconds, rounded: money given back within half a second of the hand-over could read as before it.
        await later();
        await toCard("card", 1000);
        await placed("part", "12:45", await h.cardWith("10.00"));
        await toShelf("part");
        // Four go back before it is picked up: then the counter takes more.
        await toCard("part", BEFORE);
        took("cards", 1000);
        await later();
        await handOver("part", "mixed", "cash");
        took("cash", TOTAL - 1000 + BEFORE);
        await placed("cancelled", "14:00", await h.cardWith("60.00"));
        await page.cancelMine(o["cancelled"]!.id);
        await placed("left", "13:15", await h.cardWith("60.00"));
        await toShelf("left");
        took("cards", TOTAL);
        await placed("online", "13:30");
        ok(await stand.staff.post(stand.data("payments"), { values: { order_id: o["online"]!.id, method: "online", amount: cents(TOTAL / 100), provider: "Stripe" } }), 201);
        await toShelf("online");
        await handOver("online", "online");
        took("online", TOTAL);
        await later();
        // More than was paid goes back, which nothing stopped yet.
        await placed("over", "13:45");
        ok(await stand.staff.post(stand.data("payments"), { values: { order_id: o["over"]!.id, method: "online", amount: cents(TOTAL / 100), provider: "Stripe" } }), 201);
        await toShelf("over");
        await handOver("over", "online");
        took("online", TOTAL);
        await later();
        ok(await stand.staff.post(stand.data("payment_refunds"), { values: { payment_id: (await paymentOf("over")).id, order_id: o["over"]!.id, method: "cash", amount: cents(TOO_MUCH / 100), reason: "Cold", client_key: key() } }), 201);
        took("cash", -TOO_MUCH);
        expect((await stand.rows("orders")).filter((one) => Object.values(o).some((mine) => mine.id === one.id)).map((one) => cents(one["total"]))).toEqual(Array(7).fill("32.40"));
      }, 300_000);

      it("the day after, one is not collected and part of it goes back; then the update in place", async () => {
        await moved(1);
        await until(async () => (await h.orderRow(o["left"]!.id))["status"] === "not_collected" || undefined, "the order nobody collected", 90_000);
        await toCard("left", 923);
        await toCard("part", 200);
        ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "ordering", enabled: true }));
        const app = appBundle();
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
        const plan = ok(await stand.staff.post<{ plan: { installable: boolean; problems: unknown[]; checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const said: Record<string, true> = {};
        for (let turn = 0; ; turn += 1) {
          const reply = await stand.staff.post<{ error?: { details?: { reason?: string } } }>("/api/v1/apps/ordering/update", { planChecksum: plan.checksum, publicAccess: true, ...said });
          if (reply.status === 200) break;
          const answer = { ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables", PUBLIC_WIDER: "publicWider" }[String(reply.body.error?.details?.reason)];
          expect(answer !== undefined && turn < 4, JSON.stringify(reply.body).slice(0, 1500)).toBe(true);
          said[answer!] = true;
        }
        await learn();
        // Payments stay switched on over the update, as the kitchen left them.
        const apps = ok(await stand.staff.get<{ data: { apps: { appKey: string; enabled: boolean }[] } }>("/api/v1/payments/apps")).data.apps.filter((one) => one.appKey === "ordering");
        expect(apps.map((one) => one.enabled)).toEqual([true]);
        // A gift card's payment says its day, those from before too.
        const placedAt = new Map((await stand.rows("orders")).map((one) => [String(one.id), Date.parse(String(one["placed_at"]))]));
        const payments = await stand.rows("payments");
        expect(payments.length).toBeGreaterThan(3);
        for (const one of payments) expect([one.id, Date.parse(String(one["paid_at"]))]).toEqual([one.id, placedAt.get(String(one["order_id"]))]);
      }, 300_000);

      it("every order and refund from before says what it would say had it been made on this build", async () => {
        const orders = await stand.rows("orders");
        const refunds = await stand.rows("payment_refunds");
        for (const order of orders) {
          const total = n(order["total"]);
          const done = order["status"] === "picked_up";
          const mine = refunds.filter((one) => String(one["order_id"]) === String(order.id));
          const after = mine.filter((one) => done && Date.parse(String(one["made_at"])) >= Date.parse(String(order["picked_up_at"]))).reduce((sum, one) => sum + n(one["counted"]), 0);
          const taken = done ? Math.max(0, total - n(order["paid"]) - after) : 0;
          expect([order["number"], ...["refunded_after", "elsewhere", "rest_taken", "rest_back", "rest_left", "collected", "books_net", "books_paid"].map((column) => n(order[column])), Number(order["back_ok"])]).toEqual([order["number"], after, 0, taken, 0, taken, done ? total - after : 0, total - n(order["tax"]), n(order["paid"]), after > 0 ? 0 : 1]);
        }
        const by = async (name: string) => await h.orderRow(o[name]!.id);
        expect([n((await by("cash"))["rest_taken"]), n((await by("card"))["rest_taken"]), n((await by("part"))["rest_taken"]), n((await by("online"))["rest_taken"])]).toEqual([TOTAL, 0, TOTAL - 1000 + BEFORE, 0]);
        // One made before the pickup doesn't know the pickup's moment: it was not there yet.
        const early = (one: Row) => {
          const picked = orders.find((order) => String(order.id) === String(one["order_id"]))!["picked_up_at"];
          return picked === null || Date.parse(String(one["made_at"])) < Date.parse(String(picked));
        };
        for (const one of refunds) expect([one.id, n(one["at_counter"]), one["refund_done_at"] ?? null, one["picked_at"] === null]).toEqual([one.id, 0, null, early(one)]);
      }, 120_000);

      it("a manager gives back what the counter took, never more than that; a cook and a key with a cook's role do not", async () => {
        manager = await h.staffed(/manager/i, "maya");
        cook = await h.staffed(/kitchen/i, "cole");
        await (await h.doorOf(manager.caller)).carryPoints();
        // A day later the guest signs in anew: a sign-in on the order page does not outlast the day.
        page = await h.signIn(ama);
        const before = (await h.balance(page))!;
        await placed("new", "12:15:tomorrow");
        const early = await refusal(manager.door.giveBack(o["new"]!.id, "cash", "1.00", "Cold", key()));
        expect([early.status, early.code]).toEqual([409, "BALANCE_EXCEEDED"]);
        await h.walk(cook.door, o["new"]!.id);
        await cook.door.handOff(o["new"]!.id, "cash");
        took("cash", TOTAL);
        expect(await h.balance(page)).toBe(before + 27);
        await later();
        const press = key();
        await manager.door.giveBack(o["new"]!.id, "cash", "5.00", "A dish was missing", press);
        await manager.door.giveBack(o["new"]!.id, "cash", "5.00", "A dish was missing", press).catch(() => undefined);
        took("cash", -500);
        const row = await h.orderRow(o["new"]!.id);
        expect(["rest_taken", "rest_back", "rest_left", "collected", "paid", "books_paid"].map((column) => n(row[column]))).toEqual([TOTAL, 500, TOTAL - 500, TOTAL - 500, 0, -500]);
        // Its part of the points goes with it: 27.00 less 5.00 of 32.40 is 22.83.
        expect(await h.balance(page)).toBe(before + 22);
        const over = await refusal(manager.door.giveBack(o["new"]!.id, "cash", cents((TOTAL - 499) / 100), "More", key()));
        expect([over.status, over.code]).toEqual([409, "BALANCE_EXCEEDED"]);
        // Nor is the hand-over taken back under it.
        expect((await refusal(manager.door.move(o["new"]!.id, "picked_up", "ready"))).status).toBe(409);
        const shown = await manager.door.order(o["new"]!.id);
        expect(shown.refunds!.map((one) => [one["method"], n(one["amount"]), one["payment_id"] ?? null, one["reason"]])).toEqual([["cash", 500, null, "A dish was missing"]]);
        expect([(await manager.door.payments()).counter, (await cook.door.payments()).counter]).toEqual([true, false]);

        // A cook, and a key that holds the cook's role: no refund, no payment, and no word of the points program.
        const roles = ok(await stand.staff.get<{ roles: { id: string; name: string }[] }>("/api/v1/roles")).roles;
        const made = await stand.staff.post<{ key?: string; token?: string; apiKey?: { key?: string } }>("/api/v1/api-keys", { name: "Till", roleId: roles.find((one) => /kitchen/i.test(one.name) && !/offers/i.test(one.name))!.id });
        expect([200, 201], JSON.stringify(made.body).slice(0, 400)).toContain(made.status);
        const secret = made.body.key ?? made.body.token ?? made.body.apiKey?.key ?? "";
        expect(secret).not.toBe("");
        const asKey = async (method: string, path: string, body: unknown) => (await fetch(`${stand.server.base}${path}`, { method, headers: { authorization: `Bearer ${secret}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })).status;
        const refund = shown.refunds![0]!;
        const payment = await paymentOf("card");
        const rule = (await stand.rows("points_rules"))[0]!;
        const tries: [string, string, unknown][] = [
          ["POST", stand.data("payment_refunds"), { values: { order_id: o["new"]!.id, method: "cash", amount: "1.00", client_key: key() } }],
          ["PATCH", `${stand.data("payment_refunds")}/${String(refund.id)}`, { values: { amount: "1.00" } }],
          ["DELETE", `${stand.data("payment_refunds")}/${String(refund.id)}`, undefined],
          ["PATCH", `${stand.data("payments")}/${String(payment.id)}`, { values: { amount: "1.00" } }],
          ["DELETE", `${stand.data("payments")}/${String(payment.id)}`, undefined],
          ["PATCH", `${stand.data("points_rules")}/${String(rule.id)}`, { values: { points_each: "100" } }],
          ["POST", stand.data("points_rules"), { values: { name: "mine", points_on: 1 } }],
          ["PATCH", `${stand.data("orders")}/${String(o["new"]!.id)}`, { values: { points_each: "100" } }],
        ];
        for (const [method, path, body] of tries) {
          expect([method, path, (await cook.caller.send(method, path, body)).status]).toEqual([method, path, 403]);
          expect([method, path, await asKey(method, path, body)]).toEqual([method, path, 403]);
        }
        // A manager neither: a payment and a refund stay as they were made, and only the reason is put right.
        for (const [method, path, body] of tries.slice(1, 5)) expect([method, path, (await manager.caller.send(method, path, body)).status]).toEqual([method, path, 403]);
        expect((await manager.caller.patch(`${stand.data("payment_refunds")}/${String(refund.id)}`, { values: { reason: "A dish was cold" } })).status).toBe(200);
      }, 300_000);

      it("a payment more was given back of than was paid, from before: nothing more goes back, and its refund's reason is still put right", async () => {
        const payment = await paymentOf("over");
        expect([n(payment["kept"]), n(payment["may_return"])]).toEqual([TOTAL - TOO_MUCH, TOTAL - TOO_MUCH]);
        const more = await manager.caller.post<{ data: Row }>(stand.data("payment_refunds"), { values: { payment_id: payment.id, order_id: o["over"]!.id, method: "cash", amount: "0.01", reason: "Cold", client_key: key() } });
        expect([more.status, more.code]).toEqual([409, "BALANCE_EXCEEDED"]);
        const refund = (await stand.rows("payment_refunds")).find((one) => String(one["order_id"]) === String(o["over"]!.id))!;
        expect((await manager.caller.patch(`${stand.data("payment_refunds")}/${String(refund.id)}`, { values: { reason: "Typed wrong" } })).status).toBe(200);
      }, 120_000);

      it("a card order all given back, a mixed one both ways, and one from before the update", async () => {
        await placed("carded", "12:30:tomorrow");
        await h.walk(cook.door, o["carded"]!.id);
        await cook.door.handOff(o["carded"]!.id, "card");
        took("card", TOTAL);
        await later();
        await byHand("carded", "card", TOTAL);
        await placed("both", "12:45:tomorrow", await h.cardWith("10.00"));
        await h.walk(cook.door, o["both"]!.id);
        await cook.door.handOff(o["both"]!.id, "mixed", "cash");
        took("cards", 1000);
        took("cash", TOTAL - 1000);
        await later();
        await toCard("both", 1000);
        await byHand("both", "cash", TOTAL - 1000);
        const both = await h.orderRow(o["both"]!.id);
        expect(["collected", "rest_left", "rest_taken", "refunded_after"].map((column) => n(both[column]))).toEqual([0, 0, TOTAL - 1000, 1000]);
        // A gift card given at the counter counts when it was given, not when its order was placed.
        await placed("counter", "13:00:tomorrow");
        await later();
        await cook.door.cardUse(o["counter"]!.id, await h.cardWith("60.00"), key());
        took("cards", TOTAL);
        const used = await paymentOf("counter");
        expect(Math.abs(Date.parse(String(used["paid_at"])) - Date.parse(String(used["made_at"])))).toBeLessThanOrEqual(2_000);
        expect(Date.parse(String(used["paid_at"]))).toBeGreaterThan(Date.parse(String((await h.orderRow(o["counter"]!.id))["placed_at"])) + 1_500);
        await h.walk(cook.door, o["counter"]!.id);
        await cook.door.handOff(o["counter"]!.id, "gift_card");
        // Paid online, and all of it given back at the payment service before the pickup: nothing is asked for again, and nothing was sold…
        const online = async (name: string) => {
          const paid = ok(await stand.staff.post<{ data: Row }>(stand.data("payments"), { values: { order_id: o[name]!.id, method: "online", amount: cents(TOTAL / 100), provider: "Stripe" } }), 201).data;
          await h.walk(cook.door, o[name]!.id);
          return paid;
        };
        const figures = async (name: string) => {
          const row = await h.orderRow(o[name]!.id);
          return ["paid", "rest_taken", "rest_left", "collected"].map((column) => n(row[column]));
        };
        // (What only Adminium writes of a payment service is written past it here, as none runs, with the sums it works out from it.)
        const asService = (table: string, id: unknown, set: string) => writePast(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, database, `UPDATE ordering_${table} SET ${set} WHERE id = ${String(Number(id))}`);
        await placed("service", "13:15:tomorrow");
        const service = await online("service");
        const all = cents(TOTAL / 100);
        await asService("payments", service.id, `refunded_elsewhere = ${all}, kept = 0, may_return = 0`);
        await asService("orders", o["service"]!.id, `elsewhere = ${all}, paid = 0, online_paid = 0, due = ${all}, books_paid = 0`);
        expect((await refusal(cook.door.handOff(o["service"]!.id, "cash"))).status).toBeGreaterThanOrEqual(400);
        await cook.door.handOff(o["service"]!.id, "online");
        expect(await figures("service")).toEqual([0, 0, 0, 0]);
        // …and one whose refund the service turns down only after the pickup: the kitchen has its money after all, once.
        await placed("turned", "13:30:tomorrow");
        const turned = await online("turned");
        const asked = ok(await stand.staff.post<{ data: Row }>(stand.data("payment_refunds"), { values: { payment_id: turned.id, order_id: o["turned"]!.id, method: "online", amount: cents(TOTAL / 100), reason: "Cold", client_key: key() } }), 201).data;
        await cook.door.handOff(o["turned"]!.id, "online");
        // (Nothing stands behind this payment, so Adminium says by itself that it could not send it back: before the pickup or after.)
        await until(async () => (await stand.rows("payment_refunds")).find((one) => one.id === asked.id && one["refund_state"] === "not-sent"), "the refund's stamp", 60_000);
        expect(await figures("turned")).toEqual([TOTAL, 0, 0, TOTAL]);
        // One dollar of it goes back in cash, later.
        await later();
        ok(await stand.staff.post(stand.data("payment_refunds"), { values: { payment_id: turned.id, order_id: o["turned"]!.id, method: "cash", amount: "1.00", reason: "Cold", client_key: key() } }), 201);
        took("online", TOTAL);
        took("cash", -100);
        expect(await figures("turned")).toEqual([TOTAL - 100, 0, 0, TOTAL - 100]);
        await moved(2);
        manager = { ...manager, door: await h.doorOf(manager.caller) };
        await byHand("new", "card", 300);
        await byHand("cash", "cash", 400);
      }, 300_000);

      it("those days add up, by the way the money came, to the cent", async () => {
        const mine = (await stand.rows("orders")).filter((one) => Object.values(o).some((made) => made.id === one.id));
        const belongs = (row: Row) => mine.find((one) => String(one.id) === String(row["order_id"]));
        const added: Record<string, number> = {};
        const add = (way: string, amount: number) => (added[way] = (added[way] ?? 0) + amount);
        for (const one of await stand.rows("payments")) {
          const order = belongs(one);
          // (A gift card's money goes back to the card by itself when its order is cancelled.)
          if (order === undefined || (order["status"] === "cancelled" && one["method"] === "gift_card")) continue;
          expect([one.id, typeof one["paid_at"]]).toEqual([one.id, "string"]);
          add(one["method"] === "online" ? "online" : "cards", n(one["amount"]) - n(one["refunded_elsewhere"]));
        }
        const refunds = (await stand.rows("payment_refunds")).filter((one) => belongs(one) !== undefined);
        for (const one of refunds) add(String(one["method"] ?? "cards"), -n(one["counted"]));
        for (const one of mine) if (n(one["rest_taken"]) !== 0) add(String(one["rest_paid_by"] ?? one["paid_method"]), n(one["rest_taken"]));
        const some = (sums: Record<string, number>) => Object.fromEntries(Object.entries(sums).filter(([, sum]) => sum !== 0));
        expect(some(added)).toEqual(some(money));
        // …and the app's own figure, "Collected": every total picked up less what went back after.
        const sold = mine.filter((one) => one["status"] === "picked_up");
        const back = refunds.filter((one) => sold.includes(belongs(one)!)).reduce((sum, one) => sum + n(one["counted"]), 0);
        // (What of "part" went back before it was picked up the counter took again; "service" was all given back before it.)
        expect(sold.reduce((sum, one) => sum + n(one["collected"]), 0)).toBe((sold.length - 1) * TOTAL - back + BEFORE);
        for (const one of mine.filter((row) => n(row["given_before"]) === 0)) expect([one["number"], n(one["books_net"]) + n(one["tax"])]).toEqual([one["number"], n(one["total"])]);
        expect(mine.filter((row) => n(row["given_before"]) !== 0).map((row) => [row.id, n(row["charged"]), n(row["books_net"])])).toEqual([[o["service"]!.id, 0, 0]]);
      }, 120_000);

      it("the books hold every order and refund of those days, to the cent", async () => {
        await moved(4);
        const day = (back: number) => new Date(DEMO_START + (4 - back) * DAY).toISOString().slice(0, 10);
        const installs = ok(await stand.staff.get<{ apps: { id?: string; installId?: string; key: string }[] }>("/api/v1/apps"));
        const install = installs.apps.find((one) => one.key === "ordering")!;
        const { accountId } = ok(await stand.staff.post<{ accountId: string }>("/api/v1/books/demo", { install: install.installId ?? install.id, company: "acme", name: "Acme Ltd" }));
        const { id } = ok(await stand.staff.post<{ id: string }>("/api/v1/books/company", { accountId, company: "acme", name: "Acme Ltd", startDay: day(4) }));
        const books = `/api/v1/books/company/${id}`;
        const lists = ok(await stand.staff.get<{ accounts: { id: string; use: string }[]; taxCodes: { id: string; rateBp: number | null }[] }>(`${books}/lists`));
        const state = ok(await stand.staff.get<{ company: Record<string, unknown> }>("/api/v1/books"));
        console.info(`[books, ${engine}] ${JSON.stringify({ lists, company: state.company }).slice(0, 5000)}`);
        type Line = { line: string; group: string; taxed: boolean; rateBp: number | null };
        const match = async () => {
          const lines = ok(await stand.staff.get<{ lines: Line[] }>(`${books}/lines`)).lines;
          const codeOf = (rate: number | null) => lists.taxCodes.find((one) => one.rateBp === rate)?.id ?? null;
          ok(await stand.staff.put(`${books}/lines`, { lines: lines.filter((one) => !one.taxed || codeOf(one.rateBp) !== null).map((one) => ({ line: one.line, account: one.group === "money" || one.group === "debts" ? "acc-cash" : "acc-sales", taxCode: one.taxed ? codeOf(one.rateBp) : null })) }));
        };
        await match();
        const company = state.company as { questions: { question: string; about: string | null; needed: string | null }[]; rules: { rule: string }[] };
        for (const one of company.questions) if (one.needed !== null) ok(await stand.staff.put(`${books}/answers/${encodeURIComponent(one.question)}`, { answer: one.needed, about: one.about }));
        for (const one of company.rules) if (one.rule.startsWith("days:")) ok(await stand.staff.put(`${books}/switches/${encodeURIComponent(one.rule)}`, { gear: "self", sinceDay: day(4) }));
        type Entry = { id: string; kind: string; day: string; state: string; total: number; code: string | null; part: string | null; ref: string | null };
        const entries = await until(async () => {
          const found = ok(await stand.staff.get<{ entries: Entry[] }>(`${books}/entries?list=sent&limit=100`)).entries;
          if (found.length >= 3) return found;
          // A day says which line it still wants an account for (a gift card, once one was used): matched as it comes.
          await match();
          return undefined;
        }, "three days in the books", 240_000).catch(async () => {
          for (const list of ["needs-you", "waiting", "sent"]) console.info(list, JSON.stringify((await stand.staff.get(`${books}/entries?list=${list}`)).body).slice(0, 3000));
          throw new Error("the days did not go");
        });
        expect(entries.length).toBe(3);
        // What was kept of an order nobody collected goes with the day it was seen on, once that day is over.
        await moved(5);
        const all = await until(async () => {
          const found = ok(await stand.staff.get<{ entries: Entry[] }>(`${books}/entries?list=sent&limit=100`)).entries;
          return found.length > entries.length ? found : undefined;
        }, "the day after in the books", 240_000);
        const booked: Record<string, number> = {};
        const sales = { net: 0, tax: 0, open: 0 };
        for (const one of all) {
          const full = ok(await stand.staff.get<{ sides: { lines: { line: string; net: number; tax: number }[]; money: { line: string; amount: number }[] } }>(`/api/v1/books/entries/${one.id}`));
          console.info(`[books ${one.day}, ${engine}] ${JSON.stringify(full.sides).slice(0, 1500)}`);
          for (const line of full.sides.lines) {
            if (line.line.startsWith("open")) sales.open += line.net;
            else [sales.net, sales.tax] = [sales.net + line.net, sales.tax + line.tax];
          }
          for (const line of full.sides.money) booked[line.line.replace(/^online.*/, "online")] = (booked[line.line.replace(/^online.*/, "online")] ?? 0) + line.amount;
        }
        type Proof = { equal: boolean; say: string; apps: { orders: number; equal: boolean; whole: Record<string, { count: number }>; differ: unknown[]; open: unknown[] }[]; undated: { count: number } };
        const proof = ok(await stand.staff.get<Proof>(`${books}/proof?from=${day(4)}&to=${day(0)}`));
        console.info(`[books proof, ${engine}] ${JSON.stringify(proof).slice(0, 4000)} ${JSON.stringify(booked)} ${JSON.stringify(money)}`);
        expect([proof.equal, proof.undated.count, proof.apps.map((one) => [one.equal, one.whole["differ"]!.count, one.whole["waiting"]!.count])]).toEqual([true, 0, [[true, 0, 0]]]);
        expect(Object.fromEntries(Object.entries(booked).filter(([, sum]) => sum !== 0))).toEqual(Object.fromEntries(Object.entries(money).filter(([, sum]) => sum !== 0)));
        // …and the app's own figure, "Collected": every total picked up less what went back after.
        const mine = (await stand.rows("orders")).filter((one) => Object.values(o).some((made) => made.id === one.id));
        const sold = mine.filter((one) => one["status"] === "picked_up");
        const back = (await stand.rows("payment_refunds")).filter((one) => sold.some((order) => String(order.id) === String(one["order_id"]))).reduce((sum, one) => sum + n(one["counted"]), 0);
        // (What of "part" went back before it was picked up the counter took again; "service" was all given back before it.)
        // …which is what the books call sales, with what was kept of the one nobody collected. Left open, and said so, is
        // only what was given back beyond a payment: no sale to take it from.
        const kept = n((await h.orderRow(o["left"]!.id))["paid"]);
        expect([sales.net + sales.tax + sales.open, sales.open]).toEqual([sold.reduce((sum, one) => sum + n(one["collected"]), 0) + kept, TOTAL - TOO_MUCH]);
        expect(sold.reduce((sum, one) => sum + n(one["collected"]), 0)).toBe((sold.length - 1) * TOTAL - back + BEFORE);
      }, 600_000);
    });
  });
});
