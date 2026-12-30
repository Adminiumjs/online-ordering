/**
 * ONLINE ORDERING'S UPDATE CONTRACT: THE LAST RELEASE, UPDATED IN PLACE (0.3.14 too).
 *
 * On SQLite, Postgres and MySQL, along the path a kitchen takes:
 *
 *   1. install the RELEASED 0.3.14 — the published package's own bytes
 *      (`CONTRACT_FROM_TARBALL`), refused unless they hash to what
 *      RELEASES.json recorded — on the Adminium it was released for
 *      (`CONTRACT_FROM_ADMINIUM`, 0.4.17);
 *   2. its own sample, added at the demo's moment (11:40);
 *   3. a kitchen at work in 0.3.14, through its own doors: one order walked
 *      to the shelf and left there, one handed over for cash;
 *   4. ADMINIUM UPGRADED IN PLACE: that Adminium stopped, and the one this
 *      build needs (`ADMINIUM_REPO`) started on the same data directory,
 *      secret and database — the app still 0.3.14, and nothing in its tables
 *      moved by the upgrade;
 *   5. ENGINE FIRST: a diner's address put on the do-not-email list, and
 *      0.3.14's confirmation of an order placed online still reaches them
 *      (every kind it sends is service mail);
 *   6. every table of the app read straight from the database (each value as
 *      the engine spells it, each column as the engine declares it) and over
 *      HTTP: the snapshot;
 *   7. THIS build uploaded: the plan is exactly the new tables, columns and
 *      list values named below — nothing dropped, renamed or rewritten — and
 *      it applies;
 *   8. every row that was there is unchanged, byte for byte: every order's
 *      tax and total are the cents 0.3.14 stored; every column declaration
 *      too; nothing written in the consent log;
 *   9. THE APP NEXT: the confirmation still reaches the diner on the
 *      do-not-email list;
 *  10. ONE WRITE ON AN OLD ROW: the order left on the shelf under 0.3.14 is
 *      handed over for cash, exactly as a 0.3.14 kitchen screen sends it, and
 *      its money is what it was;
 *  11. THE SAMPLE ON UPDATE: the update adds no sample rows; removing the
 *      sample afterwards keeps what the kitchen itself moved.
 *
 * It runs twice on each engine: as above, and once more with Offers & gift
 * cards and Inventory installed BEFORE the update and connected by it. Then
 * the same must hold — connecting an add-on writes nothing into the kitchen's
 * rows.
 *
 * It runs where the plain contract runs, with the published package of the
 * release it updates and a built checkout of the Adminium that release was
 * made for; `ADMINIUM_REQUIRE_CONTRACT=1` makes a missing one a failure. Its
 * servers take ports from `CONTRACT_UPDATE_PORT_BASE`.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumDiner } from "../data/adminiumDiner.ts";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { instantOf, venueDay } from "../lib/venueTime.ts";
import { TABLES } from "../manifest/tables.ts";
import { addOnBundle, appBundle, boot, Caller, ENGINES, FROM_ADMINIUM, missing, missingAddOn, ok, PORTS_PER_ENGINE, rawTables, releasedBundle, releasedMissing, until, type Engine, type RawTable, type Server } from "../testing/contract-harness.ts";

type Row = Record<string, unknown> & { id: number };

const REQUIRED = ["1", "true"].includes(process.env["ADMINIUM_REQUIRE_CONTRACT"] ?? "");
const why = missing() ?? releasedMissing();
if (why !== null && REQUIRED) throw new Error(`the update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_UPDATE_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 65);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const PREFIX = "ordering_";

const released = why === null ? releasedBundle() : null;
const FROM = released?.version ?? "0.3.14";
const TO = why === null ? appBundle().version : "0.3.16";

/**
 * What this build adds to the release's tables, from the manifest: the way to the door, with its areas and the
 * addresses a diner keeps; and, from 0.3.14, what of a payment may still go back (0.3.15). The update's plan must be
 * exactly this.
 */
