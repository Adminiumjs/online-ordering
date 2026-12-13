/**
 * THE LAST RELEASE (0.3.9) UPDATED IN PLACE TO THE REVIEW REQUESTS.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_FROM_039`: the bytes from downloads.adminium.dev,
 * checked against RELEASES.json) installed with its sample at 11:40. Before the update, an order placed online and
 * handed over, and another placed and left on the shelf. Then THIS build, as an operator updates it, ticking Forms &
 * surveys. After it:
 *
 *   - nothing is queued for a row from before: no review e-mail at all, and no review in Forms;
 *   - the new settings read their defaults: asking nobody, showing reviews, shown since never set;
 *   - an order from before is never asked (no moment asking started), even handed over after the update with asking on;
 *   - an order placed after the update, with asking on, is asked once it is handed over.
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
import { instantOf, venueDay } from "../lib/venueTime.ts";
import { addOnBundle, appBundle, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, releasedBundle, until, type Engine } from "./harness.ts";
import { standUp, type Stand } from "./stand.ts";

const FROM = process.env["CONTRACT_FROM_039"] ?? "";
const base = missing() ?? missingAddOn("forms");
const why = base ?? (FROM === "" ? "CONTRACT_FROM_039 is not set (the published 0.3.9 package)" : existsSync(FROM) ? null : `no package at ${FROM}`);
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_REVIEW_UPDATE_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 280);

/**
 * THIS build as the next release: the version it is released under is set at the release, so until then the
 * checkout still says the last one's. Staged one patch on, as the release will be.
 */
const NEXT = (() => {
  const manifest = JSON.parse(readFileSync(new URL("../../manifest.json", import.meta.url), "utf8")) as { version: string };
  const [major, minor, patch] = manifest.version.split(".").map(Number) as [number, number, number];
  const version = `${String(major)}.${String(minor)}.${String(patch + 1)}`;
  return { version, text: JSON.stringify({ ...manifest, version }) };
})();

const TODAY = venueDay(DEMO_START, DEMO_ZONE);
const at = (time: string) => new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString();

describe.skipIf(why !== null)(`0.3.9 updated to the review requests${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let diner: AdminiumDiner;
      let kitchen: AdminiumKitchen;
      let keys = 0;
      let from = "";
      let handedBefore: Row;
      let shelvedBefore: Row;
      const address = (who: string) => `${who}.update.${engine}@juniper-diners.dev`;

      const order = async (id: unknown): Promise<Row> => (await stand.rows("orders")).find((o) => String(o.id) === String(id))!;
      const reviewMails = async (): Promise<Row[]> => (await stand.rows("messages")).filter((m) => String(m["kind"]).startsWith("review-"));
      const settings = async (): Promise<Row> => (await stand.rows("settings"))[0]!;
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
      const toShelf = async (id: unknown) => {
        for (const [f, t] of [["placed", "confirmed"], ["confirmed", "preparing"], ["preparing", "ready"]] as const) await kitchen.move(id as number, f, t);
      };

      beforeAll(async () => {
        const earlier = releasedBundle(FROM);
        from = earlier.version;
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_review_update_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { app: earlier });
        await stand.server.setClock(DEMO_START - 30_000);
        diner = await stand.dinerOf();
        kitchen = stand.kitchen;
        // On 0.3.9: one order handed over, one left on the shelf.
        handedBefore = await online("Ada");
        await toShelf(handedBefore.id);
        await kitchen.handOff(handedBefore.id as number, "card");
        shelvedBefore = await online("Bo");
        await toShelf(shelvedBefore.id);

        // THIS build, as an operator updates it, Forms & surveys ticked: the plan, then the update, allowing what it asks.
        const forms = addOnBundle("forms");
        const stagedAddOn = await stand.staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(forms.integrity)}`, forms.buffer);
        expect([200, 201], JSON.stringify(stagedAddOn.body).slice(0, 800)).toContain(stagedAddOn.status);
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
          addOns: [{ key: forms.key, version: forms.version }],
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

      it("queues nothing for a row from before, keeps no review, and reads the new settings' defaults", async () => {
        expect(from).toBe("0.3.9");
        expect(await reviewMails()).toEqual([]);
        expect(await stand.rows("forms_reviews")).toEqual([]);
        const row = await settings();
        expect([row["reviews_on"], row["reviews_public"], row["reviews_public_since"] ?? null]).toEqual([false, true, null]);
        for (const before of [handedBefore, shelvedBefore]) {
          const now = await order(before.id);
          expect([now["review_ask_from"] ?? null, Number(now["review_ask"] ?? 0), now["reviewed_at"] ?? null]).toEqual([null, 0, null]);
        }
        for (const sample of (await stand.rows("orders")).filter((o) => o["status"] === "picked_up")) expect(sample["review_ask_from"] ?? null).toBeNull();
      });

      it("never asks an order from before, even handed over after the update with asking on; asks one placed after", async () => {
        ok(await stand.staff.patch(`${stand.data("settings")}/${String((await settings()).id)}`, { values: { reviews_on: true } }));
        await kitchen.handOff(shelvedBefore.id as number, "cash");
        const handedAfter = await order(shelvedBefore.id);
        expect([handedAfter["status"], Number(handedAfter["review_ask"])]).toEqual(["picked_up", 0]);
        const placedAfter = await online("Cy");
        await toShelf(placedAfter.id);
        await kitchen.handOff(placedAfter.id as number, "card");
        const asked = await order(placedAfter.id);
        expect([asked["channel"], Number(asked["review_ask"]), String(asked["venue_id"])]).toEqual(["online", 1, String((await settings()).id)]);
        const queued = await until(async () => {
          const found = (await reviewMails()).filter((m) => String(m["order_id"]) === String(placedAfter.id));
          return found.length === 2 ? found : undefined;
        }, "the new order's review request and reminder", 60_000);
        expect(queued.map((m) => m["kind"]).sort()).toEqual(["review-reminder", "review-request"]);
        expect((await reviewMails()).filter((m) => String(m["order_id"]) !== String(placedAfter.id))).toEqual([]);
      }, 300_000);
    });
  });
});
