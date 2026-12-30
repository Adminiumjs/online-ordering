/**
 * NO MORE GOES BACK THAN WAS PAID, ON A BUILT ADMINIUM.
 *
 * An order paid online, and money of it given back by a manager: in cash, to a
 * card, or online. Never more than that payment paid less what already went
 * back, whichever way and however many ask at once: Adminium's word, asked over
 * the data address, not the screen's. A refund the payment service never sent
 * counts as not given back. On SQLite, Postgres and MySQL.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START } from "../demo/world.ts";
import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { cents, helpers, key } from "../testing/contract-people.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const why = missing() ?? missingAddOn("offers");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_REFUND_LIMIT_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 390);

describe.skipIf(why !== null)(`no more goes back than was paid${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const h = helpers(() => stand, engine);
      /** A new diner for every second order: one person has only so many open at once, and may sign in only so often. */
      let orders = 0;
      let diner: [AdminiumDiner, string];
      const someone = async (): Promise<[AdminiumDiner, string]> => {
        const email = `limit.${String(orders)}.${engine}@juniper-diners.dev`;
        if (orders % 2 === 0) diner = [await h.signIn(email), email];
        orders += 1;
        return diner;
      };
      let manager: Awaited<ReturnType<typeof h.staffed>>;

      /** An order of 32.40 paid online (the workspace's admin stands in for the service). */
      const paidOnline = async (time: string): Promise<{ order: Row; payment: Row }> => {
        const order = await h.place(...(await someone()), time);
        const payment = ok(await stand.staff.post<{ data: Row }>(stand.data("payments"), { values: { order_id: order.id, method: "online", amount: "32.40", provider: "Stripe" } }), 201).data;
        return { order, payment };
      };
      const back = (payment: Row, method: string | null, amount: string) =>
        manager.caller.post<{ data: Row }>(stand.data("payment_refunds"), { values: { payment_id: payment.id, order_id: payment["order_id"], ...(method === null ? {} : { method }), amount, reason: "Cold", client_key: key() } });
      const now = async (payment: Row) => (await stand.rows("payments")).find((one) => one.id === payment.id)!;
      const said = (reply: { status: number; code?: unknown }) => (reply.status === 201 ? "201" : `${String(reply.status)} ${String(reply.code)}`);

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_limit_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { addOns: ["offers"] });
        await stand.server.setClock(DEMO_START - 30_000);
        ok(await h.change("settings", (await h.rows("settings"))[0]!.id, { tax_rate: "20" }));
        manager = await h.staffed(/manager/i, "Mo");
      }, 400_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      for (const [method, time] of [["cash", "12:15"], ["card", "12:30"]] as const)
        it(`given back by ${method}: not a cent more than was paid, in one or in parts`, async () => {
          const { order, payment } = await paidOnline(time);
          const replies = [];
          for (const amount of ["500.00", "32.41", "10.00", "22.41", "22.40", "0.01"]) replies.push(said(await back(payment, method, amount)));
          expect(replies).toEqual(["409 BALANCE_EXCEEDED", "409 BALANCE_EXCEEDED", "201", "409 BALANCE_EXCEEDED", "201", "409 BALANCE_EXCEEDED"]);
          const left = await now(payment);
          expect([cents(left["returned"]), cents(left["kept"]), cents((await h.orderRow(order.id))["paid"] ?? 0)]).toEqual(["32.40", "0.00", "0.00"]);
        }, 240_000);

      it("three ask at once for all of it: one gets it", async () => {
        const { payment } = await paidOnline("12:45");
        const replies = await Promise.all([0, 1, 2].map(() => back(payment, "cash", "32.40")));
        expect(replies.map(said).sort()).toEqual(["201", "409 BALANCE_EXCEEDED", "409 BALANCE_EXCEEDED"]);
        expect(cents((await now(payment))["kept"])).toBe("0.00");
      }, 240_000);

      it("online: more than is left is refused before it is sent; one the service never sent is not given back", async () => {
        const { payment } = await paidOnline("13:30");
        expect(said(await back(payment, "online", "32.41"))).toBe("409 BALANCE_EXCEEDED");
        // No service took this payment, so Adminium stamps its refund not sent.
        const asked = await back(payment, "online", "32.40");
        expect(said(asked)).toBe("201");
        await until(async () => (await stand.rows("payment_refunds")).find((one) => one.id === asked.body.data.id && one["refund_state"] === "not-sent"), "the refund's stamp", 60_000);
        expect(cents((await now(payment))["kept"])).toBe("32.40");
        // So all of it may still go back by hand, once.
        expect([said(await back(payment, "cash", "32.40")), said(await back(payment, "cash", "0.01"))]).toEqual(["201", "409 BALANCE_EXCEEDED"]);
      }, 240_000);

      it("a gift card gets back what it paid, once", async () => {
        const order = await h.place(...(await someone()), "13:15", { card: await h.cardWith("60.00") });
        const payment = (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(order.id))!;
        const replies = [];
        for (const amount of ["32.41", "32.40", "0.01"]) replies.push((await back(payment, null, amount)).status);
        expect(replies).toEqual([409, 201, 409]);
        // …and not in cash instead, once the card has it.
        expect((await back(payment, "cash", "1.00")).status).toBe(409);
      }, 240_000);
    });
  });
});
