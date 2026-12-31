/**
 * MONEY GIVEN BACK BEFORE THE FOOD IS HANDED OVER IS NOT ASKED FOR AGAIN.
 *
 * A dish runs out while an order cooks, and the kitchen gives back what was
 * paid for it. Then the order costs that much less: at the hand-over, on the
 * order page, on the receipt and in the business's books alike.
 *
 *   from before  a kitchen on 0.3.14, with orders that carry such a
 *                refund: one picked up, where the counter wrote down that it
 *                took the money again, one still cooking, one on the shelf.
 *                The update leaves the first as it is and names it, and the
 *                others come out right;
 *   each way     paid online, by gift card, by gift card and cash; one refund
 *                or two, more than was still open, all of it; a refund the
 *                service never sent, one made at the service itself; a second
 *                gift card after one; a hand-over taken back; a cancel; and a
 *                refund after the hand-over, as it was;
 *   the books    connected in Adminium, they hold those days as they are
 *                written down here by hand, sale, tax and every way of paying,
 *                and its own comparison finds nothing apart.
 *
 * On SQLite, Postgres and MySQL. It needs the published 0.3.14
 * (`CONTRACT_MONEY_FROM`) and the add-ons' checkout.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { addDays, instantOf } from "../lib/venueTime.ts";
import { appBundle, ENGINES, missing, missingAddOn, MONEY_FROM, moneyFromMissing, ok, PORTS_PER_ENGINE, releasedBundle, until, writePast, type Engine } from "../testing/contract-harness.ts";
import { cents, helpers, key, refusal, TODAY } from "../testing/contract-people.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const why = missing() ?? moneyFromMissing() ?? missingAddOn("offers") ?? missingAddOn("invoices");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_GIVEN_BACK_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 420);
/** Two Margheritas with their tax at 20 %, in cents. */
const TOTAL = 3240;
/** …and without it: what the receipt says under its dishes, whatever went back. */
const DISHES = 2700;
const n = (value: unknown) => Math.round(Number(value ?? 0) * 100);
/** The tax inside a sum at 20 % on top, in cents. */
const taxIn = (sum: number) => Math.round(sum / 6);
const dayAt = (nth: number) => addDays(TODAY, nth);
/** A day by hand: what was sold and its tax, and the money by its way. */
type Day = Record<string, number>;
const bare = (day: Day): Day => Object.fromEntries(Object.entries(day).filter(([, sum]) => sum !== 0).sort());

