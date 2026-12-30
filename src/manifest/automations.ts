/**
 * What Adminium does by itself for an order that goes with the kitchen's own
 * driver, by what Deliveries says of its stop:
 *
 *   - the driver set off for the door: the order is on its way;
 *   - it was handed over: the order is delivered, and how it was paid is
 *     written with it, where that is known (paid before, or only one way is
 *     taken at the door). Where cash and card are both taken, a person says
 *     which when the driver is back;
 *   - it could not be handed over: nothing. The board says so, and a person
 *     decides.
 *
 * And, each night, the address of an order that has been over for as many
 * days as the settings say is let go. The sale stays.
 */
import { ADDRESS, STAGE } from "./delivery.ts";
import { l } from "./labels.ts";

const node = (id: string, kind: string, title: string, more: Record<string, unknown> = {}) => ({ id, kind, title: l(title), ...more });
const is = (field: string, right: unknown) => ({ left: { field }, op: "is", right });

/** One way of paying, by the figure the order works out for itself (`orders.door_as`). */
const delivered = (as: number, key: string, name: string, paid: Record<string, string>) => ({
  key: `delivered-${key}`,
  name: l(name),
  description: l("Moves an order to Delivered when Deliveries says it was handed over, and writes down how it was paid."),
  enabled: true,
  trigger: {
    kind: "record",
    event: "updated",
    table: "orders",
    changedColumn: "delivery_stage",
    when: [is("delivery_stage", STAGE.delivered), is("door_as", as), { left: { field: "status" }, op: "is_not", right: "delivered" }],
  },
  graph: {
    version: 1,
    nodes: [
      node("t", "trigger", "Deliveries says the order was handed over"),
      node("done", "action", "Mark it delivered", { action: { kind: "record.update", values: { status: "delivered", ...paid } } }),
    ],
  },
});

/** An order over in one of these states for so many days has no more use for its address. */
const letGo = (state: string, since: string, name: string) => ({
  key: `address-${state.replace("_", "-")}`,
  name: l(name),
  description: l("Each night, the address of an order that is over is deleted once it was kept as long as the settings say. The order itself stays."),
  enabled: true,
  trigger: {
    kind: "schedule",
    schedule: { kind: "daily", time: "03:30" },
    forEach: {
      table: "orders",
      where: [
        { left: { field: "status" }, op: "is", right: state },
        { left: { field: "address_line1" }, op: "not_empty" },
        { left: { field: since }, op: "more_than_ago", right: { amount: 30, unit: "days", setting: { table: "settings", column: "address_days" } } },
      ],
      once: false,
    },
  },
  graph: {
    version: 1,
    nodes: [
      node("t", "trigger", "Each order that is over and still has its address"),
      node("open", "action", "Say that its address is let go", { action: { kind: "record.update", values: { address_let_go: "true" } } }),
      node("empty", "action", "Delete the address", { action: { kind: "record.update", values: Object.fromEntries(ADDRESS.map((column) => [column, ""])) } }),
    ],
  },
});

export const AUTOMATIONS = [
  {
    key: "set-off",
    name: l("The driver set off with an order: it is on its way"),
    description: l("Moves a ready order to On its way when Deliveries says the driver has set off for it."),
    enabled: true,
    trigger: { kind: "record", event: "updated", table: "orders", changedColumn: "delivery_stage", when: [is("delivery_stage", STAGE.onWay), is("status", "ready")] },
    graph: {
      version: 1,
      nodes: [node("t", "trigger", "The driver set off with a ready order"), node("way", "action", "Mark it on its way", { action: { kind: "record.update", values: { status: "on_way" } } })],
    },
  },
  delivered(1, "online", "An order paid online was handed over: it is delivered", { paid_method: "online" }),
  delivered(2, "gift-card", "An order paid by gift card was handed over: it is delivered", { paid_method: "gift_card" }),
  delivered(3, "rest-cash", "An order was handed over, the rest paid in cash: it is delivered", { paid_method: "mixed", rest_paid_by: "cash" }),
  delivered(4, "rest-card", "An order was handed over, the rest paid by card: it is delivered", { paid_method: "mixed", rest_paid_by: "card" }),
  delivered(5, "cash", "An order was handed over and paid in cash: it is delivered", { paid_method: "cash" }),
  delivered(6, "card", "An order was handed over and paid by card: it is delivered", { paid_method: "card" }),
  letGo("delivered", "picked_up_at", "The address of a delivered order is deleted"),
  letGo("cancelled", "cancelled_at", "The address of a cancelled order is deleted"),
  letGo("not_collected", "not_collected_at", "The address of an order not delivered is deleted"),
];
