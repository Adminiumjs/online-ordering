/**
 * Delivery with the kitchen's own vans: what an order hands to Deliveries (the
 * add-on that puts orders on a round, gives the driver a phone and the diner a
 * page) and what it hears back.
 *
 * Two postings on the order itself: an answer goes only to the posting that
 * made the stop, so `van` is posted once and hears, and `van-address` is
 * posted again whenever the address changes and hears nothing. A third on its
 * lines. Their names sort in the order they are to run: the stop, its address,
 * its lines.
 *
 * The stop is made when the food is ready. The kitchen's areas (what a
 * delivery costs, the least order, how long the way takes) are the app's own
 * table: Deliveries keeps where a shop drives, not what it asks for it.
 */
import { STAGE } from "../lib/delivery.ts";
import { l } from "./labels.ts";

export const DELIVERIES = "deliveries";
/** From the release that says which of its rows hold a person, so that a diner's removal reaches their stop. */
export const DELIVERIES_RANGE = "^1.0.59";
export const VAN_FEATURE = "own-van";

export const VAN_SUGGESTION = { key: DELIVERIES, range: DELIVERIES_RANGE, reason: l("Bring orders to the door yourself: rounds for the office, a phone for the driver, a page for the customer.") };
export const VAN_FEATURE_ENTRY = { id: VAN_FEATURE, label: l("Our own delivery"), requires: [DELIVERIES] };

/** An order's columns only Deliveries' answers fill, by what each hears. Nobody types one. */
export const HEARS = {
  delivery_state: "state",
  delivery_stage: "stage",
  delivery_ended_at: "ended_at",
  delivery_note: "outcome",
  window_from: "window_from",
  window_to: "window_to",
  delivery_day: "run_day",
  again_on: "again_on",
} as const;
export const VAN_RECEIPT = "van_receipt";
export const HEARD = [...Object.keys(HEARS), VAN_RECEIPT];

/** Where a stop is, as Deliveries says it. */
export const DELIVERY_STATES: Record<string, string> = {
  waiting: "Not on a round yet",
  planned: "On a round",
  on_way: "On its way",
  in_doubt: "Being checked",
  delivered: "Delivered",
  failed: "Not delivered",
  withdrawn: "Taken back",
  cancelled: "Cancelled",
};
/** How far a stop is, the one figure to go by: a stop taken back while the van is out keeps its state, and says 0 here. */
export { STAGE };

/** Who and where: a person's, so each is personal, may be put right until the food is there, and is emptied some weeks later. */
export const ADDRESS = ["address_line1", "address_line2", "postcode", "town", "door_note"] as const;

/** On an order: the board asked that it goes on the next round by itself. */
export const NEXT_ROUND = "next_round";
/** On an order: the board says that what is to pay at the door has changed since the driver was told. */
export const DOOR_ASKED = "door_asked";

const into = (action: string) => ({ addOn: DELIVERIES, ledger: "stops", action });
/** A stop is made when the food is ready; given back when it is not ready after all, cancelled, or closed as not delivered. */
const handedOver = { post: { on: { to: ["ready"] } }, reverse: { on: { to: ["preparing", "cancelled", "not_collected"], from: ["ready", "on_way"] } } };
const byVan = { only: { column: "way", eq: "delivery" } };

/** What an order posts. */
export const VAN_ON_ORDERS = [
  { id: "van", needs: VAN_FEATURE, into: into("stop"), ...byVan, ...handedOver, map: { reference: "number", language: "language" }, receipt: VAN_RECEIPT, hears: HEARS },
  {
    id: "van-address",
    needs: VAN_FEATURE,
    into: into("address"),
    ...byVan,
    ...handedOver,
    // On its way too: a change is only said again while the order stands where this rule posts.
    post: { on: { to: ["ready", "on_way"] } },
    onChange: "repost",
    map: { name: "name", line1: "address_line1", line2: "address_line2", postcode: "postcode", town: "town", country: "country", phone: "phone", email: "email", note: "door_note", amount_open: "door_told", wanted_day: "deliver_on" },
  },
  /**
   * "Put it on the next round": asked in the same save that makes the food ready, by the board, and only of a Deliveries
   * that can. It fires on its own column and never on `ready`: a rule that names an action the add-on does not have yet
   * refuses the save it fires in, so an older Deliveries must never be asked by it.
   */
  {
    id: "van-next",
    needs: VAN_FEATURE,
    into: { addOn: DELIVERIES, ledger: "yard", action: "next" },
    ...byVan,
    post: { on: { column: NEXT_ROUND, in: [true] } },
    // Given back where the stop is, never at the column's "no": a new order says that too.
    reverse: handedOver.reverse,
    // `forget`: the order's address goes some weeks after it (`recordClasses`), so the stop's does too.
    map: { day: "deliver_on", by: "deliver_at", minutes: "way_minutes", forget: { value: true } },
  },
];
/** What an order's line posts: what to hand over. A line of an order that has no stop writes nothing. */
export const VAN_ON_LINES = [{ id: "van-line", needs: VAN_FEATURE, via: "order_id", into: into("line"), ...handedOver, map: { name: "name", quantity: "qty", note: "note" } }];
