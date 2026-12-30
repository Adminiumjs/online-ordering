/**
 * THE KITCHEN'S OWN VANS, FOR THE CONTRACTS: the office and the driver of
 * Deliveries signed in as themselves, a round let out, and what an order says
 * once it heard of its stop. Tests only.
 */
import { randomBytes } from "node:crypto";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START } from "../demo/world.ts";
import { HEARD } from "../manifest/delivery.ts";
import { Caller, ok } from "./contract-harness.ts";
import { at, cents, helpers, key, TODAY } from "./contract-people.ts";
import type { Stand } from "./contract-stand.ts";

const MINUTE = 60_000;
export const ADDRESS_OF = { address_line1: "48 Cedar Street", address_line2: "2nd floor", postcode: "92501", town: "Riverside", door_note: "Side door" };

export function vans(stand: () => Stand, engine: string) {
  const h = helpers(stand, engine);
  let rounds = 0;
  /** The kitchen's clock, as the server keeps it. */
  const now = async () => stand().now();
  const iso = (ms: number) => new Date(ms).toISOString();

  /** Somebody who holds one of Deliveries' roles and no other. */
  const hire = async (role: RegExp, who: string): Promise<{ caller: Caller; id: string }> => {
    const roles = ok(await stand().staff.get<{ roles: { id: string; name: string }[] }>("/api/v1/roles")).roles;
    const found = roles.find((one) => role.test(one.name));
    if (found === undefined) throw new Error(`no role ${String(role)} among ${roles.map((one) => one.name).join(", ")}`);
    const email = `${who}.vans.${engine}@juniper-kitchen.dev`;
    const invited = ok(await stand().staff.post<{ user: { id: string }; invite: { token: string } }>("/api/v1/users", { email, name: who, roleIds: [found.id] }), 201);
    const password = `${randomBytes(18).toString("base64url")}Aa1!`;
    ok(await new Caller(stand().server.base, { origin: stand().server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
    const caller = new Caller(stand().server.base, { origin: stand().server.base });
    await caller.signIn(email, password);
    return { caller, id: invited.user.id };
  };
  const make = async (who: Caller, ref: string, values: Record<string, unknown>): Promise<Row> => {
    const reply = await who.post<{ data: Row }>(stand().data(ref), { values });
    if (reply.status > 201) throw new Error(`create ${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
    return reply.body.data;
  };
  const set = async (who: Caller, ref: string, id: unknown, values: Record<string, unknown>): Promise<Row> => {
    const reply = await who.patch<{ data: Row }>(`${stand().data(ref)}/${String(id)}`, { values });
    if (reply.status !== 200) throw new Error(`change ${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
    return reply.body.data;
  };

  const areaNamed = async (name: string): Promise<Row> => (await stand().rows("delivery_areas")).find((row) => row["name"] === name)!;
  /** The values of a delivery whose food is ready at `time`. */
  const door = async (time: string, area = "Riverside", more: Record<string, unknown> = {}): Promise<Record<string, unknown>> => {
    const row = await areaNamed(area);
    return { area_id: row.id, deliver_at: iso(Date.parse(at(time)) + Number(row["minutes"]) * MINUTE), phone: "(555) 014-7710", ...ADDRESS_OF, ...more };
  };
  /** Two Margheritas to the door, as the order page sends them. */
  const placeDelivery = async (page: AdminiumDiner, email: string, time: string, more: { card?: string; area?: string; values?: Record<string, unknown>; way?: { payNow?: true; paidFirst?: true } } = {}): Promise<Row> => {
    const order = await h.body(page, email, time, { values: await door(time, more.area, more.values), ...(more.card === undefined ? {} : { card: more.card }) });
    const { address_line1: _1, address_line2: _2, postcode: _3, town: _4, door_note: _5, phone: _6, name: _7, email: _8, ...priced } = order.values as Record<string, unknown>;
    const quote = await page.quote({ ...order, values: priced as typeof order.values }, { deliver: true, ...more.way });
    return (await page.place({ ...order, expect: { total: cents(quote.data["total"]) } }, key(), { deliver: true, ...more.way })).data;
  };
  const stopsOf = async (order: Row): Promise<Row[]> =>
    (await stand().rows("deliveries_stops")).filter((stop) => String(stop["source_row"]) === String(order.id)).sort((a, b) => Number(a.id) - Number(b.id));
  /** Waits until the order says so (answers come by way of Adminium's queue), and says what it said last when it never does. */
  const heard = async (order: Row, what: string, is: (row: Row) => boolean, ms = 90_000): Promise<Row> => {
    const deadline = Date.now() + ms;
    for (;;) {
      const row = await h.orderRow(order.id);
      if (is(row)) return row;
      if (Date.now() > deadline) throw new Error(`never: ${what}; the order says ${JSON.stringify(Object.fromEntries(["number", "status", "door_as", "paid_method", ...HEARD].map((ref) => [ref, row[ref]])))}`);
      await new Promise((done) => setTimeout(done, 400));
    }
  };
  const stage = (n: number) => (row: Row) => row["delivery_stage"] !== null && row["delivery_stage"] !== undefined && Number(row["delivery_stage"]) === n;

  /** The office puts stops on a round of the driver's, the driver takes it out. */
  const letOut = async (planner: Caller, driver: { caller: Caller; id: string }, stops: Row[]): Promise<Row> => {
    rounds += 1;
    const from = await now();
    const vehicle = await make(planner, "deliveries_vehicles", { name: `Van ${String(rounds)}`, plate: `JK ${String(100 + rounds)}` });
    const run = await make(planner, "deliveries_runs", { day: TODAY, vehicle_id: vehicle.id, driver_id: driver.id, starts_at: iso(from), ends_at: iso(from + 60 * MINUTE) });
    for (const [i, stop] of stops.entries()) await set(planner, "deliveries_stops", stop.id, { run_id: run.id, position: i + 1, state: "planned" });
    await set(planner, "deliveries_runs", run.id, { state: "ready" });
    return set(driver.caller, "deliveries_runs", run.id, { state: "out", left_said_at: iso(await now()) });
  };
  const home = async (planner: Caller, driver: { caller: Caller }, run: Row): Promise<void> => {
    await set(driver.caller, "deliveries_runs", run.id, { state: "done", back_said_at: iso(await now()) });
    await set(planner, "deliveries_runs", run.id, { state: "closed", driver_id: null });
  };
  const setOff = async (driver: Caller, stop: Row) => set(driver, "deliveries_stops", stop.id, { state: "on_way", on_way_said_at: iso(await now()) });
  const handOver = async (driver: Caller, stop: Row, kind = "door") => make(driver, "deliveries_handovers", { stop_id: stop.id, said_at: iso(await now()), by_customer: kind === "door", kind, ...(kind === "neighbour" ? { to_name: "Karl next door" } : {}) });
  const notThere = async (driver: Caller, stop: Row, code = "nobody_there") => {
    const reason = (await stand().rows("deliveries_fail_reasons")).find((row) => row["code"] === code)!;
    return make(driver, "deliveries_tries", { stop_id: stop.id, reason_id: reason.id, said_at: iso(await now()) });
  };
  return { ...h, hire, make, set, areaNamed, door, placeDelivery, stopsOf, heard, stage, letOut, home, setOff, handOver, notThere, now, iso, startedAt: DEMO_START };
}
