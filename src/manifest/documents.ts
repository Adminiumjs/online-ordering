/**
 * The one document this app declares: the receipt for an order handed over,
 * drawn by Invoices & Receipts (the feature `receipts`) — on the 80 mm roll or
 * a page, emailed at pickup and printed from the dashboard.
 *
 * Each line is a dish as the order kept it: its name, how many, the price of
 * one with its options, and the options' names under it. Under the dishes,
 * what a code or an offer took off. (What a gift card paid is said by
 * "Settled with": the receipt has no row for a part of the payment.) The tax
 * is the order's own: added on top, or (from 0.3.4, where the kitchen's
 * prices include VAT) the VAT inside the total, with the amount before tax
 * above it.
 */
import { l } from "./labels.ts";

export const DOCUMENTS = [
  {
    kind: "receipt",
    addOn: "invoices",
    table: "orders",
    feature: "receipts",
    name: l("Receipt"),
    mapping: {
      items: {
        collections: [
          {
            table: "order_items",
            via: "order_id",
            orderBy: "position",
            columns: {
              desc: "name",
              qty: "qty",
              rate: "unit_total",
              // The options chosen, printed under the dish: "Farro · Grilled chicken · Avocado".
              options: {
                list: {
                  table: "order_item_modifiers",
                  via: "order_item_id",
                  column: "name",
                  orderBy: "id",
                },
              },
            },
          },
          // What codes and offers took off, one line each under the dishes, as Offers & gift cards kept them; none while it is away.
          {
            addOn: "offers",
            table: "applied",
            match: { table: "source_table", row: "source_row" },
            orderBy: "id",
            columns: { desc: "name", amount: "amount" },
            takenOff: ["amount"],
          },
        ],
      },
      // Before tax, whether the order's prices include VAT or not (from 0.3.4). Less what was given back before the pickup, the
      // total is what the order cost in the end; Invoices & Receipts prints what lies between them as a reduction.
      subtotal: { column: "receipt_net" },
      // What the way cost, before tax as the line above it.
      delivery: { column: "fee_net" },
      tax: { column: "charged_tax" },
      total: { column: "charged" },
      reference: { column: "number" },
      issuedAt: { column: "picked_up_at" },
      paidWith: { column: "paid_method" },
      attendedBy: { column: "picked_up_by" },
    },
  },
];
