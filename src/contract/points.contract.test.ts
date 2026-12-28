/**
 * POINTS, ON A BUILT ADMINIUM WITH OFFERS & GIFT CARDS.
 *
 * The program is the owner's, set in Offers, and the order page reads it
 * there; a manager's screens say whether that Offers keeps points at all, and
 * a cook's never do. A guest joins with a press of their own; a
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
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START } from "../demo/world.ts";
import { addOnHasTable, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "../testing/contract-harness.ts";
import { at, cents, helpers, key, refusal } from "../testing/contract-people.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const why = missing() ?? missingAddOn("offers");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_POINTS_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 300);

const TERMS = "Points are kept for 36 months. You can leave at any time.";

describe.skipIf(why !== null)(`points on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const h = helpers(() => stand, engine);
      // Whether the Offers this runs with takes the rate of an order.
      const rated = why === null && addOnHasTable("offers", "points_rate_changes");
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
        // Offers keeps points, though none are given: the row says so, whatever the switch, and a cook's screen writes nothing.
        await cook.door.carryPoints();
        expect(await h.rows("points_rules")).toEqual([]);
        await manager.door.carryPoints();
        expect((await h.rows("points_rules")).map((row) => [Number(row["points_on"]), Number(row["points_rated"] ?? 0), row["points_each"] ?? null])).toEqual([[1, rated ? 1 : 0, null]]);
        const guest = await stand.dinerOf();
        expect(await guest.pointsProgram()).toBeNull();
        const order = await h.place(guest, `early.${engine}@juniper-diners.dev`, "12:15");
        await h.walk(cook.door, order.id);
        await cook.door.handOff(order.id, "cash");
        expect([(await h.orderRow(order.id))["status"], await h.rows("offers_points_entries"), await h.rows("offers_points_members")]).toEqual(["picked_up", [], []]);
      }, 180_000);

      it("switched on by the owner, the order page reads the rules, and a cook never writes the app's copy of them", async () => {
        await h.program({ points_state: "on", points_by: "money", points_each: "2.00", points_from: "5.00", points_months: 36, points_terms: TERMS, points_terms_version: "1" });
        fiveOff = await h.add("offers_points_rewards", { name: "$5.00 off", points: 50, worth: "amount", value: "5.00", min_spend: "0" });
        await h.add("offers_points_rewards", { name: "Coffee at the till", points: 10, worth: "amount", value: "3.00", min_spend: "0", app: "pos" });
        await Promise.all([manager.door.carryPoints(), (await stand.kitchenAgain()).carryPoints()]);
        await manager.door.carryPoints();
        expect(await h.rows("points_rules")).toHaveLength(1);
        const program = (await (await stand.dinerOf()).pointsProgram())!;
        expect(program.rules).toEqual({ by: "money", each: 2, from: 5, months: 36, warnDays: 30, terms: TERMS });
        expect(program.rewards.map((one) => [one.name, one.points, one.here])).toEqual([["Coffee at the till", 10, false], ["$5.00 off", 50, true]]);
        // A changed rate is the order page's at once: it reads Offers itself, and waits for nobody's screen.
        await h.program({ points_each: "1.00" });
        expect((await (await stand.dinerOf()).pointsProgram())!.rules.each).toBe(1);
        const settings = (await h.rows("settings"))[0]!;
        expect((await cook.caller.patch(`${stand.data("settings")}/${String(settings.id)}`, { values: { venue_name: "Mine" } })).status).toBe(403);
        const rule = (await h.rows("points_rules"))[0]!;
        expect((await cook.caller.patch(`${stand.data("points_rules")}/${String(rule.id)}`, { values: { points_each: "100.00", points_on: 1 } })).status).toBe(403);
        expect((await cook.caller.post(stand.data("points_rules"), { values: { name: "mine", points_on: 1 } })).status).toBe(403);
        expect((await cook.caller.send("DELETE", `${stand.data("points_rules")}/${String(rule.id)}`)).status).toBe(403);
        await manager.door.carryPoints();
      }, 120_000);

      it("a guest who has not said yes is nobody's member, whatever they order", async () => {
        page = await h.signIn(ama);
        const order = await h.place(page, ama, "12:30");
        await h.walk(cook.door, order.id);
        await cook.door.handOff(order.id, "cash");
        expect([await h.balance(page), await cook.door.guestPoints(ama), await h.rows("offers_points_members")]).toEqual([null, null, []]);
      }, 120_000);

      it("an order brings the points it was placed at, though the owner changes the rate before it is picked up", async () => {
        const promised = `rate.${engine}@juniper-diners.dev`;
        const guest = await h.signIn(promised);
        await h.join(guest);
        const program = (await guest.pointsProgram())!;
        expect([program.rated, program.rules.each]).toEqual([rated, 1]);
        // As the page sends it: what it shows, beside the order.
        const shown = program.rated === true ? { points_by: program.rules.by, points_each: String(program.rules.each), points_from: String(program.rules.from) } : {};
        const order = await h.place(guest, promised, "11:30:tomorrow", { values: shown });
        // MySQL keeps whole seconds: the change is a while after the one order, and a while before the other.
        const later = () => new Promise((done) => setTimeout(done, 2_100));
        await later();
        await h.program({ points_each: "3.00" });
        await later();
        await h.walk(cook.door, order.id);
        await cook.door.handOff(order.id, "cash");
        // An Offers from before it takes the rate gives today's; neither stops the hand-over.
        expect([(await h.orderRow(order.id))["status"], await h.balance(guest)]).toEqual(["picked_up", rated ? 27 : 81]);
        // Placed after the change, it brings the new one; what a browser makes up counts for nothing.
        const next = await h.place(guest, promised, "11:45:tomorrow", { values: rated ? { points_by: "money", points_each: "500", points_from: "0" } : {} });
        await h.walk(cook.door, next.id);
        await cook.door.handOff(next.id, "cash");
        expect(await h.balance(guest)).toBe(rated ? 27 + 81 : 162);
        // …and cash handed back at the counter takes its part again: half of the total, half of the points.
        const total = Number((await h.orderRow(next.id))["total"]);
        await manager.door.giveBack(next.id, "cash", total.toFixed(2), "Cold", key());
        expect(await h.balance(guest)).toBe(rated ? 27 : 81);
        await h.program({ points_each: "1.00" });
      }, 180_000);

      let first: Row;
      it("joins with their own press, and a picked-up order brings a point for each unit of money, once", async () => {
        await h.join(page);
        expect(await h.balance(page)).toBe(0);
        expect((await h.rows("offers_points_members")).filter((one) => one["email"] === ama).map((one) => [one["email"], one["joined_in"], one["joined_by"], one["terms_version"]])).toEqual([[ama, "ordering", "customer", "1"]]);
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
        const member = (await h.rows("offers_points_members")).find((one) => one["email"] === ama)!;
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
        const member = (await h.rows("offers_points_members")).find((one) => one["email"] === ama)!;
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
        await (await h.doorOf(manager.caller)).carryPoints();
        expect([(await h.rows("points_rules"))[0]!["points_on"] ?? null, await again.guestPoints(ama)]).toEqual([null, null]);
        ok(await stand.staff.patch("/api/v1/add-ons/offers", { attachedTo: "ordering", enabled: true, publicAccess: true }));
        await (await h.doorOf(manager.caller)).carryPoints();
        expect((await (await stand.dinerOf()).pointsProgram())!.rules.each).toBe(1);
      }, 180_000);

      it("leaves with their own press: the points end, and the kitchen keeps none of it", async () => {
        const fresh = page;
        await h.act(fresh, { kind: "leave" });
        expect([await h.balance(fresh), await cook.door.guestPoints(ama)]).toEqual([null, null]);
        // They used a reward these days: an Offers that keeps such an address for a while marks the row as nobody's membership.
        expect((await h.rows("offers_points_members")).filter((one) => one["email"] === ama).map((one) => one["state"])).toEqual(rated ? ["left"] : []);
        await h.join(fresh);
        expect(await h.balance(fresh)).toBe(0);
      }, 120_000);
    });
  });
});

