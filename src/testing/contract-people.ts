/**
 * WHAT THE CONTRACTS DO ALL DAY, over one stand: rows read and written as the
 * owner, people who hold one of the app's roles and no other, a guest signed
 * in by the code in their email, an order placed and walked to the shelf, a
 * gift card sold at the desk, and the points program switched.
 *
 * Tests only; nothing that ships imports it.
 */
import { randomBytes } from "node:crypto";

import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import { AdminiumKitchen } from "../data/adminiumKitchen.ts";
import type { PointsAct } from "../data/points.ts";
import { ApiError, type OrderBody, type Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { addDays, instantOf, venueDay } from "../lib/venueTime.ts";
import { addOnHasTable, Caller, ok, until } from "./contract-harness.ts";
import type { Stand } from "./contract-stand.ts";

export const TODAY = venueDay(DEMO_START, DEMO_ZONE);
/** A moment of the kitchen's day: `12:45`, or `12:45:tomorrow`. */
export const at = (time: string) => new Date(instantOf(time.endsWith(":tomorrow") ? addDays(TODAY, 1) : TODAY, time.slice(0, 5), DEMO_ZONE)).toISOString();
export const cents = (value: unknown) => Number(value).toFixed(2);
export const key = () => randomBytes(18).toString("base64url");

export async function refusal(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("expected a refusal");
}

/** Whether only the rate changes, beside an Offers that keeps its rates. */
const rateAlone = (values: Record<string, unknown>): boolean => addOnHasTable("offers", "points_rate_changes") && Object.keys(values).every((column) => ["points_by", "points_each", "points_from"].includes(column));

/** What each test here does all day, over one stand. */
export function helpers(stand: () => Stand, engine: string) {
  const rows = (table: string): Promise<Row[]> => stand().rows(table);
  const orderRow = async (id: unknown): Promise<Row> => (await rows("orders")).find((order) => String(order.id) === String(id))!;
  const change = (table: string, id: unknown, values: Record<string, unknown>) => stand().staff.patch<{ data: Row }>(`${stand().data(table)}/${String(id)}`, { values });
  const add = async (table: string, values: Record<string, unknown>): Promise<Row> => ok(await stand().staff.post<{ data: Row }>(stand().data(table), { values }), 201).data;
  /** Offers' settings, as its Points page saves them: a changed rate is a row of its own where Offers keeps one (`points_rate_changes`). */
  const program = async (values: Record<string, unknown>) => {
    const now = (await rows("offers_settings"))[0]!;
    if (!rateAlone(values)) return void ok(await change("offers_settings", now.id, values));
    await add("offers_points_rate_changes", { settings_id: now.id, points_by: now["points_by"], points_each: now["points_each"], points_from: now["points_from"], ...values });
  };
  /** Somebody holding one of the app's roles and no other, at the kitchen's screens. */
  const staffed = async (pattern: RegExp, name: string): Promise<{ caller: Caller; door: AdminiumKitchen }> => {
    const roles = ok(await stand().staff.get<{ roles: { id: string; name: string }[] }>("/api/v1/roles")).roles;
    const role = roles.find((one) => pattern.test(one.name) && !/offers/i.test(one.name))!;
    const email = `${name}.points.${engine}@juniper-kitchen.dev`;
    const invited = ok(await stand().staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name, roleIds: [role.id] }), 201);
    const password = `${randomBytes(18).toString("base64url")}Aa1!`;
    ok(await new Caller(stand().server.base, { origin: stand().server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
    const caller = new Caller(stand().server.base, { origin: stand().server.base });
    await caller.signInToScreens(email, password);
    return { caller, door: await doorOf(caller) };
  };
  const doorOf = async (caller: Caller): Promise<AdminiumKitchen> => {
    const cfg = (await loadStaffConfig({ hosted: true, base: "/apps/ordering/staff/", pathname: null, fetch: caller.fetchAs() }))!;
    const transport = createSessionTransport({
      tableOfRef: cfg.tables,
      connectionId: cfg.connectionId ?? undefined,
      installId: cfg.installId,
      staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
      fetchImpl: caller.fetchAs(),
    });
    const door = new AdminiumKitchen(transport, cfg);
    await door.config();
    return door;
  };
  const signIn = async (email: string): Promise<AdminiumDiner> => {
    if (!(await rows("customers")).some((one) => one["email"] === email)) await add("customers", { email, name: "Ama" });
    const diner = await stand().dinerOf();
    const before = await stand().mailCount();
    await diner.requestSignIn(email, "en-US");
    // The one with a code: an email about their order may come in between.
    const code = await until(async () => (await stand().mailsTo(email, before, 1)).map((mail) => /\b(\d{6})\b/.exec(mail.text)?.[1]).find((found) => found !== undefined), "the sign-in code");
    await diner.verifyCode(email, code);
    return diner;
  };
  /** Two Margheritas, $27.00 before tax, from the order page. */
  const body = async (diner: AdminiumDiner, email: string, time: string, more: { codes?: string[]; card?: string; values?: Record<string, unknown> } = {}): Promise<OrderBody> => {
    const dish = (await diner.menu()).items.find((one) => one["name"] === "Margherita")!.id;
    return {
      values: { name: "Ama", email, language: "en-US", pickup_at: at(time), ...more.values },
      children: {
        order_items: [{ values: { menu_item_id: dish, qty: 2 } }],
        ...(more.codes === undefined ? {} : { order_codes: more.codes.map((typed) => ({ values: { typed } })) }),
        ...(more.card === undefined ? {} : { payments: [{ values: { card_code: more.card } }] }),
      },
    };
  };
  const place = async (diner: AdminiumDiner, email: string, time: string, more: { codes?: string[]; card?: string; values?: Record<string, unknown> } = {}): Promise<Row> => {
    const order = await body(diner, email, time, more);
    const quote = await diner.quote(order);
    return (await diner.place({ ...order, expect: { total: cents(quote.data["total"]) } }, key())).data;
  };
  const walk = async (door: AdminiumKitchen, id: Row["id"], brought = false) => {
    for (const [from, to] of [["placed", "confirmed"], ["confirmed", "preparing"], ["preparing", "ready"]] as const) await door.move(id, from, to, brought);
  };
  const act = (diner: AdminiumDiner, what: PointsAct, clientKey = key()) => diner.pointsAct(what, clientKey);
  const join = (diner: AdminiumDiner) => act(diner, { kind: "join", name: "Ama", language: "en-US" });
  const mine = async (diner: AdminiumDiner) => diner.myPoints((await diner.pointsProgram())!, DEMO_START);
  const balance = async (diner: AdminiumDiner) => (await mine(diner)).member?.balance ?? null;
  /** A gift card with value on it, sold at the desk. */
  const cardWith = async (amount: string): Promise<string> => {
    const schema = ok(await stand().staff.get<{ model: { relations: { id: string; from: { tableId: string; columns: string[] } }[] } }>(`/api/v1/connections/${stand().connectionId}/schema`));
    const actions = schema.model.relations.find((relation) => relation.from.tableId === stand().ids["offers_card_actions"] && relation.from.columns.join() === "card_id")!.id;
    const made = ok(await stand().staff.post<{ data: Row }>(stand().data("offers_gift_cards"), { values: { kind: "card" }, children: { [actions]: [{ values: { action: "issue", amount, reason: "Sold at the desk", paid_by: "cash" } }] } }), 201).data;
    return String(ok(await stand().staff.get<{ data: Row }>(`${stand().data("offers_gift_cards")}/${String(made.id)}`)).data["code"]);
  };
  return { rows, orderRow, change, add, program, staffed, doorOf, signIn, body, place, walk, act, join, mine, balance, cardWith };
}
