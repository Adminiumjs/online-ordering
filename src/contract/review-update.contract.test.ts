/**
 * THE LAST RELEASE (0.3.10) UPDATED IN PLACE TO HOW REVIEWS GO OUT.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_REVIEW_FROM`: the bytes from downloads.adminium.dev,
 * checked against RELEASES.json) installed with Forms & surveys ticked and its sample at 11:40. On 0.3.10, the kitchen
 * asks: an order placed online and handed over, its request e-mail sent at the morning's hour, and a review taken
 * from its link; another order handed over and asked, not yet reviewed. Then THIS build, as an operator updates it.
 * After it:
 *
 *   - the kitchen still checks each review first (the new setting reads "check"), and nobody has answered the
 *     one-time note yet; nothing else of the settings row moved, and no row was added to it (the app writes no seed);
 *   - the review taken on 0.3.10 still waits, as it did, and Adminium keeps no note of it (the Reviews tab goes by
 *     the stamp for it);
 *   - no order from before moved;
 *   - the order asked before the update is reviewed after it, and waits: checked first.
 *
 * It runs with `CONTRACT=1` where a built Adminium, a built add-ons checkout and the released package are, and says
 * why it skipped otherwise. Its servers take the ports after `review-mail.contract.test.ts`'s.
 */
import { existsSync, readFileSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { AdminiumKitchen } from "../data/adminiumKitchen.ts";
import type { OrderBody, Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { addDays, instantOf, venueDay } from "../lib/venueTime.ts";
import { EMAIL_EN } from "../manifest/emails.ts";
import { appBundle, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, releasedBundle, until, type Engine } from "../testing/contract-harness.ts";
import { ADMIN, standUp, type Stand } from "../testing/contract-stand.ts";

const FROM = process.env["CONTRACT_REVIEW_FROM"] ?? "";
const base = missing() ?? missingAddOn("forms");
const why = base ?? (FROM === "" ? "CONTRACT_REVIEW_FROM is not set (the published 0.3.10 package)" : existsSync(FROM) ? null : `no package at ${FROM}`);
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_REVIEW_UPDATE_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 280);

/**
 * THIS build as it is released: the checkout's own version (0.3.11), one patch past the package it updates.
 */
const NEXT = (() => {
  const text = readFileSync(new URL("../../manifest.json", import.meta.url), "utf8");
  return { version: (JSON.parse(text) as { version: string }).version, text };
})();

const TODAY = venueDay(DEMO_START, DEMO_ZONE);
const at = (time: string) => new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString();
/** 10:00 in the kitchen's own time, the day after a moment. */
const tenNext = (moment: unknown) => instantOf(addDays(venueDay(Date.parse(String(moment)), DEMO_ZONE), 1), "10:00", DEMO_ZONE);
/** A row as it was, the columns this build adds left out. */
const without = (row: Row, columns: readonly string[]) => Object.fromEntries(Object.entries(row).filter(([column]) => !columns.includes(column)));
// (What delivery's own switches start as on a kitchen that was there: `update.contract.test.ts`.)
const NEW_SETTINGS = ["reviews_publish", "reviews_publish_asked", "delivery_on", "door_card", "door_cash", "door_way", "fee_taxed", "tax_on_fee"];

/** The sums of an order that the update works out on the rows already there (`counter.contract.test.ts`). */
const SUMS = ["asked_again", "back_ok", "books_net", "books_paid", "charged", "charged_tax", "collected", "elsewhere", "given_before", "paid_in", "receipt_net", "refunded_after", "rest_back", "rest_left", "rest_taken"];

describe.skipIf(why !== null)(`0.3.10 updated to how reviews go out${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let diner: AdminiumDiner;
      let kitchen: AdminiumKitchen;
      let keys = 0;
      let from = "";
      let reviewed: Row;
      let asked: Row;
      let askedLink = "";
      let settingsBefore: Row[] = [];
      let ordersBefore: Row[] = [];
      const address = (who: string) => `${who}.update.${engine}@juniper-diners.dev`;

      const order = async (id: unknown): Promise<Row> => (await stand.rows("orders")).find((o) => String(o.id) === String(id))!;
      const settings = async (): Promise<Row> => (await stand.rows("settings"))[0]!;
      const reviewOf = async (o: Row): Promise<Row | undefined> => (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(o.id));
      const queued = (o: Row) =>
        until(async () => {
          const found = (await stand.rows("messages")).filter((m) => String(m["order_id"]) === String(o.id) && String(m["kind"]).startsWith("review-"));
          return found.length === 2 ? found : undefined;
        }, `the review e-mails of order ${String(o.id)}`, 60_000);
      const online = async (who: string): Promise<Row> => {
        const menu = await diner.menu();
        const body: OrderBody = {
          values: { pickup_at: at("13:30"), name: who, email: address(who.toLowerCase()), language: "en-US" },
          children: { order_items: [{ values: { menu_item_id: menu.items.find((d) => d["name"] === "Lemonade")!.id, qty: 1 } }] },
        };
        const quote = await diner.quote(body);
        keys += 1;
        return (await diner.place({ ...body, expect: { total: String(quote.data["total"]) } }, `update-${engine}-${String(keys)}-0123456789abcdefghij`)).data;
      };
      const pickUp = async (made: Row): Promise<Row> => {
        for (const [f, t] of [["placed", "confirmed"], ["confirmed", "preparing"], ["preparing", "ready"]] as const) await kitchen.move(made.id as number, f, t);
        await kitchen.handOff(made.id as number, "card");
        return order(made.id);
      };

      beforeAll(async () => {
        const earlier = releasedBundle(FROM);
        from = earlier.version;
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_review_update_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { app: earlier, addOns: ["forms"] });
        await stand.server.setClock(DEMO_START - 30_000);
        diner = await stand.dinerOf();
        kitchen = stand.kitchen;
        // On 0.3.10, asking: two orders handed over and asked; the first reviewed from its e-mail's link.
        ok(await stand.staff.patch(`${stand.data("settings")}/${String((await settings()).id)}`, { values: { reviews_on: true, email: "kitchen@juniper-diners.dev" } }));
        reviewed = await pickUp(await online("Ada"));
        asked = await pickUp(await online("Bo"));
        await queued(reviewed);
        await queued(asked);
        const before = await stand.mailCount();
        const subject = EMAIL_EN["review-request"].subject.replace("{{appName}}", String((await settings())["venue_name"]));
        // The request itself: another mail to the same diner may come first.
        const linkTo = async (who: string) => {
          const mail = await until(async () => (await stand.mailsTo(address(who), before, 1, 180_000)).find((m) => m.subject === subject), `${who}'s review request`, 180_000);
          return /\/review#([A-Za-z0-9_.-]{40,})/.exec(mail.html)?.[1] ?? "";
        };
        // Adminium sends a review mail only with a stop link, made only on a public https address, as a live kitchen's
        // is: the stand is given one while the two requests go out, and its own comes back after. The address comes
        // before the clock's move: Adminium may send at once, and a mail it skips for the address stays skipped.
        ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: "https://juniper.example" }));
        let adaLink: string;
        try {
          await stand.server.setClock(tenNext(reviewed["picked_up_at"]) + 60_000);
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          adaLink = await linkTo("ada");
          askedLink = await linkTo("bo");
        } finally {
          ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: stand.server.base }));
        }
        await diner.sendReviewLink(adaLink, { stars: 4, title: null, body: "Good lemonade, ready on time." });
        expect((await until(async () => reviewOf(reviewed), "Ada's review", 30_000))["state"]).toBe("waiting");
        expect(askedLink).not.toBe("");
        // The night has passed on the stand's clock, so 0.3.10's own timed moves close the day's unfinished orders (not
        // collected; cancelled, closed) on their next turn: waited for, so the rows kept are the ones the update meets.
        const morning = tenNext(reviewed["picked_up_at"]);
        await until(async () => {
          const open = (await stand.rows("orders")).filter((o) => ["paying", "placed", "confirmed", "preparing", "ready"].includes(String(o["status"])) && Date.parse(String(o["pickup_at"])) < morning);
          return open.length === 0 ? true : undefined;
        }, "the day's unfinished orders closed by their timed moves", 120_000);
        settingsBefore = await stand.rows("settings");
        ordersBefore = await stand.rows("orders");

        // THIS build, as an operator updates it: the plan, then the update, allowing what it asks.
        kitchen = await stand.kitchenAgain();
        const app = appBundle({ manifest: NEXT.text });
        const staged = await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await stand.staff.post<{ from: string; to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/ordering/update?connectionId=${encodeURIComponent(stand.connectionId)}`, {
          planChecksum: plan.checksum,
          publicAccess: true,
          publicWider: true,
          roleGrants: true,
          roleTables: true,
        });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
        expect([reply.body.from, reply.body.to]).toEqual([from, NEXT.version]);
        // The tables the update made (Forms & surveys'), by their names, beside the app's.
        const schema = ok(await stand.staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        for (const table of schema.model.tables) stand.ids[table.name.replace(/^ordering_/, "")] ??= table.id;
        // The order page and the kitchen read their configuration again, as a reload does.
        diner = await stand.dinerOf();
        kitchen = await stand.kitchenAgain();
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("still checks each review first, the note not yet answered; nothing else of the kitchen moved, and no row added", async () => {
        expect(from).toBe("0.3.10");
        const now = await stand.rows("settings");
        expect(now.map((row) => [row["reviews_publish"], row["reviews_publish_asked"] ?? null])).toEqual([["check", null]]);
        expect(now.map((row) => without(row, NEW_SETTINGS))).toEqual(settingsBefore);
      });

      it("keeps the review taken on 0.3.10 waiting, with no reason of Adminium's about it; no order moved", async () => {
        const review = (await reviewOf(reviewed))!;
        expect(review["state"]).toBe("waiting");
        // Taken on this Adminium before the app's update, so Adminium may keep a note of it: never a reason, never private.
        const note = (await kitchen.reviewHolds([String(review.id)])).get(String(review.id));
        if (note !== undefined) expect(note).toMatchObject({ reasons: [], private: null, held: false });
        // Named by order and column, so a move says which.
        const was = new Map(ordersBefore.map((o) => [String(o.id), o]));
        const moved = (await stand.rows("orders")).flatMap((o) => {
          const before = was.get(String(o.id));
          if (before === undefined) return [`${String(o.id)}: added`];
          return [...new Set([...Object.keys(o), ...Object.keys(before)])]
            // The columns this build adds hold nothing of points on an order that was there, nor what was to pay at a
            // hand-over it did not see; its sums are filled. What each other new column holds: `update.contract.test.ts`.
            .filter((k) => (k.startsWith("points_") || (k === "asked_then" && !(k in before)) ? o[k] !== null : !(k in before) && SUMS.includes(k) ? o[k] === null : (k in before) && JSON.stringify(o[k]) !== JSON.stringify(before[k])))
            .map((k) => `${String(o.id)}.${k}: ${JSON.stringify(before[k])} -> ${JSON.stringify(o[k])}`);
        });
        expect(moved).toEqual([]);
        expect((await stand.rows("orders")).length).toBe(ordersBefore.length);
      });

      it("takes the review of an order asked before the update, and it waits: checked first", async () => {
        diner = await stand.dinerOf();
        expect(await diner.sendReviewLink(askedLink, { stars: 5, title: null, body: "Hot, and on the shelf with my number." })).toEqual({ state: "waiting" });
        const review = await until(async () => reviewOf(asked), "Bo's review", 30_000);
        expect(review["state"]).toBe("waiting");
        expect((await kitchen.reviewHolds([String(review.id)])).get(String(review.id))).toMatchObject({ mode: "check", private: null, held: false });
      }, 120_000);
    });
  });
});
