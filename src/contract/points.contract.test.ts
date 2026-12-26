/**
 * POINTS, ON A BUILT ADMINIUM WITH OFFERS & GIFT CARDS.
 *
 * The program is the owner's, set in Offers. The kitchen's screens carry its
 * rules over for the order page; a guest joins with a press of their own; a
 * picked-up order brings points for what its dishes came to, a refund takes
 * back its part and a second one only what it adds. On the order page the
 * guest swaps, undoes and leaves, with nobody's session but their own. Asked
 * as each of them: the guest, a cook, a manager and the owner, on SQLite,
 * Postgres and MySQL.
 *
 * Then Offers switched off and on again: an order with nothing of it is taken
 * and picked up all the while. (An Offers from before it kept points, met on
 * the way from an earlier version: `update.contract.test.ts`.)
 */
import { randomBytes } from "node:crypto";

import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import { AdminiumKitchen } from "../data/adminiumKitchen.ts";
import type { PointsAct } from "../data/points.ts";
import { ApiError, type OrderBody, type Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { instantOf, venueDay } from "../lib/venueTime.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "../testing/contract-harness.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const why = missing() ?? missingAddOn("offers");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_POINTS_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 300);

const TODAY = venueDay(DEMO_START, DEMO_ZONE);
const at = (time: string) => new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString();
const cents = (value: unknown) => Number(value).toFixed(2);
const key = () => randomBytes(18).toString("base64url");
const TERMS = "Points are kept for 36 months. You can leave at any time.";

async function refusal(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("expected a refusal");
}

