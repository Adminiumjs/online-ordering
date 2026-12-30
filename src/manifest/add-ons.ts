/**
 * The add-ons this app works better with. It needs none: the ordering loop —
 * an order placed, cooked and handed over — works with neither.
 *
 * Invoices & Receipts draws the receipt a diner is emailed when they pick up
 * (and the dashboard prints); it is offered ticked, and the receipt is the
 * feature `receipts`. Holiday calendars offers the public holidays in the
 * kitchen's Hours tab, each one a closure in a tap; that is the feature
 * `holiday-closures`.
 *
 * The ranges name the add-ons' release that first draws an order's options on
 * its receipt and hands its holidays to an app's screens.
 *
 * Offers & gift cards answers the price question of an order (the features
 * `codes` and `gift-cards`) and keeps the guests' points (`points`); Inventory holds and takes a dish's ingredients
 * (`ingredients`). Forms & surveys keeps the reviews diners send after a
 * pickup (`reviews`): offered ticked, and the review e-mails go only
 * while it is there. Deliveries drives orders to the door (`own-van`): without
 * it the kitchen has pickup only.
 */
import { INVENTORY_FROM } from "../lib/addOnFloors.ts";
import { VAN_FEATURE_ENTRY, VAN_SUGGESTION } from "./delivery.ts";
import { l } from "./labels.ts";

export const ADD_ONS_RANGE = ">=1.0.6";

/**
 * Inventory, from the release whose movements name the order they were for:
 * an older one refuses a posting that says so (`paper`), and the order with
 * it. Not needed and not ticked, as Offers & gift cards: with both away the
 * app takes orders as it always has.
 */
export const INVENTORY_RANGE = `>=${INVENTORY_FROM}`;

/** Offers & gift cards from the release that keeps points, their rewards and what a guest does with them on the order page. */
export const OFFERS_RANGE = ">=1.0.58";

/** Forms & surveys keeps the diners' reviews, from the release that hides one its author asked to take down. */
export const FORMS_RANGE = "^1.0.34";

export const ADD_ONS = {
  suggests: [
    {
      key: "invoices",
      range: ADD_ONS_RANGE,
      checked: true,
      reason: l("Email a receipt when an order is picked up, and print one from the dashboard."),
    },
    {
      key: "holiday-calendars",
      range: ADD_ONS_RANGE,
      reason: l("Close for public holidays in a tap, from the kitchen's Hours tab."),
    },
    {
      key: "offers",
      range: OFFERS_RANGE,
      reason: l("Take discount codes and gift cards at checkout and at the counter, and let guests collect points."),
    },
    {
      key: "inventory",
      range: INVENTORY_RANGE,
      reason: l("Count ingredients, so a dish runs out when what it is made of does."),
    },
    {
      key: "forms",
      range: FORMS_RANGE,
      checked: true,
      reason: l("Ask diners for a review after they pick up, and show the reviews on the order page."),
    },
    VAN_SUGGESTION,
  ],
  features: [
    { id: "receipts", label: l("Receipts"), requires: ["invoices"] },
    { id: "holiday-closures", label: l("Public holidays as closures"), requires: ["holiday-calendars"] },
    { id: "codes", label: l("Discount codes and offers"), requires: ["offers"] },
    { id: "gift-cards", label: l("Gift cards"), requires: ["offers"] },
    // points a finished order brings, kept by Offers & gift cards for every app on the server.
    { id: "points", label: l("Points"), requires: ["offers"] },
    { id: "ingredients", label: l("Ingredient stock"), requires: ["inventory"] },
    // the review e-mails and the reviews on the order page, while Forms & surveys keeps them.
    { id: "reviews", label: l("Reviews"), requires: ["forms"] },
    // orders brought to the door: offered at checkout only while Deliveries is there.
    VAN_FEATURE_ENTRY,
  ],
};
