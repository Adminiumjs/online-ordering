/**
 * MONEY GIVEN BACK BEFORE THE HAND-OVER, in every shape an order has: tax on
 * top or inside the prices, a way with or without tax, and currencies with no
 * cents, two places and three. The figures are worked out from the manifest's
 * own formulas, in the order Adminium does.
 */
import { describe, expect, it } from "vitest";

import { workOut } from "../data/sampleRows.ts";
import { TABLES } from "./tables.ts";

const columns = TABLES.find((one) => one.ref === "orders")!.columns;
const formula = (column: string) => (columns.find((one) => one.ref === column)!.rules as { formula: unknown }).formula;
/** What each reads is worked out before it. */
const ORDER = ["given_before", "charged", "fee_said_tax", "fee_said", "fee_charged", "food_said_tax", "net_subtotal", "fee_tax", "fee_net", "food_tax", "food_net", "charged_tax", "receipt_net", "to_pay", "door_amount"];

function order(places: number, vatInside: boolean, feeTaxed: boolean, back: (total: number) => number) {
  const one = 10 ** -places;
  const [food, fee] = [2700 * one, 350 * one];
  const row: Record<string, unknown> = { way: "delivery", status: "ready", vat_in_prices: vatInside ? 1 : 0, fee_taxed: feeTaxed ? 1 : 0, tax_rate: "19", subtotal: food.toFixed(places), net: food.toFixed(places), area_fee: fee.toFixed(places), delivery_fee: fee.toFixed(places), door_way: 1, asked_then: null, after: null };
  for (const column of ["tax", "total"]) row[column] = workOut(formula(column) as never, row, places);
  const total = Number(row["total"]);
  row["paid_in"] = total.toFixed(places);
  row["paid"] = (total - back(total)).toFixed(places);
  for (const column of ORDER) row[column] = workOut(formula(column) as never, row, places);
  return row;
}

describe("an order's money after a part went back before the hand-over", () => {
  for (const places of [0, 2, 3])
    for (const vatInside of [false, true])
      for (const feeTaxed of [false, true])
        it(`adds up with ${String(places)} places, ${vatInside ? "tax inside" : "tax on top"}, the way ${feeTaxed ? "taxed" : "not taxed"}`, () => {
          const unit = 10 ** places;
          const n = (row: Record<string, unknown>, column: string) => {
            const value = Number(row[column] ?? 0) * unit;
            // Never a part of the currency's smallest coin.
            expect([column, Math.abs(value - Math.round(value)) < 1e-6]).toEqual([column, true]);
            return Math.round(value);
          };
          for (const back of [() => 0, () => 1 / unit, () => 500 / unit, (total: number) => total - 100 / unit, (total: number) => total]) {
            const row = order(places, vatInside, feeTaxed, back);
            const total = n(row, "total");
            const gone = Math.round(back(total / unit) * unit);
            expect([n(row, "given_before"), n(row, "charged"), n(row, "to_pay"), n(row, "door_amount")]).toEqual([gone, total - gone, 0, 0]);
            // The parts the books take: the food and the way, each with its tax, and nothing over or missing.
            const parts = ["food_net", "food_tax", "fee_net", "fee_tax"].map((column) => n(row, column));
            expect(parts.every((part) => part >= 0), JSON.stringify([gone, parts])).toBe(true);
            expect([gone, parts.reduce((sum, part) => sum + part, 0), n(row, "charged_tax")]).toEqual([gone, total - gone, parts[1]! + parts[3]!]);
            // The receipt: the food before tax, the way before tax, the tax, and what it cost.
            if (gone > 0) expect(n(row, "receipt_net") + n(row, "fee_net") + n(row, "charged_tax")).toBe(total - gone);
            // The way keeps its price as long as the food covers what went back.
            if (gone <= 500) expect(n(row, "fee_charged")).toBe(n(row, "fee_said"));
            if (gone === 0) expect([n(row, "food_tax"), n(row, "fee_tax"), n(row, "charged_tax")]).toEqual([n(row, "food_said_tax"), n(row, "fee_said_tax"), n(row, "tax")]);
          }
        });
});