/** What each test here does all day, over one stand. */
function helpers(stand: () => Stand, engine: string) {
  const rows = (table: string): Promise<Row[]> => stand().rows(table);
  const orderRow = async (id: unknown): Promise<Row> => (await rows("orders")).find((order) => String(order.id) === String(id))!;
  const change = (table: string, id: unknown, values: Record<string, unknown>) => stand().staff.patch<{ data: Row }>(`${stand().data(table)}/${String(id)}`, { values });
  const add = async (table: string, values: Record<string, unknown>): Promise<Row> => ok(await stand().staff.post<{ data: Row }>(stand().data(table), { values }), 201).data;
  const program = async (values: Record<string, unknown>) => ok(await change("offers_settings", (await rows("offers_settings"))[0]!.id, values));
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
    await diner.verifyCode(email, /\b(\d{6})\b/.exec((await stand().mailTo(email, before)).text)?.[1] ?? "");
    return diner;
  };
  /** Two Margheritas, $27.00 before tax, from the order page. */
  const body = async (diner: AdminiumDiner, email: string, time: string, more: { codes?: string[]; card?: string } = {}): Promise<OrderBody> => {
    const dish = (await diner.menu()).items.find((one) => one["name"] === "Margherita")!.id;
    return {
      values: { name: "Ama", email, language: "en-US", pickup_at: at(time) },
      children: {
        order_items: [{ values: { menu_item_id: dish, qty: 2 } }],
        ...(more.codes === undefined ? {} : { order_codes: more.codes.map((typed) => ({ values: { typed } })) }),
        ...(more.card === undefined ? {} : { payments: [{ values: { card_code: more.card } }] }),
      },
    };
  };
  const place = async (diner: AdminiumDiner, email: string, time: string, more: { codes?: string[]; card?: string } = {}): Promise<Row> => {
    const order = await body(diner, email, time, more);
    const quote = await diner.quote(order);
    return (await diner.place({ ...order, expect: { total: cents(quote.data["total"]) } }, key())).data;
  };
  const walk = async (door: AdminiumKitchen, id: Row["id"]) => {
    for (const [from, to] of [["placed", "confirmed"], ["confirmed", "preparing"], ["preparing", "ready"]] as const) await door.move(id, from, to);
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

describe.skipIf(why !== null)(`points on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const h = helpers(() => stand, engine);
      const ama = `ama.points.${engine}@juniper-diners.dev`;
      let cook: Awaited<ReturnType<typeof h.staffed>>;
      let manager: Awaited<ReturnType<typeof h.staffed>>;
      let page: AdminiumDiner;
      let fiveOff: Row;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_points_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { addOns: ["offers"] });
        await stand.server.setClock(DEMO_START - 30_000);
        cook = await h.staffed(/kitchen/i, "cook");
        manager = await h.staffed(/manager/i, "manager");
      }, 400_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("while points are off, nobody hears of them, and an order goes its way", async () => {
        await cook.door.carryPoints();
        const guest = await stand.dinerOf();
        expect(await guest.pointsProgram()).toBeNull();
        const order = await h.place(guest, `early.${engine}@juniper-diners.dev`, "12:15");
        await h.walk(cook.door, order.id);
        await cook.door.handOff(order.id, "cash");
        expect([(await h.orderRow(order.id))["status"], await h.rows("offers_points_entries"), await h.rows("offers_points_members")]).toEqual(["picked_up", [], []]);
      }, 180_000);

      it("switched on by the owner, the kitchen's screen carries the rules over once, whoever stands at it", async () => {
        await h.program({ points_state: "on", points_by: "money", points_each: "2.00", points_from: "5.00", points_months: 36, points_terms: TERMS, points_terms_version: "1" });
        fiveOff = await h.add("offers_points_rewards", { name: "$5.00 off", points: 50, worth: "amount", value: "5.00", min_spend: "0" });
        await h.add("offers_points_rewards", { name: "Coffee at the till", points: 10, worth: "amount", value: "3.00", min_spend: "0", app: "pos" });
        await Promise.all([cook.door.carryPoints(), manager.door.carryPoints()]);
        await manager.door.carryPoints();
        expect(await h.rows("points_rules")).toHaveLength(1);
        const program = (await (await stand.dinerOf()).pointsProgram())!;
        expect(program.rules).toEqual({ by: "money", each: 2, from: 5, months: 36, warnDays: 30, terms: TERMS });
        expect(program.rewards.map((one) => [one.name, one.points, one.here])).toEqual([["Coffee at the till", 10, false], ["$5.00 off", 50, true]]);
        // A changed rule is carried over by the next look, and the cook's own right goes no further than that row.
        await h.program({ points_each: "1.00" });
        await cook.door.carryPoints();
        expect((await (await stand.dinerOf()).pointsProgram())!.rules.each).toBe(1);
        const settings = (await h.rows("settings"))[0]!;
        expect((await cook.caller.patch(`${stand.data("settings")}/${String(settings.id)}`, { values: { venue_name: "Mine" } })).status).toBe(403);
        const rule = (await h.rows("points_rules"))[0]!;
        expect((await cook.caller.send("DELETE", `${stand.data("points_rules")}/${String(rule.id)}`)).status).toBe(403);
      }, 120_000);

      it("a guest who has not said yes is nobody's member, whatever they order", async () => {
        page = await h.signIn(ama);
        const order = await h.place(page, ama, "12:30");
        await h.walk(cook.door, order.id);
        await cook.door.handOff(order.id, "cash");
        expect([await h.balance(page), await cook.door.guestPoints(ama), await h.rows("offers_points_members")]).toEqual([null, null, []]);
      }, 120_000);

      let first: Row;
      it("joins with their own press, and a picked-up order brings a point for each unit of money, once", async () => {
        await h.join(page);
        expect(await h.balance(page)).toBe(0);
        expect((await h.rows("offers_points_members")).map((one) => [one["email"], one["joined_in"], one["joined_by"], one["terms_version"]])).toEqual([[ama, "ordering", "customer", "1"]]);
        // Typed in capitals, it is the same guest.
        first = await h.place(page, ama.toUpperCase(), "12:45", { card: await h.cardWith("60.00") });
        await h.walk(cook.door, first.id);
        expect(await h.balance(page)).toBe(0);
        await cook.door.handOff(first.id, "gift_card");
        expect(await h.balance(page)).toBe(27);
        const seen = await h.mine(page);
        expect(seen.entries.map((one) => [one.kind, one.points, one.label, one.app])).toEqual([["earn", 27, String(first["number"]), "ordering"]]);
        expect(seen.months.map((one) => one.points)).toEqual([27]);
      }, 120_000);

      it("the cook and the manager see them beside the order; the cook changes none", async () => {
        for (const who of [cook, manager]) expect(await who.door.guestPoints(ama)).toEqual({ name: "Ama", balance: 27, level: null });
        expect(await cook.door.guestPoints(`nobody.${engine}@juniper-diners.dev`)).toBeNull();
        const member = (await h.rows("offers_points_members"))[0]!;
        expect((await cook.caller.patch(`${stand.data("offers_points_members")}/${String(member.id)}`, { values: { balance: 900 } })).status).toBe(403);
        expect((await cook.caller.post(stand.data("offers_points_adjustments"), { values: { member_id: member.id, points: 900, reason: "x" } })).status).toBe(403);
      }, 60_000);

      it("a hand-over taken back takes its points back, and handed over again it brings them again", async () => {
        await manager.door.move(first.id, "picked_up", "ready");
        expect(await h.balance(page)).toBe(0);
        await cook.door.handOff(first.id, "gift_card");
        expect(await h.balance(page)).toBe(27);
      }, 60_000);

      it("a part refund takes back its part, a second one only what it adds, and all of it all", async () => {
        // $29.23 with tax for $27.00 of dishes.
        const payment = (await h.rows("payments")).find((one) => String(one["order_id"]) === String(first.id))!;
        const back = async (amount: string) => ok(await manager.caller.post(stand.data("payment_refunds"), { values: { payment_id: payment.id, order_id: first.id, amount, reason: "Cold", client_key: key() } }), 201);
        await back("10.00");
        const afterOne = (await h.balance(page))!;
        // 27.00 less its share of $10.00 is $17.76: 17 points stand.
        expect(afterOne).toBe(17);
        await back("10.00");
        // Both together: $20.00 of $29.23, so $8.53 stands, 8 points.
        expect(await h.balance(page)).toBe(8);
        await back("9.23");
        expect(await h.balance(page)).toBe(0);
        const entries = (await h.mine(page)).entries.filter((one) => one.kind === "return").map((one) => one.points);
        expect(entries.reduce((sum, one) => sum + one, 0)).toBe(-27 - (entries.length > 3 ? 27 : 0));
      }, 60_000);

      it("a phone order with no address brings nobody anything, and is handed over all the same", async () => {
        const entries = (await h.rows("offers_points_entries")).length;
        const dish = (await h.rows("menu_items")).find((one) => one["name"] === "Margherita")!;
        const order = (await cook.door.phoneOrder({ values: { name: "Phone Guest", phone: "(555) 010-2030", pickup_at: at("15:00") }, children: { order_items: [{ values: { menu_item_id: dish.id, qty: 1 } }] } }, key())).data;
        await h.walk(cook.door, order.id);
        await cook.door.handOff(order.id, "cash");
        expect([(await h.orderRow(order.id))["status"], (await h.rows("offers_points_entries")).length]).toEqual(["picked_up", entries]);
      }, 60_000);

      it("swaps for a reward, never beyond the balance and never twice for one press; undone, the points are back", async () => {
        const member = (await h.rows("offers_points_members"))[0]!;
        await h.add("offers_points_adjustments", { member_id: member.id, points: 120, reason: "A present" });
        const before = (await h.balance(page))!;
        expect(before).toBe(120);
        const press = key();
        await h.act(page, { kind: "swap", reward: String(fiveOff.id) }, press);
        // The same press sent again: whatever it answers, it counted once.
        await h.act(page, { kind: "swap", reward: String(fiveOff.id) }, press).catch(() => undefined);
        const one = await h.mine(page);
        expect([one.member!.balance, one.held.map((held) => [held.name, held.points, held.here])]).toEqual([70, [["$5.00 off", 50, true]]]);
        await h.act(page, { kind: "undo", voucher: one.held[0]!.id });
        expect([await h.balance(page), (await h.mine(page)).held]).toEqual([120, []]);
        for (let i = 0; i < 2; i += 1) await h.act(page, { kind: "swap", reward: String(fiveOff.id) });
        const early = await refusal(h.act(page, { kind: "swap", reward: String(fiveOff.id) }));
        expect([early.status, await h.balance(page)]).toEqual([409, 20]);
      }, 60_000);

      it("a reward goes on an order as the guest's own, comes back when it is cancelled, and is nobody else's", async () => {
        const [reward] = (await h.mine(page)).held;
        const typed = `held:${reward!.id}`;
        const other = await stand.dinerOf();
        expect((await refusal(other.quote(await h.body(other, `eve.${engine}@juniper-diners.dev`, "13:15", { codes: [typed] })))).code).toBe("PUBLIC_WRITE_REFUSED");
        const order = await h.body(page, ama, "13:15", { codes: [typed] });
        const quote = await page.quote(order);
        expect([cents(quote.data["net"]), (quote.applied ?? []).map((one) => [one.name, one.kind, cents(one.amount), one.typed])]).toEqual(["22.00", [["Voucher · $5.00 off", "voucher", "5.00", true]]]);
        const made = (await page.place({ ...order, expect: { total: cents(quote.data["total"]) } }, key())).data;
        expect((await h.mine(page)).held).toHaveLength(1);
        await page.cancelMine(made.id);
        expect((await h.mine(page)).held).toHaveLength(2);
        const again = await h.place(page, ama, "13:30", { codes: [typed] });
        await h.walk(cook.door, again.id);
        await cook.door.handOff(again.id, "cash");
        // Points for what was paid of the dishes, and a used reward is undone no more.
        expect(await h.balance(page)).toBe(42);
        expect((await refusal(h.act(page, { kind: "undo", voucher: reward!.id }))).status).toBeGreaterThanOrEqual(400);
        expect(await h.balance(page)).toBe(42);
      }, 120_000);

      it("Offers switched off: an order with nothing of it is taken and handed over, a code, a card and a reward are refused by name", async () => {
        const waits = await h.place(page, ama, "13:45");
        ok(await stand.staff.patch("/api/v1/add-ons/offers", { attachedTo: "ordering", enabled: false }));
        const guest = await stand.dinerOf();
        const plain = await h.place(guest, `off.${engine}@juniper-diners.dev`, "14:00");
        expect(cents(plain["total"])).toBe("29.23");
        await h.walk(cook.door, waits.id);
        await cook.door.handOff(waits.id, "cash");
        expect((await h.orderRow(waits.id))["status"]).toBe("picked_up");
        const coded = await h.body(guest, `off.${engine}@juniper-diners.dev`, "14:00", { codes: ["WELCOME10"] });
        const said = await refusal(guest.place({ ...coded, expect: { total: "29.23" } }, key()));
        expect([said.status, said.params["reason"] ?? null, said.params["child"] ?? said.params["column"] ?? null], JSON.stringify([said.code, said.params])).toEqual([400, "add-on-off", "order_codes"]);
        // Nobody hears of points, and the row that says they are on is put right by the next look.
        expect(await guest.pointsProgram()).toBeNull();
        const again = await h.doorOf(cook.caller);
        await again.carryPoints();
        expect([(await h.rows("points_rules"))[0]!["points_on"] ?? null, await again.guestPoints(ama)]).toEqual([null, null]);
        ok(await stand.staff.patch("/api/v1/add-ons/offers", { attachedTo: "ordering", enabled: true, publicAccess: true }));
        await (await h.doorOf(cook.caller)).carryPoints();
        expect((await (await stand.dinerOf()).pointsProgram())!.rules.each).toBe(1);
      }, 180_000);

      it("leaves with their own press: the points end, and the kitchen keeps none of it", async () => {
        const fresh = page;
        await h.act(fresh, { kind: "leave" });
        expect([await h.balance(fresh), await cook.door.guestPoints(ama)]).toEqual([null, null]);
        expect((await h.rows("offers_points_members")).filter((one) => one["email"] === ama)).toEqual([]);
        await h.join(fresh);
        expect(await h.balance(fresh)).toBe(0);
      }, 120_000);
    });
  });
});

