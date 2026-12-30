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

describe("a refund and the hand-over in the same second", () => {
  const refund = TABLES.find((one) => one.ref === "payment_refunds")!.columns.find((one) => one.ref === "after_pickup")!;
  const after = (made_at: string | null, picked_at: string | null, payment_id: number | null = 7) =>
    Number(workOut((refund.rules as { formula: unknown }).formula as never, { payment_id, counted: "5.00", made_at, picked_at }, 2));

  it("counts as made after it, though MySQL stored the hand-over up to half a second late", () => {
    // Handed over at 04 seconds and later, or at 03.5 and stored as 04.
    expect(after("2026-07-29T18:41:04.000Z", "2026-07-29T18:41:04.000Z")).toBe(5);
    expect(after("2026-07-29T18:41:03.700Z", "2026-07-29T18:41:04.000Z")).toBe(5);
    expect(after("2026-07-29T18:41:03.500Z", "2026-07-29T18:41:04.000Z")).toBe(5);
    expect(after("2026-07-29T18:51:04.000Z", "2026-07-29T18:41:04.000Z")).toBe(5);
  });

  it("made a second or more before it, or while nothing was handed over, it is not", () => {
    expect(after("2026-07-29T18:41:03.000Z", "2026-07-29T18:41:04.000Z")).toBe(0);
    expect(after("2026-07-29T18:31:04.000Z", "2026-07-29T18:41:04.000Z")).toBe(0);
    expect(after("2026-07-29T18:41:04.000Z", null)).toBe(0);
    expect(after(null, "2026-07-29T18:41:04.000Z")).toBe(0);
    // Money the counter took is none of a payment's.
    expect(after("2026-07-29T18:51:04.000Z", "2026-07-29T18:41:04.000Z", null)).toBe(0);
  });
});

describe("money given back on the payment service's own page", () => {
  const after = (row: Record<string, unknown>) => {
    for (const column of ["elsewhere_after", "given_before", "charged", "collected"]) row[column] = workOut(formula(column) as never, row, 2);
    return ["given_before", "charged", "collected"].map((column) => Number(row[column]));
  };
  const paid = { status: "ready", total: "32.40", paid_in: "32.40", paid: "27.40", elsewhere: "5.00", asked_then: null, elsewhere_then: null };

  it("before the hand-over it lowers what the order costs; since then it comes off what was collected", () => {
    expect(after({ ...paid })).toEqual([5, 27.4, 0]);
    const handed = { ...paid, status: "picked_up", asked_then: "0.00", elsewhere_then: "5.00" };
    expect(after({ ...handed })).toEqual([5, 27.4, 27.4]);
    expect(after({ ...handed, elsewhere: "8.00", paid: "24.40" })).toEqual([5, 27.4, 24.4]);
  });

  it("an order handed over before that was kept has the figures it had", () => {
    expect(after({ ...paid, status: "picked_up", asked_then: "0.00" })).toEqual([0, 32.4, 27.4]);
    expect(after({ ...paid, status: "picked_up" })).toEqual([0, 32.4, 27.4]);
  });
});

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
            // The receipt: its dishes add up to the line under them (before tax), and what lies between that and what it cost
            // is what the food came to less, never more: Invoices & Receipts prints it as a reduction.
            expect(n(row, "receipt_net") + (vatInside ? n(row, "food_tax") : 0)).toBe(2700);
            const off = n(row, "receipt_net") + n(row, "fee_net") + n(row, "charged_tax") - n(row, "charged");
            expect([gone, off]).toEqual([gone, n(row, "receipt_net") - n(row, "food_net")]);
            expect(off).toBeGreaterThanOrEqual(0);
            // The way keeps its price as long as the food covers what went back.
            if (gone <= 500) expect(n(row, "fee_charged")).toBe(n(row, "fee_said"));
            if (gone === 0) expect([n(row, "food_tax"), n(row, "fee_tax"), n(row, "charged_tax")]).toEqual([n(row, "food_said_tax"), n(row, "fee_said_tax"), n(row, "tax")]);
          }
        });
});
