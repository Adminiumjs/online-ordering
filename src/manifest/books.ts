/**
 * What of an order goes to the business's books, a day at a time, where the
 * owner connects them in Adminium: which orders are sales, their net and tax,
 * and how the money came. Adminium reads these columns, adds up the day and
 * proves it against the rows; nothing leaves before the owner says so.
 *
 *   sold    an order handed over, at the counter or at the door, on that
 *           moment: its food, and apart from it what the way cost;
 *   kept    an order cancelled or never collected: what was paid and not
 *           given back stays with the kitchen as income;
 *   money   its payments (gift cards, online), its refunds each on its own
 *           day and by its own way, and what the counter took: no payment
 *           row, so the order says how much, how and when. A gift card's
 *           money goes back to the card by itself when an order is cancelled;
 *   refunds one made before the pickup is money only (`beforeSale`), for it
 *           has lowered what the order sells for already (`charged`); an
 *           order from before 0.3.15 sold for its total, and the counter
 *           collected such money again. One asked of the payment service
 *           counts on the day the service sent it (`done`).
 */
export const BOOKS = {
  takings: [
    {
      id: "orders",
      table: "orders",
      number: "number",
      sold: { when: { column: "status", in: ["picked_up", "delivered"] }, at: "picked_up_at" },
      kept: ["cancelled", "not_collected"],
      none: ["paying", "placed", "confirmed", "preparing", "ready", "on_way"],
      total: "charged",
      // The food, and the way at a rate of its own: none where the kitchen adds no tax to it.
      parts: [
        { as: "sales", net: "food_net", tax: "food_tax", rate: "tax_rate" },
        { as: "delivery", net: "fee_net", tax: "fee_tax", rate: "fee_rate" },
      ],
      money: { less: ["refunded_elsewhere"], undone: { method: ["gift_card"], when: { column: "status", in: ["cancelled"] } } },
      paid: { column: "books_paid", refunds: "taken-off" },
      rest: { amount: "rest_taken", way: ["rest_paid_by", "paid_method"], at: "picked_up_at" },
      refunds: { at: "made_at", way: "method", done: "refund_done_at", beforeSale: "money" },
    },
  ],
};
