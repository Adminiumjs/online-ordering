/**
 * MONEY GIVEN BACK OF AN ORDER THAT IS BROUGHT, on a built Adminium with
 * Deliveries beside the kitchen.
 *
 *   before the door   a dish ran out while it was cooked: what went back
 *                     lowers what the order costs, and the driver takes no
 *                     cent of it — paid online or in part by a gift card;
 *   told again        a gift card that pays once the food is ready: the
 *                     driver's stop says the new sum, on the shelf and on
 *                     the road;
 *   paid first        nothing is taken at the door: the server holds an
 *                     order until it is paid in full, whoever sends it;
 *   left open         a delivery nobody closed is on the board days later;
 *   the books         hold the food and the way of those days to the cent,
 *                     the way under its own rate where it is not taxed.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { addDays, instantOf } from "../lib/venueTime.ts";
import { bare, connectBooks, type Days } from "../testing/contract-books.ts";
import type { Caller } from "../testing/contract-harness.ts";
import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, writePast, type Engine } from "../testing/contract-harness.ts";
import { cents, key, refusal, TODAY } from "../testing/contract-people.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";
import { vans } from "../testing/contract-vans.ts";

const why = missing() ?? missingAddOn("deliveries") ?? missingAddOn("offers");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_DELIVERY_MONEY_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 490);
/** Two Margheritas and the way, with 20 % on both, in cents. */
const [FOOD, WAY] = [3240, 420];
const TOTAL = FOOD + WAY;
const taxIn = (sum: number) => Math.round(sum / 6);
const n = (value: unknown) => Math.round(Number(value ?? 0) * 100);
const dayAt = (nth: number) => addDays(TODAY, nth);
const MINUTE = 60_000;

