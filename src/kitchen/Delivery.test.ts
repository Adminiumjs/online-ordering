import { describe, expect, it } from "vitest";

import type { Formatter } from "../lib/format.ts";
import { cautions, handedAnyway, stopWord } from "./Delivery.tsx";

const t = ((key: string) => key) as unknown as Parameters<typeof stopWord>[0];
const fmt = { time: (at: string) => at.slice(11, 16) } as unknown as Formatter;

describe("what the board says of a stop that has not left", () => {
  const cases: [string, Record<string, unknown>, string | null][] = [
    ["nobody said anything yet", { delivery_stage: null, delivery_state: null }, null],
    ["it waits for the office", { delivery_stage: 1, delivery_state: "waiting" }, "kdoor.stop.waiting"],
    ["on a round that is still being put together", { delivery_stage: 1, delivery_state: "planned" }, "kdoor.stop.planned"],
    ["the same with a time", { delivery_stage: 1, delivery_state: "planned", window_from: "2026-07-28T18:45:00Z", window_to: "2026-07-28T19:15:00Z" }, "kdoor.stop.window"],
    ["on a round that was let out", { delivery_stage: 2, delivery_state: "planned" }, "kdoor.stop.planned"],
    ["on its way", { delivery_stage: 3, delivery_state: "on_way" }, null],
    ["taken back", { delivery_stage: 0, delivery_state: "planned" }, null],
  ];
  it.each(cases)("%s", (_what, order, says) => {
    expect(stopWord(t, fmt, { id: 1, ...order })).toBe(says);
  });
});

describe("what looks wrong with a delivery", () => {
  const areas = [{ id: 1, name: "Riverside", postcodes: "9250*" }, { id: 2, name: "Old Mill", postcodes: null }];
  const order = (more: Record<string, unknown>) => ({ id: 1, way: "delivery", status: "placed", area_id: 1, area_name: "Riverside", address_line1: "48 Cedar Street", postcode: "92501", ...more });
  it.each([
    ["nothing", {}, []],
    ["a postcode of another area", { postcode: "10115" }, ["kdoor.warn.foreign"]],
    ["none at all, where the area goes by postcodes", { postcode: null }, ["kdoor.warn.noCode"]],
    ["none, where the area is picked by its name", { postcode: null, area_id: 2 }, []],
    ["none, once the address was let go", { postcode: null, address_line1: null }, []],
    ["over already", { postcode: null, status: "delivered" }, []],
  ] as [string, Record<string, unknown>, string[]][])("%s", (_what, more, says) => {
    expect(cautions(t, fmt, order(more), areas)).toEqual(says);
  });

  it.each([
    ["on its way still: the board asks how it was paid", { status: "on_way" }, null],
    ["cancelled on the road, handed over all the same", { status: "cancelled" }, "kdoor.warn.handed"],
    ["taken back to the stove while the van was out", { status: "preparing" }, "kdoor.warn.handed"],
    ["the same, and nobody said when", { status: "preparing", delivery_ended_at: null }, "kdoor.warn.handedSome"],
    ["cancelled, never handed over", { status: "cancelled", delivery_stage: 0 }, null],
  ] as [string, Record<string, unknown>, string | null][])("%s", (_what, more, says) => {
    expect(handedAnyway(t, fmt, order({ delivery_stage: 4, delivery_ended_at: "2026-07-28T18:45:00Z", ...more }))).toBe(says);
  });
});
