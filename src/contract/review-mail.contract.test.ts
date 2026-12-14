/**
 * THE REVIEW E-MAIL, ON EVERY ENGINE.
 *
 * The app installed on a BUILT Adminium with Forms & surveys ticked, its sample added at 11:40. Orders placed on the
 * order page's own door and made at the kitchen's, walked to the shelf and handed over by the kitchen. Then:
 *
 *   - the sample adds no review, so none can count in a live total, and no sample order is ever asked;
 *   - a new install asks nobody (the settings row is the owner's own) and shows reviews;
 *   - while it asks nobody, a picked-up order queues no review e-mail;
 *   - asking, an order placed online and picked up queues the request at 10:00 the next morning and the reminder
 *     four days after that, both about the kitchen;
 *   - none for an order whose box said no; none for an order the kitchen made without the "told them" tick; a
 *     manager's order for a known diner with the tick is asked; a cook cannot tick it, nor a manager afterwards;
 *   - a pickup taken back drops both;
 *   - at the request's hour the e-mail goes out with its stars, Adminium's stop link and the "alike" line (sent only
 *     on a public https address, which the kitchen is given while the requests go out: with none, Adminium sends no
 *     review mail at all); its link names
 *     the kitchen, refuses a review with an address in it, takes one review into Forms & surveys, waiting, stamps the
 *     order, and refuses a second;
 *   - a manager publishes it, and the order page's door reads it and the kitchen's totals;
 *   - once the order is reviewed, the reminder is never sent;
 *   - how new reviews go out: a new install checks each one first (taken, it waits, and the page is told so); in
 *     "publish at once, hold flagged ones" a review goes up at once and in the totals, and one the filter flags waits
 *     with the filter's reason, which the kitchen's door reads;
 *   - Delete, with a reason, is the Super Admin's: the kitchen's manager is not offered it, and is refused;
 *   - while the site shows no reviews the order page's key reads none (switched off, not missing), a review taken
 *     then stays private, and nobody can publish it, not even once the site shows reviews again.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons checkout are, and says why it skipped
 * otherwise. Its servers take the ports after `law.contract.test.ts`'s.
 */
import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumDiner } from "../data/adminiumDiner.ts";
import { AdminiumKitchen } from "../data/adminiumKitchen.ts";
import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";
import { ApiError, type OrderBody, type Row } from "../data/wire.ts";
import { DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { addDays, instantOf, venueDay } from "../lib/venueTime.ts";
import { EMAIL_EN } from "../manifest/emails.ts";
import { REVIEW_REMINDER_DAYS } from "../manifest/outbox.ts";
import { onStaffDocument } from "../staffConnection.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "../testing/contract-harness.ts";
import { ADMIN, standUp, type Stand } from "../testing/contract-stand.ts";

const why = missing() ?? missingAddOn("forms");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review mail contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_REVIEWS_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 270);

const TODAY = venueDay(DEMO_START, DEMO_ZONE);
const at = (time: string) => new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString();
/** 10:00 in the kitchen's own time, `days` after the day of a moment. */
const tenAfter = (moment: unknown, days: number) => instantOf(addDays(venueDay(Date.parse(String(moment)), DEMO_ZONE), days), "10:00", DEMO_ZONE);
const flat = (text: string) => text.replace(/[\s  ]+/g, " ").trim();

async function refusal(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("expected a refusal");
}

