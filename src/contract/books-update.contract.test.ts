/**
 * THE BUSINESS'S BOOKS IN A KITCHEN THAT CAME STRAIGHT FROM 0.3.13.
 *
 * Until 0.3.14 a payment by gift card said nowhere when it was made, and the
 * books take a payment without a day for new money. So here a kitchen on the
 * published 0.3.13 (`CONTRACT_BOOKS_FROM`: the published bytes) sells by gift
 * card and for cash, is updated in place to this build, and connects the
 * books, once from a day before those orders and once from a day after them:
 *
 *   the days     each gift card payment from before the update carries the
 *                day its order was placed;
 *   from before  the books hold every one of those orders, on its own day;
 *   from after   they hold none of them: nothing old comes in as new money,
 *                not a day later and not a week later;
 *   the figures  what the books hold a day is what the app's own rows say of
 *                that day, to the cent, and not only what the comparison says.
 *
 * On SQLite, Postgres and MySQL, beside Offers & gift cards.
 */
import { existsSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { addDays, instantOf, venueDay } from "../lib/venueTime.ts";
import { appBundle, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, releasedBundle, until, type Engine } from "../testing/contract-harness.ts";
import { helpers, key, TODAY } from "../testing/contract-people.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const FROM = process.env["CONTRACT_BOOKS_FROM"] ?? "";
const why = missing() ?? (FROM === "" ? "CONTRACT_BOOKS_FROM is not set (the published 0.3.13 package)" : existsSync(FROM) ? null : `no package at ${FROM}`) ?? missingAddOn("offers");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_BOOKS_UPDATE_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 350);
/** Two Margheritas with their tax at 20 %, in cents; and what of one went back in cash. */
const TOTAL = 3240;
const BACK = 500;
const n = (value: unknown) => Math.round(Number(value ?? 0) * 100);
const dayAt = (nth: number) => addDays(TODAY, nth);
const dayOf = (moment: unknown) => venueDay(Date.parse(String(moment)), DEMO_ZONE);

/** A day's money by its way, what was sold, and what stood open from one day to another. */
type Day = Record<string, number>;
type Entry = { id: string; day: string };
type Sides = { lines: { line: string; net: number; tax: number }[]; money: { line: string; amount: number }[] };
const bare = (days: Record<string, Day>): Record<string, Day> =>
  Object.fromEntries(Object.entries(days).map(([day, sums]) => [day, Object.fromEntries(Object.entries(sums).filter(([, sum]) => sum !== 0).sort())] as const).filter(([, sums]) => Object.keys(sums).length > 0).sort());

