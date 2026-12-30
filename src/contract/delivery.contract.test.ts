/**
 * ORDERS BROUGHT TO THE DOOR, the whole way, on a built Adminium with
 * Deliveries beside the kitchen.
 *
 * Each step as the person who does it: a guest on the order page, a diner who
 * signed in, the cook, the manager, the office and the driver of Deliveries.
 *
 *   the settings   a manager's, never a cook's; off, no order is brought;
 *   the money      the area's fee, frozen as it was, with its tax; a gift card
 *                  pays it too, and a cancelled order gives all of it back;
 *   the stop       made when the food is ready, once; corrected, taken back,
 *                  made again; its amount the one to take at the door;
 *   the driver     set off, handed over, nobody there: what the order, the
 *                  guest's page and the mails make of each;
 *   the clock      no delivery is ever "not collected", and an address is let
 *                  go when its days are over;
 *   the books      hold the fee with the food, to the cent.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { addDays, instantOf } from "../lib/venueTime.ts";
import type { Caller } from "../testing/contract-harness.ts";
import { ADD_ONS_REPO, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { at, cents, key, refusal, TODAY } from "../testing/contract-people.ts";
import { ADMIN, standUp, type Stand } from "../testing/contract-stand.ts";
import { ADDRESS_OF, vans } from "../testing/contract-vans.ts";

const why = missing() ?? missingAddOn("deliveries") ?? missingAddOn("offers") ?? missingAddOn("invoices");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the delivery contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_DELIVERY_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 360);
const DAY = 86_400_000;
/** Whether the Deliveries beside this kitchen can be asked for the next round. The kitchen works with one that cannot, too. */
const ASKS = why === null && (JSON.parse(readFileSync(join(ADD_ONS_REPO, "packages", "deliveries", "manifest.json"), "utf8")) as { addOn: { ledgers: { id: string }[] } }).addOn.ledgers.some((one) => one.id === "yard");
const n = (value: unknown) => Math.round(Number(value ?? 0) * 100);
/** Two Margheritas and the way to Riverside, $30.50, and 8.25 % of it. */
const [FOOD, FEE, TAX, TOTAL] = [2700, 350, 252, 3302];