describe.skipIf(why !== null)(`the review e-mail on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let diner: AdminiumDiner;
      let keys = 0;
      const address = (who: string) => `${who}.review.${engine}@juniper-diners.dev`;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_review_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { addOns: ["forms"] });
        await stand.server.setClock(DEMO_START - 30_000);
        diner = await stand.dinerOf();
      }, 400_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      const settings = async (): Promise<Row> => (await stand.rows("settings"))[0]!;
      const setKitchen = async (values: Record<string, unknown>) => ok(await stand.staff.patch(`${stand.data("settings")}/${String((await settings()).id)}`, { values }));
      const order = async (id: unknown): Promise<Row> => (await stand.rows("orders")).find((o) => String(o.id) === String(id))!;
      const reviewMails = async (id: unknown): Promise<Row[]> => (await stand.messagesOf(id)).filter((m) => String(m["kind"]).startsWith("review-"));
      /** Each order its own slot from 13:30 on: a slot takes six, and this file makes more than six. */
      let slots = 0;
      const lemonade = async (): Promise<OrderBody> => {
        const menu = await diner.menu();
        const minutes = 13 * 60 + 30 + 15 * (slots++ % 16);
        const time = `${String(Math.floor(minutes / 60))}:${String(minutes % 60).padStart(2, "0")}`;
        return { values: { pickup_at: at(time) }, children: { order_items: [{ values: { menu_item_id: menu.items.find((d) => d["name"] === "Lemonade")!.id, qty: 1 } }] } };
      };
      /** Placed on the order page's door, paid at pickup. */
      const online = async (who: string, values: Record<string, unknown> = {}): Promise<Row> => {
        const body = await lemonade();
        const full = { ...body, values: { ...body.values, name: who, email: address(who.toLowerCase()), language: "en-US", ...values } };
        const quote = await diner.quote(full);
        keys += 1;
        return (await diner.place({ ...full, expect: { total: String(quote.data["total"]) } }, `review-${engine}-${String(keys)}-0123456789abcdefghij`)).data;
      };
      /** Walked to the shelf and handed over, by the kitchen's own door. */
      const pickUp = async (id: unknown, door: AdminiumKitchen = stand.kitchen): Promise<Row> => {
        for (const [from, to] of [["placed", "confirmed"], ["confirmed", "preparing"], ["preparing", "ready"]] as const) await door.move(id as number, from, to);
        await door.handOff(id as number, "card");
        return order(id);
      };
      /** Long enough for a producer to have queued one, if it would. */
      const nothingFor = async (id: unknown) => {
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        expect(await reviewMails(id)).toEqual([]);
      };
      const queuedFor = (id: unknown) =>
        until(async () => {
          const found = await reviewMails(id);
          return found.length === 2 ? found : undefined;
        }, "the review request and its reminder queued", 60_000);

      /**
       * Somebody holding one of the app's roles: their address and password. Never Forms & surveys' own roles
       * ("Forms manager" reads as /manager/). With `dashboard`, also Adminium's built-in Viewer, which opens the
       * dashboard and writes nothing.
       */
      const person = async (pattern: RegExp, email: string, name: string, dashboard = false) => {
        const roles = ok(await stand.staff.get<{ roles: { id: string; name: string }[] }>("/api/v1/roles")).roles;
        const role = roles.find((one) => pattern.test(one.name) && !/^forms/i.test(one.name));
        const viewer = roles.find((one) => one.name === "Viewer");
        expect([role, dashboard ? viewer : true], roles.map((one) => one.name).join(" | ")).not.toContain(undefined);
        const roleIds = dashboard ? [role!.id, viewer!.id] : [role!.id];
        const invited = ok(await stand.staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name, roleIds }), 201);
        const password = `${randomBytes(18).toString("base64url")}Aa1!`;
        ok(await new Caller(stand.server.base, { origin: stand.server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
        return { email, password, name };
      };
      /** Their kitchen screens: signed in to the screens, and the kitchen's door over that session. */
      const screensOf = async (who: { email: string; password: string; name: string }): Promise<AdminiumKitchen> => {
        const caller = new Caller(stand.server.base, { origin: stand.server.base });
        await caller.signInToScreens(who.email, who.password);
        const served = await caller.get("/apps/ordering/staff/surface-config.json");
        if (served.status !== 200) throw new Error(`${who.name}'s staff config: ${String(served.status)} ${JSON.stringify(served.body).slice(0, 400)}`);
        const cfg = (await loadStaffConfig({ hosted: true, base: "/apps/ordering/staff/", pathname: null, fetch: caller.fetchAs(), onDocument: onStaffDocument }))!;
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          fetchImpl: caller.fetchAs(),
        });
        const kitchen = new AdminiumKitchen(transport, cfg);
        await kitchen.config();
        return kitchen;
      };
      /** Their dashboard: signed in there, as the owner's order form writes. */
      const dashboardOf = async (who: { email: string; password: string }): Promise<Caller> => {
        const caller = new Caller(stand.server.base, { origin: stand.server.base });
        await caller.signIn(who.email, who.password);
        return caller;
      };
      /** An order made on the dashboard's order form: its values and one lemonade, by this server's relation. */
      const deskOrder = async (caller: Caller, values: Record<string, unknown>) => {
        const schema = ok(await stand.staff.get<{ model: { relations: { id: string; from: { tableId: string; columns: string[] } }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        const lines = schema.model.relations.find((r) => r.from.tableId === stand.ids["order_items"] && r.from.columns.join() === "order_id")!.id;
        const body = await lemonade();
        keys += 1;
        return caller.post<{ data: Row }>(stand.data("orders"), { values: { ...body.values, ...values }, children: { [lines]: body.children.order_items.map((l) => ({ values: l.values })) }, clientKey: `review-desk-${engine}-${String(keys)}-0123456789abcdef` });
      };

      it("adds no review with the sample, and asks no sample order", async () => {
        expect(await stand.rows("forms_reviews")).toEqual([]);
        expect(await stand.rows("forms_review_totals")).toEqual([]);
        const sample = (await stand.rows("orders")).filter((o) => o["status"] === "picked_up");
        expect(sample.length).toBeGreaterThan(10);
        // The sample keeps what it says: no moment asking started, so never asked.
        for (const o of sample) expect([o["review_ask_from"] ?? null, Number(o["review_ask"] ?? 0)]).toEqual([null, 0]);
        expect((await stand.rows("messages")).filter((m) => String(m["kind"]).startsWith("review-"))).toEqual([]);
      });

      it("starts asking nobody and showing reviews, and queues nothing for a pickup while it asks nobody", async () => {
        const row = await settings();
        expect([row["reviews_on"], row["reviews_public"], row["reviews_public_since"] ?? null]).toEqual([false, true, null]);
        // How new reviews go out: checked first, on every install (no seed writes the settings row), and not yet answered.
        expect([row["reviews_publish"], row["reviews_publish_asked"] ?? null]).toEqual(["check", null]);
        const made = await online("Ada");
        const picked = await pickUp(made.id);
        expect([picked["status"], picked["channel"], String(picked["venue_id"]), Number(picked["review_ask"])]).toEqual(["picked_up", "online", String(row.id), 1]);
        await nothingFor(made.id);
      }, 240_000);

      const KITCHEN_EMAIL = "kitchen@juniper-diners.dev";
      /** A live kitchen's public https address: the only kind Adminium makes a review mail's stop link on. */
      const PUBLIC_ORIGIN = "https://juniper.example";
      /**
       * The stand on that public address, then its clock at `at` and the Super Admin signed in again (the session has
       * run out by then, as a person's would), while `run` runs; its own address comes back after. The address comes
       * first: Adminium may send at the clock's move, and a mail it skips for the address stays skipped.
       */
      const publicAddress = async (at: number, run: () => Promise<void>) => {
        ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC_ORIGIN }));
        try {
          await stand.server.setClock(at);
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          await run();
        } finally {
          ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: stand.server.base }));
        }
      };
      let asked: Row;
      it("asking, queues the request at 10:00 the next morning and the reminder four days on, about the kitchen", async () => {
        // The kitchen's own address (the mails' footer).
        await setKitchen({ reviews_on: true, email: KITCHEN_EMAIL });
        // The e-mails' "alike" mark, worked out by the save that turned asking on.
        expect(Number((await settings())["reviews_shown"])).toBe(1);
        const made = await online("Bea");
        asked = await pickUp(made.id);
        expect([asked["channel"], Number(asked["review_ask"]), asked["review_ask_from"] === null]).toEqual(["online", 1, false]);
        const queued = await queuedFor(made.id);
        expect(queued.map((m) => [m["kind"], Date.parse(String(m["due"])), m["status"], m["to_address"]]).sort()).toEqual(
          [
            ["review-reminder", tenAfter(asked["picked_up_at"], 1 + REVIEW_REMINDER_DAYS), "queued", address("bea")],
            ["review-request", tenAfter(asked["picked_up_at"], 1), "queued", address("bea")],
          ].sort(),
        );
      }, 240_000);

      /** Three more, picked up now: their requests go out with Bea's, and each is answered under another setting. */
      const later: Record<"fay" | "gus" | "hal", Row> = {} as Record<"fay" | "gus" | "hal", Row>;
      it("asks three more diners, whose reviews come under the other settings", async () => {
        for (const who of ["Fay", "Gus", "Hal"] as const) {
          const made = await online(who);
          later[who.toLowerCase() as "fay" | "gus" | "hal"] = await pickUp(made.id);
          await queuedFor(made.id);
        }
      }, 300_000);

      it("queues none for an order whose box said no", async () => {
        const made = await online("Cy", { no_review_request: true });
        const picked = await pickUp(made.id);
        expect([picked["no_review_request"], Number(picked["review_ask"])]).toEqual([true, 0]);
        await nothingFor(made.id);
      }, 240_000);

      it("drops both when a pickup is taken back", async () => {
        const made = await online("Dee");
        await pickUp(made.id);
        await queuedFor(made.id);
        await stand.kitchen.move(made.id as number, "picked_up", "ready");
        expect(Number((await order(made.id))["review_ask"])).toBe(0);
        const left = await until(async () => {
          const found = await reviewMails(made.id);
          return found.every((m) => m["status"] !== "queued") ? found : undefined;
        }, "the review e-mails dropped", 60_000);
        expect(left.map((m) => m["status"])).toEqual(["skipped", "skipped"]);
      }, 240_000);

      let lea: { email: string; password: string; name: string };
      it("asks no order the kitchen made without the tick, and a manager's with it for a known diner", async () => {
        const cook = await screensOf(await person(/kitchen/i, `cook.review.${engine}@juniper-kitchen.dev`, "Cook"));
        lea = await person(/manager/i, `lea.review.${engine}@juniper-kitchen.dev`, "Lea", true);
        const manager = await dashboardOf(lea);
        const body = await lemonade();
        // Ada, who ordered online while the kitchen asked nobody: her account is known.
        const known = (await stand.rows("customers")).find((c) => c["email"] === address("ada"))!;
        // A phone order: the kitchen's, a phone order by its stamp, nobody's account, never asked.
        const phone = await cook.phoneOrder({ ...body, values: { ...body.values, name: "Eli", phone: "(555) 013-1212", email: address("eli") } }, `review-phone-${engine}-0123456789abcdef`);
        const phoned = await pickUp(phone.data.id);
        expect([phoned["channel"], phoned["customer_id"] ?? null, Number(phoned["review_ask"])]).toEqual(["phone", null, 0]);
        await nothingFor(phone.data.id);
        // A cook cannot say the diner was told.
        expect((await refusal(cook.phoneOrder({ ...body, values: { ...body.values, name: "Eli", email: address("eli"), told_reviews: true } }, `review-cook-${engine}-0123456789abcdef`))).status).toBeGreaterThanOrEqual(400);
        // A manager's order on the dashboard for a known diner, without the tick: not asked.
        const untold = await deskOrder(manager, { name: "Ada", email: address("ada"), customer_id: known.id });
        expect(untold.status, JSON.stringify(untold.body).slice(0, 600)).toBe(201);
        const untoldRow = await pickUp(untold.body.data.id);
        expect([untoldRow["channel"], untoldRow["told_reviews"], Number(untoldRow["review_ask"])]).toEqual(["phone", false, 0]);
        await nothingFor(untold.body.data.id);
        // …and nobody ticks it afterwards: it is said at the sale.
        const late = await manager.patch(`${stand.data("orders")}/${String(untold.body.data.id)}`, { values: { told_reviews: true } });
        expect(late.status).toBeGreaterThanOrEqual(400);
        // With it: asked.
        const told = await deskOrder(manager, { name: "Ada", email: address("ada"), customer_id: known.id, told_reviews: true });
        expect(told.status, JSON.stringify(told.body).slice(0, 600)).toBe(201);
        const toldRow = await pickUp(told.body.data.id);
        expect([toldRow["channel"], toldRow["told_reviews"], Number(toldRow["review_ask"])]).toEqual(["phone", true, 1]);
        expect((await queuedFor(told.body.data.id)).map((m) => m["to_address"])).toEqual([address("ada"), address("ada")]);
      }, 400_000);

      let token: string;
      it("sends the request at its hour, with its stars, its way to say no and the alike line; its link names the kitchen", async () => {
        const before = await stand.mailCount();
        const subject = EMAIL_EN["review-request"].subject.replace("{{appName}}", String((await settings())["venue_name"]));
        // Adminium sends a review mail only with a stop link, and makes one only on a public https address, as a live
        // kitchen's is; the stand's own address comes back once the requests are out (Fay's, Gus's and Hal's too).
        let mails: Awaited<ReturnType<Stand["mailsTo"]>>;
        await publicAddress(tenAfter(asked["picked_up_at"], 1) + 60_000, async () => {
          // A wait that runs out says where Bea's request stands in Adminium's queue.
          mails = await stand.mailsTo(address("bea"), before, 1, 180_000).catch(async (e: unknown) => {
            throw new Error(`${String(e)}; the queue: ${JSON.stringify(await reviewMails(asked.id))}`);
          });
          for (const who of ["fay", "gus", "hal"]) await stand.mailsTo(address(who), before, 1, 180_000);
        });
        const mail = mails!.find((m) => m.subject === subject)!;
        expect(mail, mails!.map((m) => m.subject).join(" | ")).toBeDefined();
        const words = flat(mail.text);
        expect(words).toContain(String(asked["number"]));
        expect(words).toContain(EMAIL_EN.review.alike);
        // Adminium's stop link, and never the line to write instead: a mail that could carry none is not sent at all.
        expect(words).toContain(EMAIL_EN.review.stop);
        expect(words).not.toContain(EMAIL_EN.review.noStop.replace("{{legal.business.email}}", KITCHEN_EMAIL));
        expect(words).toContain(String((await settings())["address"]));
        for (const star of [1, 2, 3, 4, 5]) expect(mail.html).toContain(`star=${String(star)}`);
        token = /\/review#([A-Za-z0-9_.-]{40,})/.exec(mail.html)?.[1] ?? "";
        expect(token, mail.html.slice(0, 2000)).not.toBe("");
        const open = await diner.readReviewLink(token);
        expect([open.open, open.reviewedAt, open.about]).toEqual([true, null, String((await settings())["venue_name"])]);
      }, 300_000);

      it("refuses a review with an address in it, takes one, waiting, stamps the order, and refuses a second", async () => {
        const address_ = await refusal(diner.sendReviewLink(token, { stars: 5, title: null, body: "See https://juniper.example for more." }));
        expect(address_.code).toBe("PUBLIC_WRITE_REJECTED");
        expect(await stand.rows("forms_reviews")).toEqual([]);
        // Checked first: it waits, and the page is told so.
        expect(await diner.sendReviewLink(token, { stars: 5, title: "Still cold", body: "The lemonade was cold and the line was short." })).toEqual({ state: "waiting" });
        const review = await until(async () => (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(asked.id)), "the review in Forms", 30_000);
        expect([review["state"], Number(review["stars"]), review["title"], review["about_name"], review["about_table"]]).toEqual(["waiting", 5, "Still cold", String((await settings())["venue_name"]), "settings"]);
        expect((await order(asked.id))["reviewed_at"]).not.toBeNull();
        expect((await refusal(diner.sendReviewLink(token, { stars: 1, title: null, body: null }))).status).toBeGreaterThanOrEqual(400);
        expect((await diner.readReviewLink(token)).open).toBe(false);
        expect((await stand.rows("forms_reviews")).filter((r) => String(r["subject_key"]) === String(asked.id))).toHaveLength(1);
      }, 120_000);

      it("is published by a manager, and the order page's door reads it and the kitchen's totals", async () => {
        const review = (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(asked.id))!;
        ok(await stand.staff.patch(`${stand.data("forms_reviews")}/${String(review.id)}`, { values: { state: "published" } }));
        const source = (await stand.dinerOf()).reviewSource();
        const totals = await until(async () => (await source.totals(null)) ?? undefined, "the kitchen's totals", 30_000);
        expect([totals.count, totals.sum]).toEqual([1, 5]);
        const page = await source.page({ about: null, stars: null, offset: 0, limit: 10, after: null });
        expect(page.list.map((r) => [r.stars, r.title])).toEqual([[5, "Still cold"]]);
      }, 120_000);

      it("never sends the reminder once the order is reviewed", async () => {
        const before = await stand.mailCount();
        // On a public address, where Adminium would send it: skipped because the order is reviewed, not for the address.
        let reminder: Row = {} as Row;
        await publicAddress(tenAfter(asked["picked_up_at"], 1 + REVIEW_REMINDER_DAYS) + 60_000, async () => {
          reminder = await until(async () => {
            const found = (await reviewMails(asked.id)).find((m) => m["kind"] === "review-reminder");
            return found !== undefined && found["status"] !== "queued" ? found : undefined;
          }, "the reminder to leave the queue", 180_000);
        });
        expect(reminder["status"], JSON.stringify(reminder)).toBe("skipped");
        const subject = EMAIL_EN["review-reminder"].subject.replace("{{appName}}", String((await settings())["venue_name"]));
        await new Promise((resolve) => setTimeout(resolve, 3_000));
        const inbox = (await (await fetch(`${stand.server.sink}/messages`)).json()) as { to: string[]; subject: string }[];
        expect(inbox.slice(before).filter((m) => m.to.includes(address("bea")) && m.subject === subject)).toEqual([]);
      }, 300_000);

      /** The link in the request e-mail one of the three got (it went out with Bea's). */
      const linkOf = async (who: "fay" | "gus" | "hal"): Promise<string> => {
        const subject = EMAIL_EN["review-request"].subject.replace("{{appName}}", String((await settings())["venue_name"]));
        const mail = (await stand.mailsTo(address(who), 0, 1, 60_000)).find((m) => m.subject === subject)!;
        const link = /\/review#([A-Za-z0-9_.-]{40,})/.exec(mail.html)?.[1] ?? "";
        expect(link, mail.html.slice(0, 1000)).not.toBe("");
        return link;
      };
      const reviewOf = async (order: Row): Promise<Row> =>
        until(async () => (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(order.id)), `the review of order ${String(order.id)}`, 30_000);

      let flagged: Row;
      it("publishes at once where the kitchen says so, into the totals, and holds one the filter flags, saying why", async () => {
        await setKitchen({ reviews_publish: "hold" });
        expect(await diner.sendReviewLink(await linkOf("fay"), { stars: 4, title: null, body: "Ready on time, and the lemonade was cold." })).toEqual({ state: "published" });
        expect((await reviewOf(later.fay))["state"]).toBe("published");
        const totals = await until(async () => {
          const now = await (await stand.dinerOf()).reviewSource().totals(null);
          return now !== null && now.count === 2 ? now : undefined;
        }, "Fay's review in the totals", 30_000);
        expect([totals.count, totals.sum]).toEqual([2, 9]);
        expect(await diner.sendReviewLink(await linkOf("gus"), { stars: 5, title: null, body: "BEST LEMONADE ON JUNCTION AVE, EVERY SINGLE TIME" })).toEqual({ state: "waiting" });
        flagged = await reviewOf(later.gus);
        expect(flagged["state"]).toBe("waiting");
        const holds = await stand.kitchen.reviewHolds([String(flagged.id), String((await reviewOf(later.fay)).id)]);
        expect(holds.get(String(flagged.id))).toEqual({ id: String(flagged.id), reasons: ["shouting"], private: null, mode: "hold", held: true });
        expect(holds.get(String((await reviewOf(later.fay)).id))).toMatchObject({ private: null, mode: "hold", held: false });
      }, 300_000);

      it("deletes a review for good with a reason: the Super Admin's to do, never the kitchen's manager's", async () => {
        const manager = await screensOf(lea);
        expect(await manager.mayDeleteReviews()).toBe(false);
        await expect(manager.deleteReview(flagged.id, "looks-fake")).rejects.toMatchObject({ status: 403 });
        expect((await stand.rows("forms_reviews")).some((r) => String(r.id) === String(flagged.id))).toBe(true);
        // The Super Admin's screens as they open after the sign-in above: the write token is that session's.
        const admin = await stand.kitchenAgain();
        expect(await admin.mayDeleteReviews()).toBe(true);
        await admin.deleteReview(flagged.id, "looks-fake");
        expect((await stand.rows("forms_reviews")).some((r) => String(r.id) === String(flagged.id))).toBe(false);
      }, 300_000);

      it("while the site shows none: the key reads none, switched off; a review taken then stays private, for good", async () => {
        await setKitchen({ reviews_public: false });
        // The order page's own door, watched: what Adminium answers it.
        const codes: string[] = [];
        const served = ok(await new Caller(stand.server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string> }>("/apps/ordering/customer/surface-config.json"));
        const watched = new AdminiumDiner(
          { baseUrl: stand.server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }) },
          {
            fetch: async (input, init) => {
              const headers = new Headers(init?.headers);
              headers.set("origin", stand.server.base);
              const res = await fetch(input, { ...init, headers });
              if (!res.ok) codes.push(`${String(res.status)} ${String(((await res.clone().json()) as { error?: { code?: string } }).error?.code)}`);
              return res;
            },
            storage: null,
          },
        );
        expect(await watched.reviewSource().totals(null)).toBeNull();
        expect(codes).toEqual(["403 PUBLIC_SWITCHED_OFF"]);
        expect(await diner.sendReviewLink(await linkOf("hal"), { stars: 3, title: null, body: "Fine, a little late." })).toEqual({ state: "waiting" });
        const kept = await reviewOf(later.hal);
        expect((await stand.kitchen.reviewHolds([String(kept.id)])).get(String(kept.id))).toMatchObject({ private: "site-off", held: false });
        const publish = () => stand.staff.patch(`${stand.data("forms_reviews")}/${String(kept.id)}`, { values: { state: "published" } });
        expect((await publish()).status).toBe(403);
        await setKitchen({ reviews_public: true });
        expect((await publish()).status).toBe(403);
        expect((await reviewOf(later.hal))["state"]).toBe("waiting");
      }, 300_000);
    });
  });
});
