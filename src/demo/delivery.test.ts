/** An order brought to the door in the demo, as the diner orders it and the kitchen and the driver carry it. */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, type Row } from "../data/wire.ts";
import { roadOrders, moneyTyped } from "../kitchen/Delivery.tsx";
import { checkSession, loadKitchen, tellDrivers } from "../state/kitchen.ts";
import { setSources } from "../data/sources.ts";
import { DemoAdminium } from "./adminium.ts";
import { DEMO_CARD } from "./offers.ts";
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

describe("a delivery whose money changes once the food is ready", () => {
  const read = async (id: number) => (await demo.kitchen.orders("2026-07-27", "2026-08-03")).find((one) => one.order.id === id)!;

  it("tells the driver again, once for each new amount, and never about an order whose amount stands", async () => {
    const id = Number(board.ready.id);
    const told: [unknown, number][] = [];
    const tell = async (order: unknown, turn: number) => {
      told.push([order, turn]);
      await demo.kitchen.tellDriver(order as number, turn);
    };
    await tellDrivers(await demo.kitchen.orders("2026-07-27", "2026-08-03"), tell);
    expect(told).toEqual([]);
    const asked = Number(now(board.ready)["door_amount"]);
    await demo.kitchen.cardUse(id, DEMO_CARD.code, "door-card-0123456789abcdef");
    const left = Number(now(board.ready)["door_amount"] ?? 0);
    expect([left < asked, Number(now(board.ready)["door_told"])]).toEqual([true, asked]);
    await tellDrivers([await read(id)], tell);
    await tellDrivers([await read(id)], tell);
    expect([told, Number(now(board.ready)["door_told"] ?? 0)]).toEqual([[[id, 1]], left]);
  });

  it("asks once and no more where it may not say it", async () => {
    let asked = 0;
    const order = { ...(await read(Number(board.way.id))) };
    order.order = { ...order.order, id: 987_654, door_told: "20.00", door_amount: "5.00" };
    for (let i = 0; i < 3; i += 1)
      await tellDrivers([order], async () => {
        asked += 1;
        throw new ApiError(403, "FORBIDDEN", "no");
      });
    expect(asked).toBe(1);
  });

  it("is told again when the message did not get through, until it has", async () => {
    let asked = 0;
    const order = { ...(await read(Number(board.way.id))) };
    order.order = { ...order.order, id: 987_655, door_told: "20.00", door_amount: "5.00" };
    const tell = async () => {
      asked += 1;
      // The wifi is gone, then Adminium is starting again.
      if (asked === 1) throw new TypeError("Failed to fetch");
      if (asked === 2) throw new ApiError(503, "UNAVAILABLE", "later");
    };
    for (let i = 0; i < 5; i += 1) await tellDrivers([order], tell);
    expect(asked).toBe(3);
  });

  it("is told within the minute by a board nothing else happens on", async () => {
    const id = Number(board.way.id);
    await demo.kitchen.cardUse(id, DEMO_CARD.code, "door-card-0123456789abcdee");
    const asked: number[] = [];
    const tellDriver = demo.kitchen.tellDriver.bind(demo.kitchen);
    demo.kitchen.tellDriver = async (order, turn) => {
      asked.push(Number(order));
      if (asked.length === 1) throw new TypeError("Failed to fetch");
      return tellDriver(order, turn);
    };
    setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
    await loadKitchen();
    await vi.waitFor(() => expect(asked).toEqual([id]));
    await checkSession();
    await vi.waitFor(() => expect([asked, Number(now(board.way)["door_told"])]).toEqual([[id, id], Number(now(board.way)["door_amount"])]));
  });

  it("stays on the board for days, until somebody closes it", async () => {
    const later = (await demo.kitchen.orders("2026-08-05", "2026-08-12")).map((one) => one.order.id);
    expect([board.ready.id, board.way.id].map((id) => later.includes(id))).toEqual([true, true]);
    expect(later.includes(board.placed.id)).toBe(false);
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