const NEW_TABLES = ["customer_addresses", "delivery_areas"];
/** …what 0.3.15 brought, on the way from the release before it: what an order costs once money was given back before its pickup. */
const FROM_0314 = FROM === "0.3.14";
const GIVEN_BACK = ["asked_again", "charged", "charged_tax", "given_before", "paid_in", "receipt_net"];
const NEW_COLUMNS: Record<string, string[]> = {
  settings: ["delivery_on", "door_card", "door_cash", "door_way", "fee_taxed", "tax_on_fee"],
  orders: [
    ...(FROM_0314 ? [...GIVEN_BACK, "asked_then"] : []),
    ...["address_line1", "address_line2", "address_open", "again_on", "area_fee", "area_free_from", "area_id", "area_least", "area_name", "area_on", "back_said", "country"],
    ...["deliver_at", "deliver_on", "delivery_day", "delivery_ended_at", "delivery_fee", "delivery_note", "delivery_stage", "delivery_state", "door_amount", "door_as", "door_asked", "door_note"],
    ...["door_told", "door_way", "elsewhere_after", "elsewhere_then", "fee_charged", "fee_net", "fee_rate", "fee_said", "fee_said_tax", "fee_tax", "fee_taxed", "food_net", "food_said_tax", "food_tax"],
    ...["may_cook", "may_start", "next_round", "on_way_at", "over_on", "postcode", "town", "under_least", "van_receipt", "way", "way_minutes", "way_ok"],
    ...["window_from", "window_to"],
  ].sort(),
  payment_refunds: ["again_then", "points_amount"],
  ...(FROM_0314 ? { payments: ["may_return"] } : {}),
};
const NEW_ENUM_VALUES: Record<string, Record<string, string[]>> = {
  orders: { status: ["on_way", "delivered"] },
  messages: { kind: ["delivery-confirmation", "delivery-confirmation-phone", "delivery-cancelled", "delivery-not-delivered", "delivery-receipt"] },
};
/** The columns that need no value any more: none this time. */
const NULLABLE: Record<string, string[]> = {};
/** The new columns the update fills on the rows already there: what it works out of what was there, and what a column says by itself. */
const FILLED: Record<string, string[]> = {
  settings: ["door_cash", "door_way", "fee_taxed", "tax_on_fee"],
  orders: [
    ...GIVEN_BACK,
    ...["address_open", "back_said", "delivery_fee", "door_amount", "door_as", "elsewhere_after", "fee_charged", "fee_net", "fee_rate", "fee_said", "fee_said_tax", "fee_tax", "fee_taxed"],
    ...["food_net", "food_said_tax", "food_tax", "may_cook", "may_start", "under_least", "way", "way_ok"],
  ],
  payment_refunds: ["points_amount"],
  payments: ["may_return"],
};
/** A no as each engine spells a yes/no column's value read straight from the database. */
const NO = ["0", "false", "f"];
/** The new yes/no columns a row that was there holds a no in: nothing is brought until a manager says so. */
const NO_COLUMNS = ["delivery_on", "door_card", "next_round"];
const TODAY = venueDay(DEMO_START, DEMO_ZONE);

const yesNoColumns = (ref: string): string[] => (TABLES.find((t) => t.ref === ref)?.columns ?? []).filter((c) => c.type === "bool").map((c) => c.ref);
const realNow = () => performance.timeOrigin + performance.now();

const addOnsWhy = missingAddOn("offers") ?? missingAddOn("inventory");

const RUNS = [
  { id: "plain", addOns: false, title: "" },
  { id: "addons", addOns: true, title: ", with Offers & gift cards and Inventory installed before the update" },
] as const;

