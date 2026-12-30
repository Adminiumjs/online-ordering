/**
 * WHAT IS LET GO BY ITSELF, AND WHEN. Adminium's own clock does it at night, says a week ahead when a period is new,
 * leaves whoever is under a hold, and lets the owner set another period (Privacy, Record keeping).
 *
 * Only the address of an order that was to be brought. The order itself, its money and its name are a sale's, which
 * the law wants kept.
 */
import { ADDRESS } from "./delivery.ts";
import { l } from "./labels.ts";

export const ADDRESS_DAYS = 30;

export const RECORD_CLASSES = [
  {
    key: "delivery-addresses",
    label: l("Addresses of deliveries"),
    what: l("Emptied so many days after the order is over. The order itself stays."),
    tables: ["orders"],
    person: { orders: "customer_id" },
    keep: { n: ADDRESS_DAYS, unit: "days", from: ["over_on"] },
    then: "empty",
    empties: [...ADDRESS],
  },
];
