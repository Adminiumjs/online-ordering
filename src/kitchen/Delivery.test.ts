import { describe, expect, it } from "vitest";

import type { Formatter } from "../lib/format.ts";
import { stopWord } from "./Delivery.tsx";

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