describe.skipIf(why !== null)(`the books of a kitchen from 0.3.13${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    ([["from before its old orders", 0], ["from after its old orders", 2]] as const).forEach(([named, start], nth) => {
      describe.skipIf(!available)(`${named}, on ${engine}`, () => {
        let stand: Stand;
        let page: AdminiumDiner;
        const h = helpers(() => stand, engine);
        const ama = `ama.booked.${engine}@juniper-diners.dev`;
        const o: Record<string, Row> = {};
        const moved = (nthDay: number, time = "11:40") => stand.server.setClock(instantOf(dayAt(nthDay), time, DEMO_ZONE));
        /** MySQL keeps whole seconds; at a counter a hand-over and a refund are minutes apart. */
        const later = () => new Promise((next) => setTimeout(next, 2_100));
        const placed = async (name: string, nthDay: number, time: string, card?: string) =>
          (o[name] = await h.place(page, ama, "12:15", { ...(card === undefined ? {} : { card }), values: { pickup_at: new Date(instantOf(dayAt(nthDay), time, DEMO_ZONE)).toISOString() } }));
        const handed = async (name: string, way: "cash" | "gift_card") => {
          const door = await stand.kitchenAgain();
          await h.walk(door, o[name]!.id);
          await door.handOff(o[name]!.id, way);
        };
        const mine = (id: unknown) => Object.values(o).some((one) => String(one.id) === String(id));

        /** The app's own rows of a day: no figure of the books is read for it. */
        const own = async (): Promise<Record<string, Day>> => {
          const days: Record<string, Day> = {};
          const add = (day: string, what: string, sum: number) => {
            if (day >= dayAt(start)) (days[day] ??= {})[what] = (days[day]![what] ?? 0) + sum;
          };
          const orders = (await stand.rows("orders")).filter((one) => mine(one.id));
          for (const one of orders.filter((order) => order["status"] === "picked_up")) {
            const day = dayOf(one["picked_up_at"]);
            add(day, "sold", n(one["total"]));
            add(day, "open", -n(one["paid"]));
            if (n(one["rest_taken"]) > 0) add(day, String(one["paid_method"]), n(one["rest_taken"]));
          }
          for (const one of (await stand.rows("payments")).filter((row) => mine(row["order_id"]))) {
            add(dayOf(one["paid_at"]), "cards", n(one["amount"]));
            add(dayOf(one["paid_at"]), "open", n(one["amount"]));
          }
          for (const one of (await stand.rows("payment_refunds")).filter((row) => mine(row["order_id"]))) {
            add(dayOf(one["made_at"]), String(one["method"]), -n(one["counted"]));
            add(dayOf(one["made_at"]), "sold", -n(one["counted"]));
          }
          return bare(days);
        };

        let books = "";
        let taxCodes: { id: string; rateBp: number | null }[] = [];
        /** Every line the books ask an account for gets one, as the owner would do on the page. */
        const match = async () => {
          const lines = ok(await stand.staff.get<{ lines: { line: string; group: string; taxed: boolean; rateBp: number | null }[] }>(`${books}/lines`)).lines;
          const codeOf = (rate: number | null) => taxCodes.find((one) => one.rateBp === rate)?.id ?? null;
          ok(await stand.staff.put(`${books}/lines`, { lines: lines.filter((one) => !one.taxed || codeOf(one.rateBp) !== null).map((one) => ({ line: one.line, account: one.group === "money" || one.group === "debts" ? "acc-cash" : "acc-sales", taxCode: one.taxed ? codeOf(one.rateBp) : null })) }));
        };
        const booked = async (): Promise<Record<string, Day>> => {
          const days: Record<string, Day> = {};
          for (const one of ok(await stand.staff.get<{ entries: Entry[] }>(`${books}/entries?list=sent&limit=100`)).entries) {
            const { sides } = ok(await stand.staff.get<{ sides: Sides }>(`/api/v1/books/entries/${one.id}`));
            const day = (days[one.day] ??= {});
            const add = (what: string, sum: number) => void (day[what] = (day[what] ?? 0) + sum);
            for (const line of sides.lines) add(line.line === "open" ? "open" : line.line === "rounding" ? "rounding" : "sold", line.net + line.tax);
            for (const line of sides.money) add(line.line, line.amount);
          }
          return bare(days);
        };
        /** Every list of the books beside each other: what a failure needs to be read. */
        const said = async () => {
          const out: Record<string, unknown> = { booked: await booked(), own: await own() };
          for (const list of ["needs-you", "waiting"]) out[list] = (await stand.staff.get(`${books}/entries?list=${list}&limit=100`)).body;
          out["proof"] = (await stand.staff.get(`${books}/proof?from=${dayAt(start)}&to=${dayAt(9)}`)).body;
          return JSON.stringify(out).slice(0, 6000);
        };
        const agree = async (what: string) => {
          const want = JSON.stringify(await own());
          await until(async () => {
            await match();
            return JSON.stringify(await booked()) === want || undefined;
          }, what, 240_000).catch(async () => console.info(`[books ${named}, ${engine}] ${await said()}`));
          expect(await booked()).toEqual(await own());
          const proof = ok(await stand.staff.get<{ equal: boolean; undated: { count: number }; apps: { whole: Record<string, { count: number }> }[] }>(`${books}/proof?from=${dayAt(start)}&to=${dayAt(9)}`));
          expect([proof.equal, proof.undated.count, proof.apps.map((one) => [one.whole["differ"]!.count, one.whole["waiting"]!.count])]).toEqual([true, 0, [[0, 0]]]);
        };

        beforeAll(async () => {
          stand = await standUp(engine as Engine, PORT_BASE + (index * 2 + nth) * PORTS_PER_ENGINE, `oo_books_up${String(start)}_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { app: releasedBundle(FROM), addOns: ["offers"] });
          await stand.server.setClock(DEMO_START - 30_000);
          ok(await h.change("settings", (await h.rows("settings"))[0]!.id, { tax_rate: "20" }));
        }, 400_000);
        afterAll(async () => {
          await stand?.server.stop();
        });

        it("two days on 0.3.13 and the update in place: each old gift card payment has its order's day", async () => {
          page = await h.signIn(ama);
          await placed("card", 0, "12:15", await h.cardWith("60.00"));
          await handed("card", "gift_card");
          await placed("cash", 0, "12:30");
          await handed("cash", "cash");
          await placed("ahead", 1, "13:00", await h.cardWith("60.00"));
          await moved(1);
          expect((await stand.rows("payments")).filter((one) => mine(one["order_id"])).map((one) => one["paid_at"] ?? null)).toEqual([null, null]);
          const app = appBundle();
          expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
          const plan = ok(await stand.staff.post<{ plan: { checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
          const up = ok(await stand.staff.post<{ from: string; to: string }>("/api/v1/apps/ordering/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true }));
          expect([up.from, up.to]).toEqual(["0.3.13", app.version]);
          const schema = ok(await stand.staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
          for (const table of schema.model.tables) stand.ids[table.name.replace(/^ordering_/, "")] ??= table.id;
          const placedAt = new Map((await stand.rows("orders")).map((one) => [String(one.id), Date.parse(String(one["placed_at"]))]));
          for (const one of await stand.rows("payments")) expect([one.id, Date.parse(String(one["paid_at"]))]).toEqual([one.id, placedAt.get(String(one["order_id"]))]);
          await handed("ahead", "gift_card");
          page = await h.signIn(ama);
          await placed("soon", 2, "12:15", await h.cardWith("60.00"));
          await placed("counter", 2, "12:30");
        }, 400_000);

        it("the books, connected the day after, hold those days as the app's rows say them", async () => {
          await moved(2);
          const install = ok(await stand.staff.get<{ apps: { id?: string; installId?: string; key: string }[] }>("/api/v1/apps")).apps.find((one) => one.key === "ordering")!;
          const { accountId } = ok(await stand.staff.post<{ accountId: string }>("/api/v1/books/demo", { install: install.installId ?? install.id, company: "acme", name: "Acme Ltd" }));
          const { id } = ok(await stand.staff.post<{ id: string }>("/api/v1/books/company", { accountId, company: "acme", name: "Acme Ltd", startDay: dayAt(start) }));
          books = `/api/v1/books/company/${id}`;
          taxCodes = ok(await stand.staff.get<{ taxCodes: typeof taxCodes }>(`${books}/lists`)).taxCodes;
          await match();
          const { company } = ok(await stand.staff.get<{ company: { questions: { question: string; about: string | null; needed: string | null }[]; rules: { rule: string }[] } }>("/api/v1/books"));
          for (const one of company.questions) if (one.needed !== null) ok(await stand.staff.put(`${books}/answers/${encodeURIComponent(one.question)}`, { answer: one.needed, about: one.about }));
          for (const one of company.rules) if (one.rule.startsWith("days:")) ok(await stand.staff.put(`${books}/switches/${encodeURIComponent(one.rule)}`, { gear: "self", sinceDay: dayAt(start) }));
          const old = { [dayAt(0)]: { cards: 2 * TOTAL, cash: TOTAL, open: TOTAL, sold: 2 * TOTAL }, [dayAt(1)]: { cards: TOTAL, sold: TOTAL } };
          expect(await own()).toEqual(start === 0 ? old : {});
          await agree("the days before the books were connected");
        }, 600_000);

        it("the same day: orders by gift card and for cash, a card taken at the counter, and money given back", async () => {
          page = await h.signIn(ama);
          await placed("new", 2, "12:45", await h.cardWith("60.00"));
          await handed("new", "gift_card");
          await handed("soon", "gift_card");
          await placed("paid", 2, "13:00");
          await handed("paid", "cash");
          // The day is Adminium's to say: no other goes in, whoever writes it, and neither does the order's own by leaving it out.
          const cook = await h.staffed(/kitchen/i, "cole");
          for (const paid_at of [instantOf(dayAt(1), "12:00", DEMO_ZONE), instantOf(dayAt(3), "12:00", DEMO_ZONE), undefined]) {
            const tried = await cook.caller.post<unknown>(stand.data("payments"), { values: { order_id: o["counter"]!.id, card_code: await h.cardWith("60.00"), client_key: key(), ...(paid_at === undefined ? {} : { paid_at: new Date(paid_at).toISOString() }) } });
            expect([paid_at, tried.status, JSON.stringify(tried.body).includes("paid_at")]).toEqual([paid_at, 422, true]);
          }
          await cook.door.cardUse(o["counter"]!.id, await h.cardWith("60.00"), key());
          await handed("counter", "gift_card");
          await later();
          const manager = await h.staffed(/manager/i, "maya");
          await manager.door.giveBack(o["paid"]!.id, "cash", (BACK / 100).toFixed(2), "Cold", key());
          const counter = (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(o["counter"]!.id))!;
          // Its order is from the day before; the money came in today, and is today's.
          expect([dayOf((await h.orderRow(o["counter"]!.id))["placed_at"]), dayOf(counter["paid_at"])]).toEqual([dayAt(1), dayAt(2)]);
          await moved(3);
          await agree("the day with a card taken at the counter");
        }, 600_000);

        it("and a week on nothing old has come in as new money", async () => {
          // The books look back at older rows by the hour.
          for (const [nthDay, time] of [[3, "13:00"], [5, "09:00"], [5, "10:10"], [8, "09:00"], [8, "10:10"]] as const) {
            await moved(nthDay, time);
            await new Promise((next) => setTimeout(next, 15_000));
          }
          await agree("a week on");
          const all = Object.values(await booked()).reduce<Day>((sum, day) => (Object.entries(day).forEach(([what, amount]) => (sum[what] = (sum[what] ?? 0) + amount)), sum), {});
          console.info(`[books ${named}, ${engine}] ${await said()}`);
          expect(Object.fromEntries(Object.entries(all).filter(([, sum]) => sum !== 0))).toEqual(
            start === 0 ? { cards: 5 * TOTAL, cash: 2 * TOTAL - BACK, sold: 7 * TOTAL - BACK } : { cards: 2 * TOTAL, cash: TOTAL - BACK, open: -TOTAL, sold: 4 * TOTAL - BACK },
          );
        }, 600_000);
      });
    });
  });
});
