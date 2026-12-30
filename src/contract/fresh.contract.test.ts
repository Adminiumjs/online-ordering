/**
 * A KITCHEN THAT STARTS WITH NOTHING, and Deliveries that comes later and
 * is switched off again, on a built Adminium.
 *
 * No sample: the owner types the kitchen, its hours, a dish and an area.
 *
 *   without Deliveries   the kitchen is what it was, a place to collect from:
 *                        no page offers a way to the door;
 *   Deliveries comes     the same kitchen delivers: an order goes to the door
 *                        with its fee, and its stop is made as it is ready;
 *   …and is switched off an order that was under way is finished by hand, the
 *                        page offers pickup alone, and pickup goes on.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Row } from "../data/wire.ts";
import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "../testing/contract-harness.ts";
import { refusal } from "../testing/contract-people.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";
import { vans } from "../testing/contract-vans.ts";

const why = missing() ?? missingAddOn("deliveries");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the fresh kitchen's contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_FRESH_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 420);
const n = (value: unknown) => Math.round(Number(value ?? 0) * 100);

describe.skipIf(why !== null)(`a kitchen that starts with nothing${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const v = vans(() => stand, engine);
      const mail = (who: string) => `${who}.fresh.${engine}@juniper-diners.dev`;
      let cook: Awaited<ReturnType<typeof v.staffed>>;
      let manager: Awaited<ReturnType<typeof v.staffed>>;
      /** Reloaded, as a tablet is: what is there now. */
      const again = async (who: typeof cook) => ({ ...who, door: await v.doorOf(who.caller) });

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_fresh_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { sample: false });
        cook = await v.staffed(/kitchen/i, "cole");
        manager = await v.staffed(/manager/i, "maya");
      }, 400_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("without Deliveries it is a place to collect from: set up by hand, ordered from, and nobody offers a way to the door", async () => {
        expect((await v.rows("orders")).length + (await v.rows("menu_items")).length + (await v.rows("delivery_areas")).length).toBe(0);
        await v.add("settings", { venue_name: "Corner Kitchen", address: "1 Mill Lane", home_country: "US", tax_rate: "10", online_on: true });
        for (const weekday of ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]) await v.add("hours", { weekday, open: true, opens: "09:00", closes: "22:00" });
        const pizza = await v.add("menu_categories", { slug: "pizza", name: "Pizza", position: 1 });
        await v.add("menu_items", { category_id: pizza.id, slug: "margherita", name: "Margherita", price: "13.50", available: true, online: true, position: 1 });

        const guest = await stand.dinerOf();
        expect([(await guest.config()).deliveries, await cook.door.deliveries()]).toEqual([false, false]);
        const order = await v.place(guest, mail("ann"), "13:00");
        const row = await v.orderRow(order.id);
        expect([row["way"], n(row["delivery_fee"]), n(row["total"]), row["address_line1"]]).toEqual(["pickup", 0, 2970, null]);
        await v.walk(cook.door, order.id);
        await cook.door.handOff(order.id, "cash");
        expect((await v.orderRow(order.id))["status"]).toBe("picked_up");
      }, 240_000);

      it("Deliveries comes later: an area and the switch, and the same kitchen brings an order to the door", async () => {
        await stand.bring("deliveries");
        cook = await again(cook);
        manager = await again(manager);
        const before = await stand.dinerOf();
        expect([(await before.config()).deliveries, await cook.door.deliveries(), (await before.settings())["delivery_on"]]).toEqual([true, true, false]);
        await manager.door.saveArea(null, { name: "Riverside", postcodes: "92501", fee: "3", free_from: null, least: null, minutes: 20, position: 1, active: true });
        expect((await refusal(v.placeDelivery(before, mail("ben"), "13:15"))).code).toBe("PUBLIC_SWITCHED_OFF");
        await manager.door.saveDelivery({ delivery_on: true });

        const guest = await stand.dinerOf();
        const order = await v.placeDelivery(guest, mail("ben"), "13:15");
        expect(n((await v.orderRow(order.id))["total"])).toBe(3300);
        await v.walk(cook.door, order.id, true);
        await v.heard(order, "that its stop waits", v.stage(1));
        const [stop, ...more] = await v.stopsOf(order);
        expect([stop?.["state"], stop?.["line1"], n(stop?.["amount_open"]), more.length]).toEqual(["waiting", "48 Cedar Street", 3300, 0]);
        // An order collected is no matter of Deliveries', the ones from before neither.
        const collected = await v.place(guest, mail("cay"), "13:15");
        await v.walk(cook.door, collected.id);
        expect(await v.stopsOf(collected)).toEqual([]);
        expect(await v.rows("deliveries_stops")).toHaveLength(1);
      }, 300_000);

      it("Deliveries is switched off with an order under way: it is brought and closed by hand, and the page offers pickup alone", async () => {
        const guest = await stand.dinerOf();
        const early = await v.placeDelivery(guest, mail("dee"), "13:30");
        // Adminium takes no add-on away from under a feature that uses it; switched off for this app, it is gone for it.
        expect((await stand.staff.send("DELETE", "/api/v1/add-ons/deliveries", {})).status).toBe(409);
        ok(await stand.staff.patch("/api/v1/add-ons/deliveries", { attachedTo: "ordering", enabled: false }));
        cook = await again(cook);
        manager = await again(manager);
        const page = await stand.dinerOf();
        expect([(await page.config()).deliveries, await cook.door.deliveries()]).toEqual([false, false]);

        // The one that was ready, its stop out of reach.
        const ready = (await v.rows("orders")).find((row) => row["way"] === "delivery" && row["status"] === "ready")!;
        await cook.door.move(ready.id, "ready", "on_way", true);
        await cook.door.delivered(ready.id, "on_way", "cash");
        // The one that was only ordered: cooked, brought and closed; the next one cancelled.
        await v.walk(cook.door, early.id, true);
        await cook.door.move(early.id, "ready", "on_way", true);
        await cook.door.delivered(early.id, "on_way", "cash");
        for (const id of [ready.id, early.id]) {
          const row: Row = await v.orderRow(id);
          expect([row["status"], n(row["collected"]), n(row["rest_taken"])]).toEqual(["delivered", 3300, 3300]);
        }
        // A page left open since this morning still sends its order: it is taken, seen, and called off by hand.
        const late = await v.placeDelivery(guest, mail("eve"), "13:45");
        await manager.door.cancel(late.id, "placed", "other", null, "Nobody to drive");
        expect((await v.orderRow(late.id))["status"]).toBe("cancelled");

        const order = await v.place(page, mail("fay"), "14:00");
        await v.walk(cook.door, order.id);
        await cook.door.handOff(order.id, "card");
        expect((await v.orderRow(order.id))["status"]).toBe("picked_up");
      }, 300_000);
    });
  });
});