describe.skipIf(why !== null)(`the update of a live ${FROM} kitchen to ${TO}${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    RUNS.forEach((run, r) => {
      describe.skipIf(!available || (run.addOns && addOnsWhy !== null))(`on ${engine}${run.title}`, () => {
        const port = PORT_BASE + (index * RUNS.length + r) * PORTS_PER_ENGINE;
        const database = `oo_update_${run.id}_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`;
        let server: Server;
        let staff: Caller;
        let connectionId = "";
        let tableIds: Record<string, string> = {};
        let before: Record<string, RawTable> = {};
        let beforeHttp: Record<string, Row[]> = {};
        let sampleBefore = { loaded: false, total: 0 };
        /** What the kitchen did in the release: the rows the later steps come back to. */
        const made = { shelf: 0, handed: 0 };
        const startedAt = realNow();
        const kitchen = mkdtempSync(join(tmpdir(), `oo-update-${run.id}-${engine}-`));
        const ran = { from: "", to: "" };

        const signIn = async () => {
          staff = new Caller(server.base, { origin: server.base });
          await staff.signIn(ADMIN.email, ADMIN.password);
          const connections = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections"));
          connectionId = connections.connections.find((c) => c.name === "northwind")!.id;
          return ok(await staff.get<{ version: string }>("/api/v1/healthz")).version;
        };
        const learnTables = async () => {
          const schema = ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${connectionId}/schema`));
          tableIds = Object.fromEntries(schema.model.tables.map((t) => [t.name, t.id]));
        };
        const dataOf = (table: string) => `/api/v1/data/${connectionId}/${encodeURIComponent(tableIds[table]!)}`;
        const data = (ref: string) => dataOf(`${PREFIX}${ref}`);
        const rowsOf = async (table: string): Promise<Row[]> => {
          const out: Row[] = [];
          for (let offset = 0; ; offset += 200) {
            const page = ok(await staff.get<{ data: Row[] }>(`${dataOf(table)}?limit=200&offset=${String(offset)}`)).data;
            out.push(...page);
            if (page.length < 200) return out.sort((a, b) => Number(a.id) - Number(b.id));
          }
        };
        const rows = (ref: string) => rowsOf(`${PREFIX}${ref}`);
        const row = async (ref: string, id: number) => (await rows(ref)).find((found) => Number(found.id) === id)!;
        const appRefs = () => Object.keys(tableIds).filter((name) => name.startsWith(PREFIX) && name !== `${PREFIX}sample_data`).map((name) => name.slice(PREFIX.length));
        const all = async () => Object.fromEntries(await Promise.all(appRefs().map(async (ref) => [ref, await rows(ref)] as const)));
        const raw = () => rawTables(engine as Engine, port, database, PREFIX);
        const sample = async () => ok(await staff.get<{ loaded: boolean; total: number }>("/api/v1/apps/ordering/sample-data"));
        const upload = async (kind: "add-ons" | "apps", bundle: { buffer: Buffer; integrity: string }) => {
          const reply = await staff.post(`/api/v1/${kind}/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
          expect([200, 201], JSON.stringify(reply.body).slice(0, 800)).toContain(reply.status);
        };
        const move = async (id: number, values: Record<string, unknown>) => {
          const reply = await staff.patch(`${data("orders")}/${String(id)}`, { values });
          expect(reply.status, JSON.stringify(reply.body).slice(0, 800)).toBe(200);
        };
        /** The money of an order, as Adminium keeps it. */
        const money = (order: Row) => [Number(order["subtotal"]), Number(order["tax"]), Number(order["total"])];
        /** A diner on the do-not-email list, who orders online before the update and after it. */
        const stopped = `stop.${run.id}.${engine}@juniper-diners.dev`;
        /**
         * An order placed on the order page, through the public API as the installed version's page sends it (no
         * newsletter tick); its confirmation once the outbox is done with it, and the email if one went.
         */
        const orderOnline = async (email: string, time: string) => {
          const served = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string> }>("/apps/ordering/customer/surface-config.json"));
          const originFetch: typeof fetch = (input, init) => {
            const headers = new Headers(init?.headers);
            headers.set("origin", server.base);
            return fetch(input, { ...init, headers });
          };
          const diner = new AdminiumDiner(
            { baseUrl: server.base, publishableKey: served.publishableKey, ...(served.tables === undefined ? {} : { tables: served.tables }), ...(served.publicKeys === undefined ? {} : { publicKeys: served.publicKeys }) },
            { fetch: originFetch, storage: null },
          );
          const menu = await diner.menu();
          const body = {
            values: { name: "Vera", email, language: "en-US", pickup_at: new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString() },
            children: { order_items: [{ values: { menu_item_id: menu.items.find((d) => d["name"] === "Lemonade")!.id, qty: 1 } }] },
          };
          const quote = await diner.quote(body);
          const sinkBefore = ((await (await fetch(`${server.sink}/messages`)).json()) as unknown[]).length;
          const made = await diner.place({ ...body, expect: { total: String(quote.data["total"]) } }, `${run.id}-${engine}-${time}-0123456789abcdef`.replace(/[^A-Za-z0-9-]/g, ""));
          const message = await until(async () => (await rows("messages")).find((m) => m["order_id"] === made.data.id && m["kind"] === "order-confirmation" && m["status"] !== "queued"), `the confirmation to ${email}`, 150_000);
          const status = `${String(message["status"])}${message["skip_reason"] ? `: ${String(message["skip_reason"])}` : ""}${message["error"] ? `: ${String(message["error"])}` : ""}`;
          const mail = message["status"] === "sent" ? await until(async () => ((await (await fetch(`${server.sink}/messages`)).json()) as { to: string[]; subject: string }[]).slice(sinkBefore).find((m) => m.to.includes(email)), `the mail to ${email}`, 60_000) : undefined;
          return { status, subject: mail?.subject ?? null, number: String(made.data["number"]) };
        };

        beforeAll(async () => {
          server = await boot(engine as Engine, port, DEMO_START - 60_000, { database, adminium: FROM_ADMINIUM, keep: kitchen });
          ran.from = await signIn();
          ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        }, 240_000);

        afterAll(async () => {
          await server?.stop();
          rmSync(kitchen, { recursive: true, force: true });
          rmSync(join(tmpdir(), `adminium-e2e-source-sqlite-${String(port)}.db`), { force: true });
        });

        // ── the release, at work ──────────────────────────────────────────────

        it(`installs the RELEASED ${FROM} — the published package, byte for byte — on the Adminium it was released for`, async () => {
          const app = released!;
          await upload("apps", app);
          const body = { key: app.key, version: app.version, connectionId };
          const plan = ok(await staff.post<{ plan: { installable: boolean; checksum: string } }>("/api/v1/apps/plan", body)).plan;
          expect(plan.installable).toBe(true);
          ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum }));
          await learnTables();
          expect(appRefs().sort()).toEqual(TABLES.map((t) => t.ref).filter((ref) => !NEW_TABLES.includes(ref)).sort());
        }, 180_000);

        it(`adds ${FROM}'s own sample at the demo's moment`, async () => {
          await server.setClock(DEMO_START, true);
          ok(await staff.post("/api/v1/apps/ordering/sample-data"));
          await until(async () => ((await sample()).loaded ? true : undefined), "the sample to be added");
          await server.setClock(DEMO_START);
          expect((await rows("orders")).length).toBeGreaterThan(50);
        }, 240_000);

        it(`lets the kitchen work in ${FROM}, through its own doors: one order to the shelf, one handed over for cash`, async () => {
          const orders = await rows("orders");
          const walk = async (from: string, to: string[]): Promise<number> => {
            const found = orders.find((o) => o["status"] === from && Number(o.id) !== made.shelf && Number(o.id) !== made.handed)!;
            expect(found, `an order that is ${from}`).toBeDefined();
            for (const status of to) await move(Number(found.id), status === "picked_up" ? { status, paid_method: "cash" } : { status });
            return Number(found.id);
          };
          const next: Record<string, string[]> = { placed: ["confirmed", "preparing", "ready"], confirmed: ["preparing", "ready"], preparing: ["ready"], ready: [] };
          const open = (taken: number) => orders.find((o) => String(o["status"]) in next && Number(o.id) !== taken)!;
          const first = open(0);
          made.shelf = await walk(String(first["status"]), next[String(first["status"])]!);
          const second = open(made.shelf);
          made.handed = await walk(String(second["status"]), [...next[String(second["status"])]!, "picked_up"]);
          expect((await row("orders", made.shelf))["status"]).toBe("ready");
          const handed = await row("orders", made.handed);
          expect([handed["status"], handed["paid_method"]]).toEqual(["picked_up", "cash"]);
        }, 120_000);

        // ── Adminium upgraded ─────────────────────────────────────────────────

        it("upgrades Adminium in place to the one this build needs, on the same data, the app still at its release", async () => {
          const rawUnder = await raw();
          await server.stop();
          server = await boot(engine as Engine, port, Math.round(DEMO_START + (realNow() - startedAt)), { database, keep: kitchen });
          ran.to = await signIn();
          console.info(`[upgrade, ${engine}${run.title}] Adminium ${ran.from} → ${ran.to}`);
          // This build may need no newer Adminium than the release did: then it is a restart on the same data.
          expect(ran.to.split(".").map(Number)[2]!).toBeGreaterThanOrEqual(ran.from.split(".").map(Number)[2]!);
          const apps = ok(await staff.get<{ apps: { key: string; version: string; connectionId: string }[] }>("/api/v1/apps"));
          expect(apps.apps.filter((a) => a.key === "ordering").map((a) => [a.version, a.connectionId])).toEqual([[FROM, connectionId]]);
          // The upgrade itself writes nothing into the app's tables.
          expect(await raw()).toEqual(rawUnder);
        }, 300_000);

        it(`still sends ${FROM}'s confirmation to a diner on the do-not-email list: it is service mail`, async () => {
          // Where emailed links point, and the order page open: what a kitchen had set up before.
          ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
          ok(await staff.put("/api/v1/public-api", { enabled: true }));
          const added = ok(await staff.post<{ data: { added: number } }>("/api/v1/consent/stop-list", { addresses: [stopped] })).data;
          expect(added.added).toBe(1);
          const sent = await orderOnline(stopped, "19:00");
          expect(sent).toEqual({ status: "sent", subject: expect.stringContaining(sent.number), number: sent.number });
        }, 300_000);

        it.skipIf(!run.addOns)("installs Offers & gift cards and Inventory beside the kitchen, and writes nothing into the kitchen's rows", async () => {
          const rawUnder = await raw();
          for (const key of ["inventory", "offers"]) {
            const addOn = addOnBundle(key);
            await upload("add-ons", addOn);
            const installed = await staff.post("/api/v1/add-ons", { key, version: addOn.version, attachTo: [] });
            expect(installed.status, JSON.stringify(installed.body).slice(0, 1200)).toBeLessThan(300);
          }
          expect(await raw()).toEqual(rawUnder);
        }, 300_000);

        it("reads every table of the app, straight from the database and over HTTP, once nothing is moving", async () => {
          await until(
            async () => {
              const a = await raw();
              await new Promise((resolve) => setTimeout(resolve, 3_000));
              const b = await raw();
              return JSON.stringify(a) === JSON.stringify(b) ? (before = b) : undefined;
            },
            "the database to be still",
            120_000,
          );
          await learnTables();
          beforeHttp = await all();
          expect(Object.keys(beforeHttp).sort()).toEqual(TABLES.map((t) => t.ref).filter((ref) => !NEW_TABLES.includes(ref)).sort());
          sampleBefore = await sample();
          expect(sampleBefore.loaded).toBe(true);
        }, 180_000);

        // ── the update ────────────────────────────────────────────────────────

        let plan: {
          installable: boolean;
          checksum: string;
          problems: unknown[];
          tables: { ref: string; table: string; class: string; action: string; edits: { kind: string; column: string; values?: string[] }[]; blocked: unknown[]; renameExistingTo?: string }[];
          addOns?: { key: string; need: string; action: string | null }[];
        };

        it(`plans the update to ${TO}: what it needs to bring an order to the door; nothing dropped, renamed or rewritten`, async () => {
          const app = appBundle();
          await upload("apps", app);
          plan = ok(await staff.post<{ plan: typeof plan }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
          console.info(
            `[update plan, ${engine}${run.title}] ` +
              JSON.stringify({
                installable: plan.installable,
                problems: plan.problems,
                changed: plan.tables.filter((t) => t.action !== "reuse" || t.edits.length > 0 || t.blocked.length > 0).map((t) => ({ ref: t.ref, action: t.action, edits: t.edits, blocked: t.blocked })),
                addOns: plan.addOns?.map((a) => ({ key: a.key, need: a.need, action: a.action })),
              }),
          );
          expect([plan.installable, plan.problems]).toEqual([true, []]);
          const byRef = Object.fromEntries(plan.tables.map((t) => [t.ref, t]));
          expect(Object.keys(byRef).sort()).toEqual(TABLES.map((t) => t.ref).sort());
          for (const ref of NEW_TABLES) expect([ref, byRef[ref]!.action, byRef[ref]!.table, byRef[ref]!.class]).toEqual([ref, "create", `${PREFIX}${ref}`, "new"]);
          for (const ref of Object.keys(beforeHttp)) {
            const planned = byRef[ref]!;
            // The app's own table, kept where it is, under its name.
            expect([ref, planned.action, planned.class, planned.table, planned.renameExistingTo, planned.blocked]).toEqual([ref, "reuse", "own-leftover", `${PREFIX}${ref}`, undefined, []]);
            // Only additions: a column, a value of a list, a column that may stay empty. Never one changed in type or width.
            expect([ref, planned.edits.filter((e) => e.kind === "add-column").map((e) => e.column).sort()]).toEqual([ref, NEW_COLUMNS[ref] ?? []]);
            expect([ref, Object.fromEntries(planned.edits.filter((e) => e.kind === "enum-values").map((e) => [e.column, e.values]))]).toEqual([ref, NEW_ENUM_VALUES[ref] ?? {}]);
            expect([ref, planned.edits.filter((e) => !["add-column", "enum-values"].includes(e.kind)).map((e) => [e.kind, e.column])]).toEqual([ref, (NULLABLE[ref] ?? []).map((column) => ["drop-not-null", column])]);
          }
        }, 120_000);

        it(`updates in place to ${TO}, as planned`, async () => {
          const allowed: Record<string, unknown> = {
            planChecksum: plan.checksum,
            // The box "Allow this public access" starts ticked for a kitchen whose order page is open.
            publicAccess: true,
            // The kitchen that set the add-ons up first connects them as it updates.
            ...(run.addOns ? { addOns: ["inventory", "offers"].map((key) => ({ key, version: addOnBundle(key).version })) } : {}),
          };
          // What the new version lets a diner's page and the kitchen's roles do more is the operator's to allow: asked for by name.
          const asked: string[] = [];
          const send = () => staff.post<{ from: string; to: string; app: { version: string; schema?: { created: string[] }; rules?: { skipped: unknown[] } }; error?: { details?: { reason?: string } } }>("/api/v1/apps/ordering/update", allowed);
          let reply = await send();
          while (reply.status !== 200 && asked.length < 5) {
            const reason = String(reply.body.error?.details?.reason);
            const answer = { PUBLIC_ACCESS_REQUIRED: "publicAccess", PUBLIC_ACCESS: "publicAccess", PUBLIC_WIDER: "publicWider", ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables" }[reason];
            if (answer === undefined || answer in allowed) break;
            asked.push(reason);
            allowed[answer] = true;
            reply = await send();
          }
          console.info(`[update asks, ${engine}${run.title}] ${asked.join(", ")}`);
          expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
          const updated = reply.body;
          console.info(`[update reply, ${engine}${run.title}] ${JSON.stringify({ from: updated.from, to: updated.to, schema: updated.app.schema, rulesSkipped: updated.app.rules?.skipped })}`);
          expect([updated.from, updated.to, updated.app.version]).toEqual([FROM, TO, TO]);
          expect([...(updated.app.schema?.created ?? [])].sort()).toEqual(NEW_TABLES.map((t) => `${PREFIX}${t}`).sort());
          expect(JSON.stringify(updated.app.rules?.skipped ?? [])).toBe("[]");
          await learnTables();
          const staffConfig = ok(await staff.get<{ addOns?: Record<string, unknown> }>("/apps/ordering/staff/surface-config.json"));
          expect(Object.keys(staffConfig.addOns ?? {}).sort()).toEqual(run.addOns ? ["inventory", "offers"] : []);
        }, 240_000);

        it("keeps every row that was there, byte for byte — every order's tax and total the cents it stored — and every column as it was; the new ones hold nothing but what the update fills", async () => {
          const after = await raw();
          const added: Record<string, string[]> = {};
          const redeclared: string[] = [];
          for (const [name, was] of Object.entries(before)) {
            const now = after[name];
            expect(now, `${name} is still there`).toBeDefined();
            expect([name, now!.key]).toEqual([name, was.key]);
            added[name] = Object.keys(now!.columns).filter((c) => !(c in was.columns)).sort();
            const widened = [...Object.keys(NEW_ENUM_VALUES[name.slice(PREFIX.length)] ?? {}), ...(NULLABLE[name.slice(PREFIX.length)] ?? [])];
            for (const [column, declared] of Object.entries(was.columns)) {
              expect(now!.columns[column], `${name}.${column} is still there`).toBeDefined();
              // A list that gained values is declared with them (MySQL's enum, a check elsewhere): that is the addition.
              if (now!.columns[column] !== declared && !widened.includes(column)) redeclared.push(`${name}.${column}: ${declared} → ${now!.columns[column]!}`);
            }
            expect([name, now!.rows.length]).toEqual([name, was.rows.length]);
            const kept = now!.rows.map((found) => Object.fromEntries(Object.keys(was.columns).map((c) => [c, found[c]])));
            // A sample row of a table the update fills columns of is marked anew, so that it can still be taken away (proven below).
            const marks = (rows: Record<string, unknown>[]) => (name !== `${PREFIX}sample_data` ? rows : rows.map(({ row_hash, col_hashes, ...rest }) => (Object.keys(FILLED).some((ref) => String(rest["table_ref"]).includes(ref)) ? rest : { ...rest, row_hash, col_hashes })));
            expect(marks(kept), `the rows of ${name}`).toEqual(marks(was.rows));
            // A column the update adds holds, on a row that was there: nothing, unless it is filled above.
            for (const column of added[name]!.filter((c) => !(FILLED[name.slice(PREFIX.length)] ?? []).includes(c))) {
              const values = [...new Set(now!.rows.map((found) => found[column] ?? null))];
              if (NO_COLUMNS.includes(column)) expect([name, column, values.filter((v) => !NO.includes(String(v)))]).toEqual([name, column, []]);
              else expect([name, column, values]).toEqual([name, column, now!.rows.length === 0 ? [] : [null]]);
            }
          }
          console.info(`[redeclared, ${engine}${run.title}] ${JSON.stringify(redeclared)}`);
          expect(redeclared).toEqual([]);
          expect(Object.fromEntries(Object.entries(added).filter(([, list]) => list.length > 0))).toEqual(Object.fromEntries(Object.entries(NEW_COLUMNS).map(([ref, list]) => [`${PREFIX}${ref}`, list])));
          // And over HTTP: every row Adminium hands out is the one it handed out before.
          const nowHttp = await all();
          for (const [ref, list] of Object.entries(beforeHttp)) {
            const extra = NEW_COLUMNS[ref] ?? [];
            const trimmed = nowHttp[ref]!.map((found) => Object.fromEntries(Object.entries(found).filter(([column]) => !extra.includes(column))));
            const bools = yesNoColumns(ref);
            const said = (list2: Record<string, unknown>[]) => list2.map((found) => Object.fromEntries(Object.entries(found).map(([column, value]) => [column, bools.includes(column) && (value === 1 || value === 0) ? value === 1 : value])));
            expect(said(trimmed), `${ref} over HTTP`).toEqual(said(list));
          }
          // The new tables, with the manifest's columns, and nothing in them.
          for (const ref of NEW_TABLES) {
            const table = after[`${PREFIX}${ref}`];
            expect(table, `${PREFIX}${ref} exists`).toBeDefined();
            expect([ref, Object.keys(table!.columns).sort()]).toEqual([ref, TABLES.find((t) => t.ref === ref)!.columns.map((c) => c.ref).sort()]);
            expect([ref, table!.rows.length]).toEqual([ref, 0]);
          }
        }, 120_000);

        it("leaves every order one to collect, owing what it owed: no way, no fee, no address, and nothing is brought until a manager switches it on", async () => {
          for (const order of await rows("orders")) {
            expect([order["way"], Number(order["delivery_fee"] ?? 0), Number(order["fee_tax"] ?? 0), order["address_line1"], order["deliver_at"], order["door_amount"], order["door_as"]], String(order["number"])).toEqual(["pickup", 0, 0, null, null, null, null]);
            expect([Number(order["food_tax"]), order["way_ok"] === null ? null : Number(order["way_ok"])], String(order["number"])).toEqual([Number(order["tax"]), 1]);
          }
          const [settings] = await rows("settings");
          expect([settings!["delivery_on"], settings!["door_cash"], settings!["door_card"], settings!["tax_on_fee"]].map(Boolean)).toEqual([false, true, false, true]);
        }, 60_000);

        it("writes nothing in the consent log for a diner who was there: no yes was ever given", async () => {
          const diners = await rows("customers");
          expect(diners.length).toBeGreaterThan(10);
          for (const diner of diners.slice(0, 5)) {
            const panel = ok(await staff.post<{ data: { declared: boolean; history: unknown[] } }>("/api/v1/consent/panel", { connectionId, table: tableIds[`${PREFIX}customers`]!, recordId: String(diner.id) })).data;
            expect([diner.id, panel.declared, panel.history]).toEqual([diner.id, true, []]);
          }
        }, 60_000);

        it(`still sends the confirmation to the diner on the do-not-email list, now that ${TO} says every email is service mail`, async () => {
          const sent = await orderOnline(stopped, "19:15");
          expect(sent).toEqual({ status: "sent", subject: expect.stringContaining(sent.number), number: sent.number });
        }, 300_000);

        // ── one write on an old row ───────────────────────────────────────────

        it(`hands over, for cash, the order left on the shelf under ${FROM}: as a ${FROM} screen sends it, and its money is what it was`, async () => {
          const was = await row("orders", made.shelf);
          await move(made.shelf, { status: "picked_up", paid_method: "cash" });
          const now = await row("orders", made.shelf);
          expect([now["status"], now["paid_method"]]).toEqual(["picked_up", "cash"]);
          expect(money(now)).toEqual(money(was));
          // Nothing was paid by gift card, so cash agrees; what it owed at the counter was its total. The figures an
          // email tests are worked out at the move, whenever the order was placed.
          expect([Number(now["method_ok"]), Number(now["to_pay"]), now["prepaid"], now["card_used"]].map(Number)).toEqual([1, Number(was["total"]), 0, 0]);
        }, 120_000);

        // ── the sample on update ──────────────────────────────────────────────

        it(`leaves the sample as ${FROM} added it: the update adds no sample rows`, async () => {
          const now = await sample();
          expect([now.loaded, now.total]).toEqual([sampleBefore.loaded, sampleBefore.total]);
        }, 60_000);

        it("removes the sample afterwards, keeping what the kitchen itself moved", async () => {
          const removed = await staff.post<{ removed: number; kept: number }>("/api/v1/apps/ordering/sample-data/remove", { keepChanged: true });
          expect(removed.status, JSON.stringify(removed.body).slice(0, 800)).toBe(200);
          expect(removed.body.removed).toBeGreaterThan(0);
          expect((await sample()).loaded).toBe(false);
          const orders = (await rows("orders")).map((order) => Number(order.id));
          expect(orders).toContain(made.shelf);
          expect(orders).toContain(made.handed);
        }, 180_000);
      });
    });
  });
});