describe.skipIf(why !== null)(`orders brought to the door${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const v = vans(() => stand, engine);
      const ama = `ama.vans.${engine}@juniper-diners.dev`;
      const guestMail = `gina.vans.${engine}@juniper-diners.dev`;
      let guest: AdminiumDiner;
      let page: AdminiumDiner;
      let cook: Awaited<ReturnType<typeof v.staffed>>;
      let manager: Awaited<ReturnType<typeof v.staffed>>;
      let planner: Caller;
      let driver: { caller: Caller; id: string };
      const kinds = async (order: Row) => (await stand.messagesOf(order.id)).filter((one) => one["status"] !== "skipped").map((one) => String(one["kind"])).sort();
      /** Cooked, its stop there and heard of. */
      const cooked = async (order: Row): Promise<Row> => {
        await v.walk(cook.door, order.id, true);
        await v.heard(order, "that its stop waits", v.stage(1));
        return (await v.stopsOf(order)).at(-1)!;
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_delivery_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { addOns: ["deliveries", "offers", "invoices"] });
        cook = await v.staffed(/kitchen/i, "cole");
        manager = await v.staffed(/manager/i, "maya");
        planner = (await v.hire(/^delivery planner$/i, "paula")).caller;
        driver = await v.hire(/^driver$/i, "dario");
        guest = await stand.dinerOf();
        page = await v.signIn(ama);
      }, 400_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("is off until a manager switches it on; a cook changes neither the switch nor an area", async () => {
        expect([await cook.door.deliveries(), (await guest.config()).deliveries]).toEqual([true, true]);
        expect((await guest.settings())["delivery_on"]).toBe(false);
        const refused = await refusal(v.placeDelivery(guest, guestMail, "12:15"));
        expect([refused.status, refused.code]).toEqual([403, "PUBLIC_SWITCHED_OFF"]);
        const area = await v.areaNamed("Riverside");
        for (const press of [() => cook.door.saveDelivery({ delivery_on: true }), () => cook.door.saveArea(area.id, { fee: "0" }), () => cook.door.saveArea(null, { name: "Mine", fee: "0" })]) expect((await refusal(press())).status).toBe(403);
        await manager.door.saveDelivery({ delivery_on: true });
        await manager.door.saveArea(null, { name: "Old Mill", postcodes: null, fee: "2", free_from: "27", least: null, minutes: 10, position: 3, active: true });
        await manager.door.saveArea(null, { name: "Far away", postcodes: "9259*", fee: "9", free_from: null, least: null, minutes: 60, position: 4, active: false });
        // The page offers what is in use, and reads no more of an area than it shows.
        expect((await guest.areas()).map((row) => row["name"])).toEqual(["Riverside", "Hillcrest", "Old Mill"]);
        expect((await cook.door.areas()).map((row) => row["name"])).toEqual(["Riverside", "Hillcrest", "Old Mill", "Far away"]);
      }, 120_000);

      it("a guest orders to the door: the area's fee, its tax and the time are Adminium's, whatever is sent", async () => {
        const order = await v.placeDelivery(guest, guestMail, "12:15");
        const row = await v.orderRow(order.id);
        expect(["subtotal", "delivery_fee", "tax", "total", "to_pay"].map((column) => n(row[column]))).toEqual([FOOD, FEE, TAX, TOTAL, TOTAL]);
        expect([row["way"], row["area_name"], row["address_line1"], row["postcode"], Date.parse(String(row["deliver_at"])) - Date.parse(String(row["pickup_at"]))]).toEqual(["delivery", "Riverside", "48 Cedar Street", "92501", 20 * 60_000]);
        const said = await until(async () => (await stand.messagesOf(order.id)).find((one) => one["kind"] === "delivery-confirmation" && one["status"] !== "queued"), "its confirmation", 120_000);
        expect([said["status"], said["error"] ?? null, said["skip_reason"] ?? null]).toEqual(["sent", null, null]);
        const mail = await stand.mailTo(guestMail, 0);
        for (const word of ["Riverside", "$3.50", "$33.02"]) expect(mail.text, word).toContain(word);
        expect(mail.text).not.toContain("48 Cedar Street");
        expect(await v.stopsOf(order)).toEqual([]);

        const tries: [string, Record<string, unknown>][] = [
          ["a time that is not its area's", { deliver_at: at("12:20") }],
          ["an area out of use", { area_id: (await v.areaNamed("Far away")).id }],
          ["a fee of their own", { delivery_fee: "0" }],
          ["a state of their own", { delivery_stage: 4 }],
          ["no address", { address_line1: "" }],
          ["no phone", { phone: null }],
        ];
        for (const [what, values] of tries) {
          const order = await v.body(guest, guestMail, "12:30", { values: await v.door("12:30", "Riverside", values) });
          const said = await refusal(guest.place(order, key(), { deliver: true }));
          expect([what, said.status >= 400 && said.status < 500], `${what}: ${String(said.status)} ${said.code}`).toEqual([what, true]);
        }
        // Below what the area asks for: the page holds it, and one that got past the page says so on the kitchen's card.
        const low = await v.body(guest, guestMail, "12:30", { values: await v.door("12:30", "Hillcrest") });
        low.children.order_items[0]!.values = { ...low.children.order_items[0]!.values, qty: 1 };
        const under = (await guest.place(low, key(), { deliver: true })).data;
        expect([Number((await v.orderRow(under.id))["under_least"]), Number(row["under_least"])]).toEqual([1, 0]);
        await manager.door.cancel(under.id, "placed", "other", null, null);
        // Free from what the area says.
        const free = await v.orderRow((await v.placeDelivery(guest, guestMail, "12:30", { area: "Old Mill" })).id);
        expect(["subtotal", "delivery_fee", "total"].map((column) => n(free[column]))).toEqual([FOOD, 0, 2923]);
        // Fetched, an order knows nothing of a way.
        const fetched = await v.orderRow((await v.place(guest, guestMail, "12:30")).id);
        expect([fetched["way"], n(fetched["delivery_fee"]), fetched["deliver_at"] ?? null, n(fetched["total"])]).toEqual(["pickup", 0, null, 2923]);
      }, 240_000);

      it("a fee changed later leaves an order as it was", async () => {
        const area = await v.areaNamed("Hillcrest");
        const order = await v.placeDelivery(guest, guestMail, "12:45", { area: "Hillcrest", values: { postcode: "92504" } });
        await manager.door.saveArea(area.id, { fee: "8.00", minutes: 50 });
        const row = await v.orderRow(order.id);
        expect([n(row["delivery_fee"]), Date.parse(String(row["deliver_at"])) - Date.parse(String(row["pickup_at"]))]).toEqual([590, 35 * 60_000]);
        await manager.door.saveArea(area.id, { fee: "5.90", minutes: 35 });
      }, 60_000);

      it("ready, it is a stop with where to, what, and what to take; corrected, taken back and made again", async () => {
        const order = await v.placeDelivery(guest, guestMail, "13:15");
        const stop = await cooked(order);
        expect(stop).toMatchObject({ reference: order["number"], state: "waiting", name: "Ama", line1: "48 Cedar Street", line2: "2nd floor", postcode: "92501", town: "Riverside", note: "Side door" });
        expect(n(stop["amount_open"])).toBe(TOTAL);
        const lines = (await stand.rows("deliveries_stop_items")).filter((one) => String(one["stop_id"]) === String(stop.id));
        expect(lines.map((one) => [one["name"], Number(one["quantity"])])).toEqual([["Margherita", 2]]);
        await cook.door.putAddress(order.id, { address_line1: "50 Cedar Street", door_note: null });
        await until(async () => ((await v.stopsOf(order))[0]!["line1"] === "50 Cedar Street" ? true : undefined), "the corrected address on the stop");
        await cook.door.move(order.id, "ready", "preparing", true);
        expect((await v.stopsOf(order)).map((one) => one["state"])).toEqual(["withdrawn"]);
        await v.heard(order, "that it was taken back", v.stage(0));
        await cook.door.move(order.id, "preparing", "ready", true);
        await v.heard(order, "the second stop", v.stage(1));
        expect((await v.stopsOf(order)).map((one) => one["state"])).toEqual(["withdrawn", "waiting"]);
        // The kitchen gives it to somebody without a round: on its way, and never over the counter.
        expect((await refusal(cook.door.handOff(order.id, "cash"))).status).toBeGreaterThanOrEqual(400);
        // What is known of the driver is nobody's to type.
        for (const values of [{ delivery_stage: 4 }, { delivery_state: "delivered" }, { van_receipt: 1 }, { delivery_fee: "0" }]) expect((await cook.caller.patch(`${stand.data("orders")}/${String(order.id)}`, { values })).status, JSON.stringify(values)).toBe(403);
      }, 240_000);

      it("the driver takes one kind of payment: set off and handed over, it is delivered and paid by itself, and its guest told once", async () => {
        const order = await v.placeDelivery(page, ama, "13:30");
        const stop = await cooked(order);
        const run = await v.letOut(planner, driver, [stop]);
        await v.heard(order, "that it is on a round", v.stage(2));
        await v.setOff(driver.caller, stop);
        const way = await v.heard(order, "on its way by itself", (row) => row["status"] === "on_way");
        expect(way["on_way_at"]).not.toBeNull();
        const mine = (await page.myOrders()).find((one) => one.order.id === order.id)!.order;
        expect([mine["status"], Number(mine["delivery_stage"]), "delivery_note" in mine, "van_receipt" in mine]).toEqual(["on_way", 3, false, false]);
        await v.handOver(driver.caller, stop);
        const done = await v.heard(order, "delivered by itself", (row) => row["status"] === "delivered");
        expect([done["paid_method"], n(done["collected"]), n(done["to_pay"]), done["picked_up_at"] !== null]).toEqual(["cash", TOTAL, TOTAL, true]);
        await until(async () => (await kinds(order)).includes("delivery-receipt") || undefined, "its receipt", 120_000);
        expect(await kinds(order)).toEqual(["delivery-confirmation", "delivery-receipt"]);
        // The receipt has the way as a line of its own, and adds up.
        const drawn = ok(await stand.staff.post<{ printUrl: string }>("/api/v1/apps/ordering/documents/render", { ref: "orders", kind: "receipt", pk: { id: order.id } }), 201);
        const paper = String((await stand.staff.get(drawn.printUrl)).body);
        for (const figure of ["27.00", "3.50", "2.52", "33.02"]) expect(paper, figure).toContain(figure);
        await v.home(planner, driver, run);
      }, 300_000);

      it("cash and card both taken: it waits for the kitchen to say which", async () => {
        await manager.door.saveDelivery({ door_card: true });
        const order = await v.placeDelivery(guest, guestMail, "13:45");
        const stop = await cooked(order);
        const run = await v.letOut(planner, driver, [stop]);
        await v.setOff(driver.caller, stop);
        await v.handOver(driver.caller, stop, "neighbour");
        // Set off and at the door in one breath: out of "ready" all the same, and not delivered by itself.
        const there = await v.heard(order, "that it was handed over", (row) => v.stage(4)(row) && row["status"] === "on_way");
        expect([there["paid_method"], there["door_as"]]).toEqual([null, null]);
        await cook.door.delivered(order.id, "on_way", "card");
        const done = await v.orderRow(order.id);
        expect([done["status"], done["paid_method"], n(done["rest_taken"])]).toEqual(["delivered", "card", TOTAL]);
        // Pressed too early: a manager opens it again, a cook does not.
        const early = await refusal(cook.door.move(order.id, "delivered", "on_way"));
        expect([early.status >= 400 && early.status < 500, (await v.orderRow(order.id))["status"]], `${String(early.status)} ${early.code}`).toEqual([true, "delivered"]);
        await manager.door.move(order.id, "delivered", "on_way");
        await cook.door.delivered(order.id, "on_way", "cash");
        expect((await v.orderRow(order.id))["paid_method"]).toBe("cash");
        await manager.door.saveDelivery({ door_card: false });
        await v.home(planner, driver, run);
      }, 300_000);

      it("paid already: nothing is taken at the door, and it is delivered as paid", async () => {
        const order = await v.placeDelivery(guest, guestMail, "14:00");
        ok(await stand.staff.post(stand.data("payments"), { values: { order_id: order.id, method: "online", amount: cents(TOTAL / 100), provider: "Stripe" } }), 201);
        const stop = await cooked(order);
        expect(stop["amount_open"] ?? null).toBeNull();
        const run = await v.letOut(planner, driver, [stop]);
        // The driver never said "on my way": handed over is enough.
        await v.handOver(driver.caller, stop);
        const done = await v.heard(order, "delivered by itself", (row) => row["status"] === "delivered");
        expect([done["paid_method"], n(done["paid"]), n(done["rest_taken"])]).toEqual(["online", TOTAL, 0]);
        await v.home(planner, driver, run);
      }, 300_000);

      it("nobody there: the order and its money stand until a person decides; closed as not delivered, its guest is told", async () => {
        const order = await v.placeDelivery(guest, `noone.${guestMail}`, "14:15");
        ok(await stand.staff.post(stand.data("payments"), { values: { order_id: order.id, method: "online", amount: cents(TOTAL / 100), provider: "Stripe" } }), 201);
        const stop = await cooked(order);
        const run = await v.letOut(planner, driver, [stop]);
        await v.setOff(driver.caller, stop);
        await v.notThere(driver.caller, stop);
        const row = await v.heard(order, "that nobody was there", (one) => v.stage(5)(one) && one["status"] === "on_way");
        expect([row["status"], row["delivery_note"], n(row["paid"])]).toEqual(["on_way", "nobody_there", TOTAL]);
        await cook.door.move(order.id, "on_way", "not_collected");
        const closed = await v.orderRow(order.id);
        expect([closed["status"], n(closed["paid"]), n(closed["refunded"])]).toEqual(["not_collected", TOTAL, 0]);
        await until(async () => (await kinds(order)).includes("delivery-not-delivered") || undefined, "its mail", 120_000);
        expect((await kinds(order)).filter((kind) => kind.startsWith("order-"))).toEqual([]);
        await v.home(planner, driver, run);
      }, 300_000);

      it("cancelled, all of a gift card's money comes back, the way's too; cancelled on the road, its stop is called back", async () => {
        const card = await v.cardWith("50.00");
        const balance = async () => n((await stand.rows("offers_gift_cards")).find((one) => one["code"] === card)?.["balance"] ?? 0);
        const early = await v.placeDelivery(page, ama, "14:30", { card });
        const left = await balance();
        expect(left).toBe(5000 - TOTAL);
        await page.cancelMine(early.id);
        expect([(await v.orderRow(early.id))["status"], await balance(), await v.stopsOf(early)]).toEqual(["cancelled", 5000, []]);

        const late = await v.placeDelivery(page, ama, "14:30", { card });
        const stop = await cooked(late);
        const run = await v.letOut(planner, driver, [stop]);
        await v.setOff(driver.caller, stop);
        await v.heard(late, "on its way", (row) => row["status"] === "on_way");
        await cook.door.cancel(late.id, "on_way", "other", null, "The road is closed");
        const row = await v.orderRow(late.id);
        expect([row["status"], await balance()]).toEqual(["cancelled", 5000]);
        const [called] = await v.stopsOf(late);
        expect([called!["state"] === "withdrawn" || Boolean(called!["recalled"])]).toEqual([true]);
        await until(async () => (await kinds(late)).includes("delivery-cancelled") || undefined, "its mail", 120_000);
        await v.set(driver.caller, "deliveries_runs", run.id, { state: "done", back_said_at: v.iso(await v.now()) }).catch(() => undefined);
      }, 300_000);

      it(ASKS ? "ready, it goes on the round that leaves next by itself; what the office moves stays moved" : "a Deliveries from before it could be asked: ready all the same, and its stop waits for the office", async () => {
        const from = await v.now();
        const van = await v.make(planner, "deliveries_vehicles", { name: "Next van", plate: "JK 900" });
        const run = await v.make(planner, "deliveries_runs", { day: TODAY, vehicle_id: van.id, starts_at: v.iso(from + 5 * 60_000), ends_at: v.iso(from + 5 * 3_600_000) });
        const order = await v.placeDelivery(page, ama, "14:45");
        await v.walk(cook.door, order.id, true);
        const [stop] = await v.stopsOf(order);
        expect([(await v.orderRow(order.id))["status"], stop!["state"], String(stop!["run_id"] ?? "")]).toEqual(["ready", ...(ASKS ? ["planned", String(run.id)] : ["waiting", ""])]);
        await v.heard(order, "where its stop is", (row) => row["delivery_state"] === (ASKS ? "planned" : "waiting"));
        if (ASKS) {
          await v.set(planner, "deliveries_stops", stop!.id, { state: "waiting" });
          await v.set(planner, "deliveries_stops", stop!.id, { run_id: null, position: null });
          await cook.door.putAddress(order.id, { address_line1: "51 Cedar Street", door_note: null });
          const [still] = await v.stopsOf(order);
          expect([still!["state"], still!["run_id"], still!["line1"]]).toEqual(["waiting", null, "51 Cedar Street"]);
        }
        await v.set(planner, "deliveries_runs", run.id, { state: "dropped" });
        await cook.door.move(order.id, "ready", "on_way");
        await cook.door.delivered(order.id, "on_way", "cash");
      }, 240_000);

      it("a cook takes one by phone; a diner keeps, uses and removes an address that nobody else reads", async () => {
        const dish = (await cook.door.menu()).items.find((one) => one["name"] === "Margherita")!.id;
        const door = await v.door("15:00");
        const phoned = (await cook.door.phoneOrder({ values: { name: "Dana", pickup_at: at("15:00"), way: "delivery", ...door }, children: { order_items: [{ values: { menu_item_id: dish, qty: 2 } }] } } as never, key())).data;
        const row = await v.orderRow(phoned.id);
        expect([row["channel"], row["way"], n(row["total"]), row["address_line1"]]).toEqual(["phone", "delivery", TOTAL, "48 Cedar Street"]);

        await page.saveAddress(ADDRESS_OF);
        const saved = await page.myAddresses();
        expect(saved.map((one) => one["address_line1"])).toEqual(["48 Cedar Street"]);
        const other = await v.signIn(`ben.vans.${engine}@juniper-diners.dev`);
        expect(await other.myAddresses()).toEqual([]);
        expect((await refusal(guest.myAddresses())).status).toBeGreaterThanOrEqual(400);
        await expect(other.dropAddress(saved[0]!.id)).rejects.toThrow();
        await page.dropAddress(saved[0]!.id);
        expect(await page.myAddresses()).toEqual([]);
        const kept = (await stand.rows("customer_addresses"))[0]!;
        expect(["address_line1", "address_line2", "postcode", "town", "door_note"].map((column) => kept[column] ?? null)).toEqual([null, null, null, null, null]);
      }, 240_000);

      it("a diner who deletes their details takes every address with them, from the order and its stop too; the sale stays", async () => {
        const mail = `fern.vans.${engine}@juniper-diners.dev`;
        const fern = await v.signIn(mail);
        const order = await v.placeDelivery(fern, mail, "19:30");
        await fern.saveAddress(ADDRESS_OF);
        const stop = await cooked(order);
        await cook.door.delivered(order.id, "ready", "cash");
        const was = await v.orderRow(order.id);
        expect([was["address_line1"], stop["line1"]]).toEqual(["48 Cedar Street", "48 Cedar Street"]);
        await fern.forget();
        const now = await v.orderRow(order.id);
        expect(["address_line1", "address_line2", "postcode", "town", "door_note"].map((column) => now[column] ?? null)).toEqual([null, null, null, null, null]);
        for (const column of ["number", "status", "total", "delivery_fee", "tax", "area_name"]) expect([column, now[column]]).toEqual([column, was[column]]);
        const theirs = (await stand.rows("customer_addresses")).filter((row) => String(row["customer_id"]) === String(was["customer_id"]));
        expect(theirs.map((row) => row["address_line1"] ?? null)).toEqual([null]);
        const after = (await v.stopsOf(order))[0]!;
        expect(["name", "line1", "phone", "email"].map((column) => after[column] ?? null)).toEqual([null, null, null, null]);
      }, 240_000);

      it("the driver of Deliveries reads no order, and the office no more of one than its stop", async () => {
        for (const who of [driver.caller, planner]) expect((await who.get(`${stand.data("orders")}?limit=1`)).status).toBeGreaterThanOrEqual(400);
      }, 60_000);

      it("after closing a delivery still ready stays for a person to decide, a pickup is \"not collected\"; weeks later the addresses are gone, the sales are not", async () => {
        const late = await v.placeDelivery(page, ama, "20:00");
        await cooked(late);
        const fetched = await v.place(page, ama, "20:15");
        await v.walk(cook.door, fetched.id);
        await stand.server.setClock(DEMO_START + DAY);
        await until(async () => ((await v.orderRow(fetched.id))["status"] === "not_collected" ? true : undefined), "the pickup nobody collected", 120_000);
        expect((await v.orderRow(late.id))["status"]).toBe("ready");
        cook = { ...cook, door: await v.doorOf(cook.caller) };
        await cook.door.delivered(late.id, "ready", "cash");

        // Those nobody answered are let go by the app too, within its half hour; until then the days of their addresses don't count.
        const deliveries = async () => (await stand.rows("orders")).filter((row) => row["way"] === "delivery");
        await until(async () => ((await deliveries()).some((row) => row["status"] === "placed") ? undefined : true), "the orders nobody answered", 240_000);
        const before = await deliveries();
        expect(before.filter((row) => row["address_line1"] !== null).length).toBeGreaterThan(5);
        const over = ["delivered", "cancelled", "not_collected"];
        /** Adminium's own night: it lets go of what an app keeps for a time soon after three (UTC). */
        const night = async (days: number) => {
          const at = Date.parse(`${new Date(DEMO_START + days * DAY).toISOString().slice(0, 10)}T03:05:00Z`);
          await stand.server.setClock(at);
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          await until(async () => {
            const { data } = ok(await stand.staff.get<{ data: { at: number | null; classes: Record<string, { failed: boolean }> } }>("/api/v1/privacy/records/sweep"));
            if ((data.at ?? 0) < at - 5_000) return undefined;
            expect(Object.entries(data.classes).filter(([, one]) => one.failed)).toEqual([]);
            return true;
          }, `the night of day ${String(days)}`, 120_000);
        };
        // Not before its days are over.
        await night(20);
        expect((await v.orderRow(late.id))["address_line1"]).toBe("48 Cedar Street");
        // A period new to this Adminium is said a week ahead, then kept to.
        await night(33);
        await night(41);
        const after = (await stand.rows("orders")).filter((row) => row["way"] === "delivery");
        // One nobody closed loses its address too, its days counted from when its food was ready; one never cooked keeps it.
        const open = after.filter((row) => !over.includes(String(row["status"])));
        expect(open.map((row) => [row["number"], row["address_line1"] === null])).toEqual(open.map((row) => [row["number"], ["ready", "on_way"].includes(String(row["status"]))]));
        for (const row of after.filter((one) => over.includes(String(one["status"])))) {
          expect([row["number"], ...["address_line1", "address_line2", "postcode", "town", "door_note"].map((column) => row[column] ?? null)]).toEqual([row["number"], null, null, null, null, null]);
          const was = before.find((one) => one.id === row.id);
          if (was !== undefined) for (const column of ["total", "delivery_fee", "tax", "status", "area_name"]) expect([row["number"], column, String(row[column])]).toEqual([row["number"], column, String(was[column])]);
        }
        // The stops made of them: gone as early where Deliveries can be asked for that, and kept as it always did where it cannot.
        const kept = async () => (await stand.rows("deliveries_stops")).filter((stop) => stop["source_row"] !== null && stop["ended_at"] !== null && stop["line1"] !== null).length;
        if (!ASKS) expect(await kept()).toBeGreaterThan(0);
        else {
          // Twenty to four, by the kitchen's own clock.
          await stand.server.setClock(instantOf(addDays(TODAY, 42), "03:39", DEMO_ZONE) + 50_000);
          await until(async () => ((await kept()) === 0 ? true : undefined), "the addresses on the stops to go", 120_000);
        }
      }, 600_000);
    });
  });
});