describe.skipIf(why !== null)(`money of an order that is brought${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const database = `oo_doormoney_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`;
      const v = vans(() => stand, engine);
      let page: AdminiumDiner;
      let who = "";
      let cook: Awaited<ReturnType<typeof v.staffed>>;
      let manager: Awaited<ReturnType<typeof v.staffed>>;
      let planner: Caller;
      let driver: { caller: Caller; id: string };
      let today = 0;
      const days: Days = {};
      const book = (what: string, sum: number) => {
        const day = (days[dayAt(today)] ??= {});
        day[what] = (day[what] ?? 0) + sum;
      };
      const sold = (sum: number, tax: number) => (book("sold", sum), book("tax", tax));
      /** MySQL keeps whole seconds; in a kitchen a refund and a hand-over are minutes apart. */
      const later = () => new Promise((next) => setTimeout(next, 2_100));
      const moved = async (nth: number, time = "11:40") => {
        today = nth;
        await stand.server.setClock(instantOf(dayAt(nth), time, DEMO_ZONE));
        manager = { ...manager, door: await v.doorOf(manager.caller) };
        cook = { ...cook, door: await v.doorOf(cook.caller) };
      };
      const someone = async (name: string) => (page = await v.signIn((who = `${name}.door.${engine}@juniper-diners.dev`)));
      const placed = (time: string, more: Parameters<typeof v.placeDelivery>[3] = {}) => {
        const ready = instantOf(dayAt(today), time, DEMO_ZONE);
        return v.placeDelivery(page, who, "12:15", { ...more, values: { pickup_at: v.iso(ready), deliver_at: v.iso(ready + 20 * MINUTE), ...more.values } });
      };
      /** Paid online: the workspace's owner stands in for the payment service. */
      const online = async (order: Row, amount = TOTAL) => {
        ok(await stand.staff.post(stand.data("payments"), { values: { order_id: order.id, method: "online", amount: cents(amount / 100), provider: "Stripe" } }), 201);
        book("online", amount);
      };
      /** Given back of an order's payment: by hand in cash, or (no way said) to its gift card. */
      const back = async (order: Row, amount: number, method: "cash" | null = "cash") => {
        const payment = (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(order.id))!;
        ok(await stand.staff.post(stand.data("payment_refunds"), { values: { payment_id: payment.id, order_id: order.id, ...(method === null ? {} : { method }), amount: cents(amount / 100), reason: "The salad ran out", client_key: key() } }), 201);
        book(method === null ? "cards" : method, -amount);
        await later();
      };
      const cooking = async (order: Row) => {
        await cook.door.move(order.id, "placed", "confirmed");
        await cook.door.move(order.id, "confirmed", "preparing");
      };
      const read = async (order: Row, ...columns: string[]) => {
        const row = await v.orderRow(order.id);
        return columns.map((column) => n(row[column]));
      };
      const takes = async (order: Row) => n((await v.stopsOf(order)).at(-1)!["amount_open"]);
      /** The food and the way of what an order costs in the end, each with its tax. */
      const costs = async (order: Row, food: number, way = WAY) =>
        expect(await read(order, "charged", "food_net", "food_tax", "fee_net", "fee_tax", "charged_tax")).toEqual([food + way, food - taxIn(food), taxIn(food), way - taxIn(way), taxIn(way), taxIn(food) + taxIn(way)]);

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, database, { addOns: ["deliveries", "offers"] });
        await stand.server.setClock(DEMO_START - 30_000);
        ok(await v.change("settings", (await v.rows("settings"))[0]!.id, { tax_rate: "20" }));
        cook = await v.staffed(/kitchen/i, "cole");
        manager = await v.staffed(/manager/i, "maya");
        planner = (await v.hire(/^delivery planner$/i, "paula")).caller;
        driver = await v.hire(/^driver$/i, "dario");
        await manager.door.saveDelivery({ delivery_on: true });
      }, 400_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("paid online, a part given back while it cooks: the driver takes nothing, and it is delivered as paid, for less", async () => {
        await someone("online");
        const order = await placed("12:15");
        await online(order);
        await cooking(order);
        await back(order, 500);
        await cook.door.move(order.id, "preparing", "ready", true);
        expect(await read(order, "to_pay", "door_amount", "given_before")).toEqual([0, 0, 500]);
        await costs(order, FOOD - 500);
        expect(await takes(order)).toBe(0);
        await v.heard(order, "that its stop waits", v.stage(1));
        const [stop] = await v.stopsOf(order);
        const run = await v.letOut(planner, driver, [stop!]);
        await v.setOff(driver.caller, stop!);
        await v.handOver(driver.caller, stop!);
        const done = await v.heard(order, "delivered by itself", (row) => row["status"] === "delivered");
        expect([done["paid_method"], n(done["rest_taken"]), n(done["collected"])]).toEqual(["online", 0, TOTAL - 500]);
        // What the guest reads on their own page.
        const mine = (await page.myOrders()).find((one) => one.order.id === order.id)!.order;
        expect(n(mine["to_pay"])).toBe(0);
        sold(TOTAL - 500, taxIn(FOOD - 500) + taxIn(WAY));
        await v.home(planner, driver, run);
      }, 300_000);

      it("more than the food goes back: the rest comes off the way; ready already, the driver is not told to take it", async () => {
        const order = await placed("12:30");
        await online(order);
        await cooking(order);
        await cook.door.move(order.id, "preparing", "ready", true);
        await back(order, FOOD + 120);
        expect([await takes(order), await read(order, "to_pay")]).toEqual([0, [0]]);
        await costs(order, 0, WAY - 120);
        await cook.door.delivered(order.id, "ready", "online");
        expect(await read(order, "rest_taken", "collected")).toEqual([0, WAY - 120]);
        sold(WAY - 120, taxIn(WAY - 120));
        // Given back once it is there: off what was sold, on its day, as at the counter.
        await later();
        await back(order, 100);
        expect(await read(order, "charged", "collected")).toEqual([WAY - 120, WAY - 220]);
        sold(-100, -taxIn(100));
      }, 200_000);

      it("a gift card paid a part, some of it given back: the driver takes what was still to pay, not a cent more", async () => {
        await someone("card");
        const order = await placed("12:45", { card: await v.cardWith("10.00") });
        book("cards", 1000);
        await cooking(order);
        await back(order, 400, null);
        await cook.door.move(order.id, "preparing", "ready", true);
        expect([await takes(order), await read(order, "to_pay", "charged")]).toEqual([TOTAL - 1000, [TOTAL - 1000, TOTAL - 400]]);
        await cook.door.delivered(order.id, "ready", "mixed", "cash");
        expect(await read(order, "rest_taken", "collected")).toEqual([TOTAL - 1000, TOTAL - 400]);
        book("cash", TOTAL - 1000);
        sold(TOTAL - 400, taxIn(FOOD - 400) + taxIn(WAY));
      }, 200_000);

      it("a gift card used once the food is ready, and again on the road: the driver's stop says what is left", async () => {
        // One o'clock is paused in the sample.
        const order = await placed("13:45");
        await cooking(order);
        await cook.door.move(order.id, "preparing", "ready", true);
        expect(await takes(order)).toBe(TOTAL);
        const tell = async (turn: number) => {
          const row = await v.orderRow(order.id);
          expect(n(row["door_told"])).not.toBe(n(row["door_amount"]));
          await cook.door.tellDriver(order.id, turn);
          await until(async () => (await takes(order)) === n(row["door_amount"]) || undefined, "the new amount on the stop");
        };
        await cook.door.cardUse(order.id, await v.cardWith("10.00"), key());
        book("cards", 1000);
        await tell(1);
        expect(await takes(order)).toBe(TOTAL - 1000);
        await cook.door.move(order.id, "ready", "on_way");
        await cook.door.cardUse(order.id, await v.cardWith("60.00"), key());
        book("cards", TOTAL - 1000);
        await tell(2);
        expect(await takes(order)).toBe(0);
        await cook.door.delivered(order.id, "on_way", "gift_card");
        sold(TOTAL, taxIn(FOOD) + taxIn(WAY));
      }, 200_000);

      it("a delivery nobody closed is on the board days later, on its way or ready, and has an end for its address", async () => {
        const [gone, shelf] = [await placed("13:15"), await placed("13:30")];
        for (const order of [gone, shelf]) {
          await cooking(order);
          await cook.door.move(order.id, "preparing", "ready", true);
          expect((await v.orderRow(order.id))["over_on"]).not.toBeNull();
        }
        await cook.door.move(gone.id, "ready", "on_way");
        await moved(4);
        const board = (await cook.door.orders(dayAt(3), dayAt(10))).map((one) => one.order.id);
        expect([gone.id, shelf.id].map((id) => board.includes(id))).toEqual([true, true]);
        await cook.door.delivered(gone.id, "on_way", "cash");
        await cook.door.delivered(shelf.id, "ready", "cash");
        for (const _ of [gone, shelf]) {
          book("cash", TOTAL);
          sold(TOTAL, taxIn(FOOD) + taxIn(WAY));
        }
        expect((await cook.door.orders(dayAt(5), dayAt(10))).filter((one) => one.order.id === gone.id)).toEqual([]);
      }, 200_000);

      it("nothing is taken at the door: an order is the kitchen's only once it is paid in full, whatever a page sends", async () => {
        await someone("first");
        // No payment service runs in the contract, so the page's own door for such orders stays shut: two orders are placed
        // to be paid at the door, and made what that door makes of them, past Adminium.
        const [unpaid, carded] = [await placed("12:15"), await placed("12:30", { card: await v.cardWith("60.00") })];
        book("cards", TOTAL);
        const past = (order: Row, set: string) => writePast(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, database, `UPDATE ordering_orders SET status = 'paying', door_way = 0${set} WHERE id = ${String(Number(order.id))}`);
        await past(unpaid, ", may_cook = 0");
        await past(carded, "");
        await manager.door.saveDelivery({ door_cash: false, door_card: false });
        // Past the page, straight to the door for orders that are paid there: priced or placed, refused, and nothing is made.
        const before = (await stand.rows("orders")).length;
        const refused = await refusal(placed("12:45"));
        expect([refused.status >= 400 && refused.status < 500, (await stand.rows("orders")).length], `${String(refused.status)} ${refused.code}`).toEqual([true, before]);
        // "Pay at the door instead" is no way out, for the guest or for anybody.
        expect((await refusal(page.payAtPickup("account", unpaid.id))).status).toBeLessThan(500);
        expect((await stand.staff.patch(`${stand.data("orders")}/${String(unpaid.id)}`, { values: { status: "placed" } })).status).toBe(409);
        await online(unpaid, TOTAL - 1000);
        expect((await stand.staff.patch(`${stand.data("orders")}/${String(unpaid.id)}`, { values: { status: "placed" } })).status).toBe(409);
        expect((await v.orderRow(unpaid.id))["status"]).toBe("paying");
        await online(unpaid, 1000);
        ok(await stand.staff.patch(`${stand.data("orders")}/${String(unpaid.id)}`, { values: { status: "placed" } }));
        // A gift card that covers all of it is payment enough.
        expect((await page.payAtPickup("account", carded.id))["status"]).toBe("placed");
        for (const [order, way] of [[unpaid, "online"], [carded, "gift_card"]] as const) {
          await cooking(order);
          await cook.door.move(order.id, "preparing", "ready", true);
          await cook.door.delivered(order.id, "ready", way);
          sold(TOTAL, taxIn(FOOD) + taxIn(WAY));
        }
        await manager.door.saveDelivery({ door_cash: true });
      }, 200_000);

      it("a way that is not taxed, with a part given back, on a day of its own", async () => {
        await moved(5);
        await manager.door.saveDelivery({ tax_on_fee: false });
        await someone("untaxed");
        const order = await placed("12:15");
        expect(await read(order, "total", "tax", "fee_tax", "fee_rate")).toEqual([FOOD + 350, taxIn(FOOD), 0, 0]);
        await online(order, FOOD + 350);
        await cooking(order);
        await back(order, 500);
        await cook.door.move(order.id, "preparing", "ready", true);
        await cook.door.delivered(order.id, "ready", "online");
        expect(await read(order, "charged", "fee_net", "charged_tax")).toEqual([FOOD + 350 - 500, 350, taxIn(FOOD - 500)]);
        sold(FOOD + 350 - 500, taxIn(FOOD - 500));
      }, 200_000);

      it("the books hold those days as they were: the food, the way, the tax and every way of paying", async () => {
        await moved(6);
        const books = await connectBooks(stand, dayAt(0));
        // What a day's payments and its sales leave between them stands open from one day to the next.
        for (const day of Object.values(days)) {
          const money = Object.entries(day).filter(([what]) => !["sold", "tax", "open"].includes(what)).reduce((sum, [, one]) => sum + one, 0);
          day["open"] = money - (day["sold"] ?? 0);
        }
        const wanted = bare(days);
        await until(async () => {
          await books.match();
          return JSON.stringify(await books.booked()) === JSON.stringify(wanted) || undefined;
        }, "the days in the books", 240_000).catch(async () => console.info(`[books, ${engine}] ${await books.said()}`));
        expect(await books.booked()).toEqual(wanted);
        const proof = await books.proof(dayAt(6));
        expect([proof.equal, proof.undated.count, proof.apps.map((one) => [one.whole["differ"]!.count, one.whole["waiting"]!.count])]).toEqual([true, 0, [[0, 0]]]);
        // The way that is not taxed is nobody's sale at the food's rate.
        const lines = (await books.linesOn(dayAt(5))).filter((one) => one.net !== 0 && !one.line.startsWith("open"));
        expect(lines.filter((one) => one.tax === 0).map((one) => one.net)).toEqual([350]);
        console.info(`[books, ${engine}] ${JSON.stringify(lines)}`);
      }, 400_000);
    });
  });
});