describe.skipIf(why !== null)(`money given back before the pickup${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const port = PORT_BASE + index * PORTS_PER_ENGINE;
      const database = `oo_given_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`;
      let stand: Stand;
      const h = helpers(() => stand, engine);
      let page: AdminiumDiner;
      let who = "";
      let manager: Awaited<ReturnType<typeof h.staffed>>;
      let cook: Awaited<ReturnType<typeof h.staffed>>;
      const o: Record<string, Row> = {};
      let today = 0;
      const days: Record<string, Day> = {};
      const book = (what: string, sum: number) => {
        const day = (days[dayAt(today)] ??= {});
        day[what] = (day[what] ?? 0) + sum;
      };
      const sold = (sum: number, tax = taxIn(sum)) => (book("sold", sum), book("tax", tax));
      const moved = (nth: number, time = "11:40") => ((today = nth), stand.server.setClock(instantOf(dayAt(nth), time, DEMO_ZONE)));
      /** MySQL keeps whole seconds; in a kitchen a refund and a hand-over are minutes apart. */
      const later = () => new Promise((next) => setTimeout(next, 2_100));
      const someone = async (name: string) => (page = await h.signIn((who = `${name}.back.${engine}@juniper-diners.dev`)));
      const placed = async (name: string, time: string, card?: string) =>
        (o[name] = await h.place(page, who, "12:15", { ...(card === undefined ? {} : { card }), values: { pickup_at: new Date(instantOf(dayAt(today), time, DEMO_ZONE)).toISOString() } }));
      /** Paid online: the workspace's owner stands in for the payment service. */
      const online = async (name: string) => ok(await stand.staff.post<{ data: Row }>(stand.data("payments"), { values: { order_id: o[name]!.id, method: "online", amount: cents(TOTAL / 100), provider: "Stripe" } }), 201).data;
      const paymentOf = async (name: string) => (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(o[name]!.id))!;
      /** Given back of an order's payment: by hand in cash, or (no way said) to its gift card. */
      const back = async (name: string, amount: number, method: "cash" | null = "cash") => {
        ok(await stand.staff.post(stand.data("payment_refunds"), { values: { payment_id: (await paymentOf(name)).id, order_id: o[name]!.id, ...(method === null ? {} : { method }), amount: cents(amount / 100), reason: "The salad ran out", client_key: key() } }), 201);
        await later();
      };
      const cooking = async (door: Awaited<ReturnType<typeof h.staffed>>["door"], name: string) => {
        await door.move(o[name]!.id, "placed", "confirmed");
        await door.move(o[name]!.id, "confirmed", "preparing");
      };
      const ready = (door: Awaited<ReturnType<typeof h.staffed>>["door"], name: string) => door.move(o[name]!.id, "preparing", "ready");
      const read = async (name: string, ...columns: string[]) => {
        const row = await h.orderRow(o[name]!.id);
        return columns.map((column) => n(row[column]));
      };
      /** What the order page reads of it: the same figure, through the guest's own door. */
      const shown = async (name: string) => n((await page.myOrders()).find((one) => String(one.order.id) === String(o[name]!.id))!.order["to_pay"]);
      /** At the hand-over: what is asked for, on the board and on the order page, then what is written down. */
      const handed = async (name: string, way: "cash" | "card" | "gift_card" | "online" | "mixed", asks: number, costs: number, rest?: "cash" | "card") => {
        await ready(cook.door, name);
        expect([name, await read(name, "to_pay", "charged"), await shown(name)]).toEqual([name, [asks, costs], asks]);
        // Said to have been paid otherwise, it is refused.
        for (const wrong of (["cash", "gift_card", "online"] as const).filter((one) => one !== way)) expect([name, wrong, (await refusal(cook.door.handOff(o[name]!.id, wrong))).status]).toEqual([name, wrong, 409]);
        await cook.door.handOff(o[name]!.id, way, rest);
        expect([name, ...(await read(name, "to_pay", "rest_taken", "charged", "collected", "books_net", "charged_tax", "receipt_net", "asked_again"))]).toEqual([name, asks, asks, costs, costs, costs - taxIn(costs), taxIn(costs), DISHES, 0]);
        sold(costs);
        await later();
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, port, database, { app: releasedBundle(MONEY_FROM), addOns: ["offers", "invoices"] });
        await stand.server.setClock(DEMO_START - 30_000);
        ok(await h.change("settings", (await h.rows("settings"))[0]!.id, { tax_rate: "20" }));
        await h.program({ points_state: "on", points_by: "money", points_each: "1.00", points_from: "0", points_months: 36, points_terms: "You can leave.", points_terms_version: "1" });
        await (await stand.kitchenAgain()).carryPoints();
        await someone("old");
        await h.join(page);
      }, 400_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("on 0.3.14: one picked up and paid again, one cooking, one on the shelf, each with money given back", async () => {
        const door = await stand.kitchenAgain();
        await placed("asked", "12:15");
        await online("asked");
        await cooking(door, "asked");
        await back("asked", 500);
        await ready(door, "asked");
        await door.handOff(o["asked"]!.id, "mixed", "cash");
        expect(await read("asked", "to_pay")).toEqual([500]);
        // Sold for its total, 5.00 of it given back in cash and written down as taken again.
        sold(TOTAL);
        book("online", TOTAL);
        await placed("shelf", "12:30");
        await online("shelf");
        await cooking(door, "shelf");
        await back("shelf", 500);
        await ready(door, "shelf");
        await placed("stove", "12:45", await h.cardWith("10.00"));
        await cooking(door, "stove");
        await back("stove", 400, null);
        expect([await read("shelf", "to_pay"), await read("stove", "to_pay")]).toEqual([[500], [TOTAL - 600]]);
      }, 300_000);

      it("the update leaves what was handed over and names it; the open ones ask for what is still to pay", async () => {
        const kept = ["status", "paid_method", "rest_paid_by", "paid", "total", "tax", "picked_up_at"];
        const before = await h.orderRow(o["asked"]!.id);
        const app = appBundle();
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
        const { plan } = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId }));
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        ok(await stand.staff.post("/api/v1/apps/ordering/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true }));
        const schema = ok(await stand.staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        for (const table of schema.model.tables) stand.ids[table.name.replace(/^ordering_/, "")] ??= table.id;
        cook = await h.staffed(/kitchen/i, "cole");
        manager = await h.staffed(/manager/i, "maya");

        const after = await h.orderRow(o["asked"]!.id);
        expect(kept.map((column) => after[column])).toEqual(kept.map((column) => before[column]));
        expect(await read("asked", "rest_taken", "given_before", "charged", "collected", "asked_again")).toEqual([500, 0, TOTAL, TOTAL, 500]);
        // The address the README gives opens the Orders page with that one, and nothing else.
        const narrowed = ok(await stand.staff.post<{ where: unknown; filters: unknown[] }>("/api/v1/widget-data/link-filters", { connectionId: stand.connectionId, table: stand.ids["orders"], filters: [{ column: "asked_again", raw: "gt:0" }] }));
        expect([narrowed.where === null, narrowed.filters.length]).toEqual([false, 1]);
        const list = ok(await stand.staff.get<{ data: Row[] }>(`${stand.data("orders")}?limit=50&where=${encodeURIComponent(JSON.stringify(narrowed.where))}`)).data;
        expect(list.map((one) => String(one.id))).toEqual([String(o["asked"]!.id)]);

        expect(await read("shelf", "to_pay", "given_before", "charged", "asked_again")).toEqual([0, 500, TOTAL - 500, 0]);
        await cook.door.handOff(o["shelf"]!.id, "online");
        expect(await read("shelf", "rest_taken", "charged", "collected")).toEqual([0, TOTAL - 500, TOTAL - 500]);
        sold(TOTAL - 500);
        book("online", TOTAL);
        book("cash", -500);
        await handed("stove", "mixed", TOTAL - 1000, TOTAL - 400, "cash");
        book("cards", 1000 - 400);
        book("cash", TOTAL - 1000);
      }, 400_000);

      it("paid online: a part given back, two parts, all of it, and one the service never sent", async () => {
        await moved(1);
        manager = { ...manager, door: await h.doorOf(manager.caller) };
        cook = { ...cook, door: await h.doorOf(cook.caller) };
        await someone("online");
        for (const [name, time, parts] of [["part", "12:15", [500]], ["two", "12:30", [500, 301]], ["all", "12:45", [TOTAL]]] as const) {
          await placed(name, time);
          await online(name);
          await cooking(cook.door, name);
          for (const part of parts) await back(name, part);
          const gone = parts.reduce<number>((sum, part) => sum + part, 0);
          const mails = await stand.mailCount();
          await handed(name, "online", 0, TOTAL - gone);
          // The receipt by email says what the order costs now.
          if (name === "part") await until(async () => (await stand.mailsTo(who, mails, 1)).some((mail) => mail.text.includes("27.40") && !mail.text.includes("32.40")) || undefined, "the receipt's sum", 60_000);
          // …and so does the receipt itself, and it adds up: its dishes, a reduction, the tax, the total.
          if (name === "part") {
            // (Drawn already for the mail: the same paper is answered, or a new one.)
            const drawn = await stand.staff.post<{ printUrl: string }>("/api/v1/apps/ordering/documents/render", { ref: "orders", kind: "receipt", pk: { id: o[name]!.id } });
            expect([200, 201]).toContain(drawn.status);
            const page = String((await stand.staff.get(drawn.body.printUrl)).body).replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
            for (const [sum, there] of [["$27.40", true], ["$4.57", true], ["$27.00", true], ["$4.17", true], ["$32.40", false], ["$5.40", false]] as const) expect([sum, page.includes(sum)], page.slice(0, 1500)).toEqual([sum, there]);
          }
          book("online", TOTAL);
          book("cash", -gone);
        }
        await placed("unsent", "13:00");
        const paid = await online("unsent");
        await cooking(cook.door, "unsent");
        const asked = ok(await manager.caller.post<{ data: Row }>(stand.data("payment_refunds"), { values: { payment_id: paid.id, order_id: o["unsent"]!.id, method: "online", amount: "5.00", reason: "The salad ran out", client_key: key() } }), 201).data;
        await until(async () => (await stand.rows("payment_refunds")).find((one) => one.id === asked.id && one["refund_state"] === "not-sent"), "the refund's stamp", 60_000);
        await handed("unsent", "online", 0, TOTAL);
        book("online", TOTAL);
      }, 400_000);

      it("by gift card: a part, more than was still open, a second card after it, and one cancelled", async () => {
        await someone("card");
        await placed("whole", "13:15", await h.cardWith("60.00"));
        await cooking(cook.door, "whole");
        await back("whole", 500, null);
        await handed("whole", "gift_card", 0, TOTAL - 500);
        book("cards", TOTAL - 500);

        await placed("more", "13:30", await h.cardWith("25.00"));
        await cooking(cook.door, "more");
        await back("more", 1000, null);
        await handed("more", "mixed", TOTAL - 2500, TOTAL - 1000, "card");
        book("cards", 1500);
        book("card", TOTAL - 2500);

        await placed("second", "13:45", await h.cardWith("10.00"));
        await cooking(cook.door, "second");
        await back("second", 400, null);
        const code = await h.cardWith("60.00");
        // The second card pays what is still to pay, and nothing of what went back.
        expect(await cook.door.cardCheck(o["second"]!.id, code)).toEqual({ amount: cents((TOTAL - 1000) / 100), due: "0.00" });
        expect(await cook.door.cardUse(o["second"]!.id, code, key())).toEqual({ amount: cents((TOTAL - 1000) / 100), due: "0.00" });
        await later();
        await handed("second", "gift_card", 0, TOTAL - 400);
        book("cards", TOTAL - 400);

        // Cancelled after a part went back: the rest goes back to the card by itself, and nothing was sold.
        await placed("cancelled", "14:00", await h.cardWith("60.00"));
        await cooking(cook.door, "cancelled");
        await back("cancelled", 500, null);
        await cook.door.cancel(o["cancelled"]!.id, "preparing", "ran_out", "Salad", null);
        expect(await read("cancelled", "rest_taken", "given_before", "collected")).toEqual([0, 0, 0]);
      }, 400_000);

      it("cash at the counter, a hand-over taken back, and money given back after one, as before", async () => {
        await moved(2);
        manager = { ...manager, door: await h.doorOf(manager.caller) };
        cook = { ...cook, door: await h.doorOf(cook.caller) };
        await someone("cash");
        await placed("cash", "12:15");
        await cooking(cook.door, "cash");
        await handed("cash", "cash", TOTAL, TOTAL);
        book("cash", TOTAL);
        await manager.door.giveBack(o["cash"]!.id, "cash", "5.00", "Cold", key());
        expect(await read("cash", "rest_taken", "rest_left", "given_before", "charged", "collected")).toEqual([TOTAL, TOTAL - 500, 0, TOTAL, TOTAL - 500]);
        sold(-500);
        book("cash", -500);

        await placed("again", "12:30");
        await online("again");
        await cooking(cook.door, "again");
        await back("again", 500);
        await ready(cook.door, "again");
        await cook.door.handOff(o["again"]!.id, "online");
        await manager.door.move(o["again"]!.id, "picked_up", "ready");
        expect(await read("again", "to_pay", "charged", "rest_taken", "collected")).toEqual([0, TOTAL - 500, 0, 0]);
        await cook.door.handOff(o["again"]!.id, "online");
        await later();
        // …and more of it after: this one comes off what was sold, on its day.
        await back("again", 300);
        expect(await read("again", "rest_taken", "given_before", "charged", "collected")).toEqual([0, 500, TOTAL - 500, TOTAL - 800]);
        sold(TOTAL - 500);
        sold(-300);
        book("online", TOTAL);
        book("cash", -800);

        // Given back on the payment service's own page: only the figure on the payment says so, written past Adminium here.
        await placed("service", "12:45");
        const paid = await online("service");
        await cooking(cook.door, "service");
        const past = (table: string, id: unknown, set: string) => writePast(engine as Engine, port, database, `UPDATE ordering_${table} SET ${set} WHERE id = ${String(Number(id))}`);
        await past("payments", paid.id, "refunded_elsewhere = 5, kept = 27.40, may_return = 27.40");
        await past("orders", o["service"]!.id, "elsewhere = 5, paid = 27.40, online_paid = 27.40, due = 5, books_paid = 27.40");
        await ready(cook.door, "service");
        expect(await read("service", "to_pay", "given_before", "charged")).toEqual([0, 500, TOTAL - 500]);
        await cook.door.handOff(o["service"]!.id, "online");
        expect(await read("service", "rest_taken", "elsewhere_then", "charged", "charged_tax", "collected")).toEqual([0, 500, TOTAL - 500, taxIn(TOTAL - 500), TOTAL - 500]);
        sold(TOTAL - 500);
        book("online", TOTAL - 500);
      }, 400_000);

      it("given back in the second it was handed over: that is after it, on every database", async () => {
        // MySQL rounds half a second up: handed over at 0.6 it is stored as the next second, and the refund comes before that.
        const second = Math.ceil((instantOf(dayAt(today), "12:20", DEMO_ZONE)) / 1000) * 1000;
        for (const [nth, part] of [500, 600, 700].entries()) {
          const name = `tie${String(nth)}`;
          await placed(name, "15:00");
          await online(name);
          await cooking(cook.door, name);
          await ready(cook.door, name);
          const payment = await paymentOf(name);
          await stand.server.setClock(second + nth * 60_000 + part);
          await cook.door.handOff(o[name]!.id, "online");
          ok(await stand.staff.post(stand.data("payment_refunds"), { values: { payment_id: payment.id, order_id: o[name]!.id, method: "cash", amount: "5.00", reason: "Cold", client_key: key() } }), 201);
          const [refund] = (await stand.rows("payment_refunds")).filter((one) => String(one["order_id"]) === String(o[name]!.id));
          console.info(`[a tie, ${engine}] made ${String(refund!["made_at"])}, picked up ${String(refund!["picked_at"])}`);
          expect([name, n(refund!["after_pickup"]), await read(name, "given_before", "refunded_after", "charged", "collected")]).toEqual([name, 500, [0, 500, TOTAL, TOTAL - 500]]);
          sold(TOTAL);
          sold(-500);
          book("online", TOTAL);
          book("cash", -500);
          await later();
        }
      }, 200_000);

      it("the one from before is put right at the counter, and is off the list then; its points went with the first refund", async () => {
        const points = async () => Number((await stand.rows("offers_points_members")).find((one) => one["email"] === `old.back.${engine}@juniper-diners.dev`)!["balance"]);
        const had = await points();
        expect(had).toBeGreaterThan(0);
        await manager.door.giveBack(o["asked"]!.id, "cash", "5.00", "Never taken", key());
        expect(await read("asked", "rest_taken", "rest_back", "collected", "asked_again")).toEqual([500, 500, TOTAL - 500, 0]);
        expect(await points()).toBe(had);
        sold(-500);
        book("cash", -500);
      }, 120_000);

      it("the books hold those days as they were, the sale, its tax and every way of paying", async () => {
        await moved(3);
        const install = ok(await stand.staff.get<{ apps: { id?: string; installId?: string; key: string }[] }>("/api/v1/apps")).apps.find((one) => one.key === "ordering")!;
        const { accountId } = ok(await stand.staff.post<{ accountId: string }>("/api/v1/books/demo", { install: install.installId ?? install.id, company: "acme", name: "Acme Ltd" }));
        const { id } = ok(await stand.staff.post<{ id: string }>("/api/v1/books/company", { accountId, company: "acme", name: "Acme Ltd", startDay: dayAt(0) }));
        const books = `/api/v1/books/company/${id}`;
        const { taxCodes } = ok(await stand.staff.get<{ taxCodes: { id: string; rateBp: number | null }[] }>(`${books}/lists`));
        const codeOf = (rate: number | null) => taxCodes.find((one) => one.rateBp === rate)?.id ?? null;
        const match = async () => {
          const { lines } = ok(await stand.staff.get<{ lines: { line: string; group: string; taxed: boolean; rateBp: number | null }[] }>(`${books}/lines`));
          ok(await stand.staff.put(`${books}/lines`, { lines: lines.filter((one) => !one.taxed || codeOf(one.rateBp) !== null).map((one) => ({ line: one.line, account: one.group === "money" || one.group === "debts" ? "acc-cash" : "acc-sales", taxCode: one.taxed ? codeOf(one.rateBp) : null })) }));
        };
        await match();
        const { company } = ok(await stand.staff.get<{ company: { questions: { question: string; about: string | null; needed: string | null }[]; rules: { rule: string }[] } }>("/api/v1/books"));
        for (const one of company.questions) if (one.needed !== null) ok(await stand.staff.put(`${books}/answers/${encodeURIComponent(one.question)}`, { answer: one.needed, about: one.about }));
        for (const one of company.rules) if (one.rule.startsWith("days:")) ok(await stand.staff.put(`${books}/switches/${encodeURIComponent(one.rule)}`, { gear: "self", sinceDay: dayAt(0) }));
        const booked = async () => {
          const out: Record<string, Day> = {};
          for (const one of ok(await stand.staff.get<{ entries: { id: string; day: string }[] }>(`${books}/entries?list=sent&limit=100`)).entries) {
            const { sides } = ok(await stand.staff.get<{ sides: { lines: { line: string; net: number; tax: number }[]; money: { line: string; amount: number }[] } }>(`/api/v1/books/entries/${one.id}`));
            const day = (out[one.day] ??= {});
            const add = (what: string, sum: number) => void (day[what] = (day[what] ?? 0) + sum);
            for (const line of sides.lines) {
              const what = line.line.startsWith("open") ? "open" : line.line === "rounding" ? "rounding" : "sold";
              add(what, line.net + line.tax);
              if (what === "sold") add("tax", line.tax);
            }
            for (const line of sides.money) add(line.line.replace(/^online.*/, "online"), line.amount);
          }
          return Object.fromEntries(Object.entries(out).map(([day, sums]) => [day, bare(sums)] as const).filter(([, sums]) => Object.keys(sums).length > 0).sort());
        };
        const wanted = Object.fromEntries(Object.entries(days).map(([day, sums]) => [day, bare(sums)] as const).sort());
        await until(async () => {
          await match();
          return JSON.stringify(await booked()) === JSON.stringify(wanted) || undefined;
        }, "the days in the books", 240_000).catch(async () => {
          for (const list of ["needs-you", "waiting"]) console.info(list, JSON.stringify((await stand.staff.get(`${books}/entries?list=${list}&limit=100`)).body).slice(0, 4000));
        });
        expect(await booked()).toEqual(wanted);
        const proof = ok(await stand.staff.get<{ equal: boolean; undated: { count: number }; apps: { whole: Record<string, { count: number }> }[] }>(`${books}/proof?from=${dayAt(0)}&to=${dayAt(3)}`));
        expect([proof.equal, proof.undated.count, proof.apps.map((one) => [one.whole["differ"]!.count, one.whole["waiting"]!.count])]).toEqual([true, 0, [[0, 0]]]);
      }, 600_000);
    });
  });
});
