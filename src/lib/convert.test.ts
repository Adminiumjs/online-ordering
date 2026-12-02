/**
 * The price conversion to prices with VAT inside, worked out exactly: each
 * price at the kitchen's own rate, rounded once, never through floating
 * point; every price on the menu in the plan; a plan read back only when it
 * is one; and a conversion stopped half way finished without converting a
 * price twice.
 */
import { describe, expect, it } from "vitest";

import type { Menu } from "../data/ports.ts";
import { buildPlan, fromMinor, minorDigits, nowOf, planText, readPlan, stepOf, toMinor, withVat } from "./convert.ts";

const menu = (items: [number, string, unknown][], options: [number, number, string, unknown][] = [], groups: [number, number][] = []): Menu => ({
  categories: [],
  items: items.map(([id, name, price]) => ({ id, name, price })),
  groups: groups.map(([id, item]) => ({ id, item_id: item })),
  options: options.map(([id, group, name, delta]) => ({ id, group_id: group, name, price_delta: delta })),
});

describe("whole units", () => {
  it("reads a price in the currency's places, from text or a number, and writes it back", () => {
    expect(toMinor("12.5", 2)).toBe(1250);
    expect(toMinor("12.50", 2)).toBe(1250);
    expect(toMinor(12.5, 2)).toBe(1250);
    expect(toMinor("0.1", 2)).toBe(10);
    expect(toMinor(0.1 + 0.2, 2)).toBe(30);
    expect(toMinor("-1.25", 2)).toBe(-125);
    expect(toMinor("8.250", 3)).toBe(8250);
    expect(toMinor("1500", 0)).toBe(1500);
    expect([toMinor(null, 2), toMinor("", 2), toMinor("abc", 2)]).toEqual([null, null, null]);
    expect([fromMinor(1353, 2), fromMinor(5, 2), fromMinor(-125, 2), fromMinor(1500, 0), fromMinor(8250, 3)]).toEqual(["13.53", "0.05", "-1.25", "1500", "8.250"]);
  });

  it("knows each currency's places", () => {
    expect([minorDigits("USD"), minorDigits("EUR"), minorDigits("JPY"), minorDigits("KWD")]).toEqual([2, 2, 0, 3]);
  });
});

describe("a price with VAT added", () => {
  it("adds the rate and rounds once, half away from nothing", () => {
    // 12.50 at 8.25 %: 13.53125 → 13.53; at 19 %: 14.875 → 14.88; at 7 %: 13.375 → 13.38.
    expect(withVat(1250, 8250)).toBe(1353);
    expect(withVat(1250, 19_000)).toBe(1488);
    expect(withVat(1250, 7000)).toBe(1338);
    expect(withVat(100, 0)).toBe(100);
    expect(withVat(-150, 19_000)).toBe(-179);
  });

  it("charges a diner what they paid before: the new price is the old one with its tax on top, to the cent", () => {
    for (const rate of [5000, 7000, 8250, 10_000, 19_000, 21_000, 25_000]) {
      for (let price = 1; price <= 5000; price += 7) {
        // The tax an order of that one price added on top, rounded half up as the order's formula rounds it.
        const tax = Math.floor((price * rate) / 100_000 + 0.5);
        expect(withVat(price, rate), `${String(price)} at ${String(rate)}`).toBe(price + tax);
      }
    }
  });
});

describe("the plan", () => {
  const m = menu(
    [
      [1, "Margherita", "12.50"],
      [2, "Tap water", "0.00"],
      [3, "Lemonade", 4],
    ],
    [
      [10, 100, "Extra cheese", "1.50"],
      [11, 100, "No basil", "0"],
    ],
    [[100, 1]],
  );

  it("lists every priced dish and every option with an extra charge, at the kitchen's rate, nothing at no price", () => {
    const plan = buildPlan(m, "8.250", "USD");
    expect(plan.rate).toBe("8.250");
    expect(plan.lines).toEqual([
      { table: "menu_items", id: 1, column: "price", name: "Margherita", from: "12.50", to: "13.53" },
      { table: "menu_items", id: 3, column: "price", name: "Lemonade", from: "4.00", to: "4.33" },
      { table: "modifiers", id: 10, column: "price_delta", name: "Margherita", option: "Extra cheese", from: "1.50", to: "1.62" },
    ]);
  });

  it("is kept as text and read back only when it is a plan", () => {
    const plan = buildPlan(m, 7, "EUR");
    expect(readPlan(planText(plan))).toEqual(plan);
    expect(readPlan(JSON.parse(planText(plan)))).toEqual(plan);
    expect([readPlan(null), readPlan(""), readPlan("{"), readPlan('{"v":2,"rate":"7","lines":[]}'), readPlan('{"v":1,"rate":"7","lines":[{"table":"users"}]}')]).toEqual([null, null, null, null, null]);
  });

  it("finishes a conversion stopped half way: done is done, still at the old figure is written, changed by hand is left", () => {
    const plan = buildPlan(m, 8.25, "USD");
    const [pizza, lemonade, cheese] = plan.lines;
    expect(stepOf(pizza!, "13.53", 2)).toBe("done");
    expect(stepOf(lemonade!, 4, 2)).toBe("todo");
    expect(stepOf(cheese!, "2.00", 2)).toBe("changed");
    expect(nowOf(m, pizza!)).toBe("12.50");
    expect(nowOf(m, cheese!)).toBe("1.50");
    expect(nowOf(menu([]), pizza!)).toBeUndefined();
  });
});
