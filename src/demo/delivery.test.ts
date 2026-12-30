/** An order brought to the door in the demo, as the diner orders it and the kitchen and the driver carry it. */
import { beforeEach, describe, expect, it } from "vitest";

import type { Row } from "../data/wire.ts";
import { roadOrders, moneyTyped } from "../kitchen/Delivery.tsx";
import { DemoAdminium } from "./adminium.ts";
import { deliveryBoard, moveOn } from "./shortcuts.ts";

let demo: DemoAdminium;
let board: ReturnType<typeof deliveryBoard>;
const now = (row: Row) => demo.world.get("orders", row.id)!;
beforeEach(async () => {
  demo = new DemoAdminium();
  demo.setDeliveries(true);
  // Room for a second board of orders at the same times.
  demo.world.update("settings", demo.world.settings().id, { slot_capacity: 20 });
  await demo.kitchen.saveDelivery({ door_card: true });
  board = deliveryBoard(demo);
});

describe("an order to the door", () => {
  it("costs its area's fee, taxed as the food is, and is at the door after its area's minutes", () => {
    const o = now(board.placed);
    // $17.50 of food and $3.50 for the way: $21.00, and 8.25% of it.
    expect([o["subtotal"], o["delivery_fee"], o["tax"], o["total"]].map(Number)).toEqual([17.5, 3.5, 1.73, 22.73]);
    expect(Date.parse(String(o["deliver_at"])) - Date.parse(String(o["pickup_at"]))).toBe(20 * 60_000);
  });

  it("without tax on the fee, only the food is taxed", async () => {
    await demo.kitchen.saveDelivery({ tax_on_fee: false });
    const o = now(deliveryBoard(demo).placed);
    expect([o["delivery_fee"], o["tax"], o["total"]].map(Number)).toEqual([3.5, 1.44, 22.44]);
  });

  it("stands above the columns while it is with the driver, and leaves when it is closed", async () => {
    const list = async () => roadOrders(await demo.kitchen.orders("2026-07-27", "2026-08-03"), "2026-07-28").map((o) => o.order["number"]);
    const open = [board.way, board.there, board.failed].map((o) => o["number"]);
    expect((await list()).sort()).toEqual([...open].sort());
    await demo.kitchen.delivered(board.there.id, "on_way", "card");
    expect([now(board.there)["status"], now(board.there)["paid_method"]]).toEqual(["delivered", "card"]);
    await demo.kitchen.move(board.failed.id, "on_way", "not_collected");
    expect(await list()).toEqual([now(board.way)["number"]]);
    // A ready one from the day before is listed too, so that nobody forgets it.
    const left = roadOrders(await demo.kitchen.orders("2026-07-27", "2026-08-03"), "2026-07-29").map((o) => o.order["number"]);
    expect(left).toEqual([now(board.ready)["number"], now(board.way)["number"]]);
  });

  it("is written down by itself where the driver takes only one kind of payment, and waits for the kitchen where they take two", async () => {
    expect(now(board.there)["status"]).toBe("on_way");
    await demo.kitchen.saveDelivery({ door_card: false });
    const cash = deliveryBoard(demo).there;
    expect([now(cash)["status"], now(cash)["paid_method"]]).toEqual(["delivered", "cash"]);
  });

  it("goes on by the driver's own words with the card's \"The kitchen moves it on\"", async () => {
    await demo.kitchen.saveDelivery({ door_card: false });
    const id = deliveryBoard(demo).cooking.id;
    const seen: unknown[] = [];
    for (let i = 0; i < 5; i += 1) if (moveOn(demo, id) !== null) seen.push(demo.world.get("orders", id)!["status"]);
    expect(seen).toEqual(["ready", "ready", "on_way", "delivered"]);
  });

  it("has its address put right without a change of its fee or its time", async () => {
    const before = { ...now(board.placed) };
    await demo.kitchen.putAddress(board.placed.id, { address_line1: "50 Cedar Street", postcode: "92599" });
    const after = now(board.placed);
    expect([after["address_line1"], after["postcode"]]).toEqual(["50 Cedar Street", "92599"]);
    for (const column of ["delivery_fee", "total", "deliver_at", "area_id"]) expect(after[column], column).toEqual(before[column]);
  });
});

describe("the kitchen's settings", () => {
  it("offers delivery only while Deliveries is there", async () => {
    expect([await demo.kitchen.deliveries(), (await demo.diner.config()).deliveries]).toEqual([true, true]);
    demo.setDeliveries(false);
    expect([await demo.kitchen.deliveries(), (await demo.diner.config()).deliveries]).toEqual([false, false]);
  });

  it("are a manager's: a cook is refused, and a new area stands last", async () => {
    await demo.kitchen.saveArea(null, { name: "Old Town", fee: "2", minutes: 10, position: 3, active: true, postcodes: null, free_from: null, least: null });
    expect((await demo.kitchen.areas()).map((row) => row["name"])).toEqual(["Riverside", "Hillcrest", "Old Town"]);
    demo.kitchen.person.roles.splice(0, demo.kitchen.person.roles.length, "kitchen");
    await expect(demo.kitchen.saveArea(1, { fee: "0" })).rejects.toThrow();
    await expect(demo.kitchen.saveDelivery({ delivery_on: false })).rejects.toThrow();
  });

  it("read an amount with a comma or a point, and nothing else as one", () => {
    expect(["3,50", " 3.5 ", "", "3.50 €", "-1", "1,000.5"].map(moneyTyped)).toEqual(["3.50", "3.5", null, undefined, undefined, undefined]);
  });
});
