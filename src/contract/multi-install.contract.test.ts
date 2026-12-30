/**
 * TWO KITCHENS ON ONE SERVER, ONE A RELEASE BEHIND.
 *
 * On each engine: the app installed twice, on two databases of that engine,
 * both from the last release (0.3.4: the published tarball, held to the
 * integrity `RELEASES.json` records, where `CONTRACT_LAST_TARBALL` names it;
 * else packed from its own commit) with Juniper Kitchen's sample; then one of
 * them updated in place to this build (packed as the release that ships it),
 * the other left on 0.3.4. What a page may offer each one is what that
 * install's own served config says it can take:
 *
 *   - each install keeps its own version, and both are handed this build's
 *     order page (a server serves the newest build of an app's pages): so the
 *     page asks each install's config what it may read and send;
 *   - the updated install's settings carry the kitchen's tagline and accent
 *     pair, and its dishes their popular mark (this build's new columns); the
 *     other's don't, and this build's page reads that kitchen as its own look,
 *     every dish not popular, with nothing missing;
 *   - this build's page orders on both, sending only the columns each
 *     install's door takes: the updated kitchen publishes its legal texts
 *     (its config names their version and the column its doors take it in),
 *     and an order placed there showing version 1 keeps that version; the
 *     kitchen a release behind is sent no version (its config has no legal
 *     part, its door no such column);
 *   - a kitchen's own skin is worn only by the install whose build speaks the
 *     contract it was written for: attached to the one on 0.3.4, it is never
 *     handed out;
 *   - in a real browser both draw with no error: the kitchen a release behind
 *     in its own look, the updated one in its skin with the line its owner set.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface`.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { surfaceOf } from "../app/gate.ts";
import { draftOf, saveOf, takes, withSkin } from "../app/skinDraft.ts";
import { THEME_COLUMNS } from "../app/theme.ts";
import { venueOf } from "../app/venue.ts";
import { skinOf } from "../diner/skins/choose.ts";
import { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { OrderBody } from "../data/wire.ts";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { menuModel } from "../lib/menu.ts";
import { instantOf, venueDay } from "../lib/venueTime.ts";
import { ADMINIUM_REPO, appBundle, boot, Caller, commitBundle, ENGINES, missing, ok, PORTS_PER_ENGINE, releasedBundle, skinBundle, until, type Bundle, type Engine, type Server } from "../testing/contract-harness.ts";
import { ADMIN, tab } from "../testing/contract-stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "ordering", "customer", "skin-contract.json"));
const why = missing() ?? (built ? null : "no built order page (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the two-install contract must run here, and cannot: ${why}`);
/** After the skins' block: three ports per engine. */
const PORT_BASE = Number(process.env["CONTRACT_MULTI_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 180);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";

/** The last release, as it shipped: its published tarball where one is named, else the commit its tag `v0.3.4` names. */
const RELEASED = "0.3.4";
const RELEASE_COMMIT = "ede4aa6";
const LAST_TARBALL = process.env["CONTRACT_LAST_TARBALL"] ?? "";
if (LAST_TARBALL !== "" && !existsSync(LAST_TARBALL)) throw new Error(`no tarball at ${LAST_TARBALL}`);
const last = (): Bundle & { key: string; version: string; from: string } =>
  LAST_TARBALL !== "" ? { ...releasedBundle(LAST_TARBALL), from: "its published tarball" } : { ...commitBundle(RELEASE_COMMIT), from: `its commit ${RELEASE_COMMIT}` };
const MANIFEST_TEXT = readFileSync(join(REPO, "manifest.json"), "utf8");
/** This build, at the version its manifest names (the release that ships it). */
const thisBuild = (): { text: string; version: string } => ({ text: MANIFEST_TEXT, version: (JSON.parse(MANIFEST_TEXT) as { version: string }).version });
const NEXT = thisBuild().version;
/** The settings' columns this build adds (the kitchen's own look, its built-in skin) and the dishes' (their popular mark): the release behind has none. */
const NEW_READS: Record<string, string[]> = { ordering_settings: ["tagline", "accent", "accent_dark", "skin", ...THEME_COLUMNS.filter((c) => c !== "accent" && c !== "accent_dark")], ordering_menu_items: ["popular"] };

type Row = Record<string, unknown> & { id: number };
type Which = "next" | "last";

const TODAY = venueDay(DEMO_START, DEMO_ZONE);
const at = (time: string) => new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString();

/** A database of its own on the engine's server, for the second kitchen (Postgres and MySQL; SQLite takes a file). */
async function makeDatabase(engine: Engine, name: string): Promise<string> {
  const load = createRequire(join(ADMINIUM_REPO, "apps", "e2e", "package.json"));
  const url = new URL(engine === "postgres" ? process.env["TEST_POSTGRES_URL"]! : process.env["TEST_MYSQL_URL"]!);
  if (engine === "postgres") {
    const pg = load("pg") as { Client: new (o: { connectionString: string }) => { connect(): Promise<void>; query(sql: string): Promise<unknown>; end(): Promise<void> } };
    const admin = new pg.Client({ connectionString: url.toString() });
    await admin.connect();
    try {
      await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.query(`CREATE DATABASE ${name}`);
    } finally {
      await admin.end();
    }
  } else {
    const mysql = load("mysql2/promise") as { createConnection(o: { uri: string }): Promise<{ query(sql: string): Promise<unknown>; end(): Promise<void> }> };
    const admin = await mysql.createConnection({ uri: url.toString() });
    try {
      await admin.query(`DROP DATABASE IF EXISTS \`${name}\``);
      await admin.query(`CREATE DATABASE \`${name}\``);
    } finally {
      await admin.end();
    }
  }
  url.pathname = `/${name}`;
  return url.toString();
}

describe.skipIf(why !== null)(`two kitchens on one server, one a release behind${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let from = "";
      const db: Record<Which, string> = { next: "", last: "" };
      /** Each kitchen's database, by name: the server's own (Postgres, MySQL) or a file (SQLite), and one more. */
      const named: Record<Which, string> = { next: engine === "sqlite" ? "kitchen-next" : "northwind", last: "kitchen-last" };
      const mount: Record<Which, string> = { next: "", last: "" };
      /** What each create sent, by the door's ref: what this build's page offered the install. */
      const sent: { which: Which; path: string; values: Row }[] = [];

      const served = async (which: Which) => ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string>; skin?: { key: string } }>(`${mount[which]}surface-config.json`));
      /** This build's order page's door on an install, as a fresh tab boots it from that install's own config. */
      const doorOn = async (which: Which) => {
        const doc = await served(which);
        const fetcher: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          const url = new URL(String(input), server.base);
          if (init?.method === "POST" && typeof init.body === "string" && url.pathname.includes("/public/")) {
            const body = JSON.parse(init.body) as { values?: Row };
            if (body.values !== undefined) sent.push({ which, path: url.pathname, values: body.values });
          }
          return fetch(url, { ...init, headers });
        };
        return new AdminiumDiner(
          { baseUrl: server.base, publishableKey: doc.publishableKey, ...(doc.publicKeys === undefined ? {} : { publicKeys: doc.publicKeys }), ...(doc.tables === undefined ? {} : { tables: doc.tables }) },
          { fetch: fetcher, storage: tab() },
        );
      };
      /** What an install's door says of each public ref: its columns, and what a browser may write. */
      const refsOf = async (which: Which) => {
        const doc = await served(which);
        return ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${doc.publishableKey}` }).get<{ data: { refs: Record<string, { writable?: string[] } & Record<string, unknown>> } }>("/api/v1/public/config")).data.refs;
      };
      const tableId = async (which: Which, ref: string) => {
        const schema = ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${db[which]}/schema`));
        return schema.model.tables.find((t) => t.name === `ordering_${ref}`)!.id;
      };
      const data = async (which: Which, ref: string) => `/api/v1/data/${db[which]}/${encodeURIComponent(await tableId(which, ref))}`;
      const sample = async (which: Which) => {
        const q = `connectionId=${encodeURIComponent(db[which])}`;
        ok(await staff.post(`/api/v1/apps/ordering/sample-data?${q}`));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>(`/api/v1/apps/ordering/sample-data?${q}`)).loaded ? true : undefined), `the sample to be added to ${which}`, 300_000);
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, DEMO_START - 60_000, { database: `oo_multi_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        // Two databases of this engine: the server's own and one more (SQLite: two files).
        const connect = async (name: string, dsn: string) => ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine, dsn }), 201).id;
        if (engine === "sqlite") {
          for (const which of ["next", "last"] as const) {
            const file = join(tmpdir(), `oo_multi_${which}_${engine}${SUFFIX}-${String(PORT_BASE)}.db`);
            rmSync(file, { force: true });
            writeFileSync(file, "");
            db[which] = await connect(named[which], `sqlite:${file}`);
          }
        } else {
          db.next = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
          db.last = await connect(named.last, await makeDatabase(engine as Engine, `oo_multi_last_${engine}${SUFFIX}`));
        }
        // Both kitchens on the last release, each with Juniper Kitchen's sample (written for 11:40 on the dot).
        const released = last();
        from = released.from;
        expect(released.version).toBe(RELEASED);
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(released.integrity)}`, released.buffer));
        await server.setClock(DEMO_START, true);
        for (const which of ["next", "last"] as const) {
          ok(await staff.patch(`/api/v1/connections/${db[which]}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
          const body = { key: "ordering", version: RELEASED, connectionId: db[which] };
          const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
          if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
          ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [] }));
          await sample(which);
        }
        await server.setClock(DEMO_START);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        const apps = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "ordering");
        for (const which of ["next", "last"] as const) {
          const slug = apps.find((a) => a.connectionName === named[which])?.slug ?? "";
          mount[which] = slug === "" ? "/apps/ordering/customer/" : `/apps/ordering/${slug}/customer/`;
        }
        expect(mount.next).not.toBe(mount.last);
        // One kitchen takes this build; the other stays on the release.
        const next = appBundle({ manifest: thisBuild().text, built: true });
        expect(next.version).toBe(NEXT);
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(next.integrity)}`, next.buffer));
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { key: "ordering", version: NEXT, connectionId: db.next })).plan;
        expect(plan.installable, JSON.stringify(plan).slice(0, 2000)).toBe(true);
        // roleTables: the manager's read and answer of Forms & surveys' reviews, new since the release.
        const updated = ok(
          await staff.post<{ from: string; to: string }>(`/api/v1/apps/ordering/update?connectionId=${encodeURIComponent(db.next)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true }),
        );
        expect([updated.from, updated.to]).toEqual([RELEASED, NEXT]);
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("keeps each kitchen on its own version, and hands both this build's order page: why the page asks each config", async () => {
        console.info(`[multi-install, ${engine}] ${RELEASED} from ${from}`);
        const apps = ok(await staff.get<{ apps: { key: string; version: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "ordering");
        expect(apps.map((a) => [a.connectionName, a.version]).sort()).toEqual(
          [
            [named.next, NEXT],
            [named.last, RELEASED],
          ].sort(),
        );
        // The server keeps one build of an app's pages, the newest it has: the kitchen a release behind is handed this
        // build's order page and its skin contract too. So the page may read and send only what each install's own
        // config says its doors take.
        const page = async (which: Which, path: string) => (await fetch(`${server.base}${mount[which]}${path}`)).text();
        for (const which of ["next", "last"] as const) {
          expect(await page(which, ""), which).not.toContain('data-app="ordering-customer"');
          expect((JSON.parse(await page(which, "skin-contract.json")) as Row)["contract"], which).toBe("1.6");
        }
      });

      it("offers each kitchen's page only what its own install can take, and reads the one behind as its own look", async () => {
        const [next, behind] = [await refsOf("next"), await refsOf("last")];
        for (const [ref, columns] of Object.entries(NEW_READS)) {
          // The columns each ref exposes (`"shape"` is also a key of a ref's own response options).
          const of = (refs: typeof next) => JSON.stringify(Object.entries(refs).filter(([name]) => name.startsWith(ref)).map(([, r]) => (r as { expose?: string[] }).expose ?? []));
          for (const column of columns) {
            expect(of(next), `${ref}.${column}`).toContain(`"${column}"`);
            expect(of(behind), `${ref}.${column}`).not.toContain(`"${column}"`);
          }
        }
        // The updated kitchen's owner sets a line and an accent, and marks the Margherita popular: its page reads them.
        const settings = await data("next", "settings");
        const row = ok(await staff.get<{ data: Row[] }>(`${settings}?limit=1`)).data[0]!;
        ok(await staff.patch(`${settings}/${String(row.id)}`, { values: { tagline: "Bowls by the station", accent: "#0f5132" } }));
        const dishes = await data("next", "menu_items");
        const margherita = ok(await staff.get<{ data: Row[] }>(`${dishes}?limit=200`)).data.find((d) => d["name"] === "Margherita")!;
        ok(await staff.patch(`${dishes}/${String(margherita.id)}`, { values: { popular: true } }));
        const fresh = await doorOn("next");
        const look = venueOf(await fresh.settings());
        expect([look.tagline, look.accent, look.accentDark]).toEqual(["Bowls by the station", "#0f5132", null]);
        // The owner chooses a built-in skin: its page wears it. (Chosen back to the kitchen's own, so the skin package
        // the browser test attaches below draws over the kitchen's look alone.)
        ok(await staff.patch(`${settings}/${String(row.id)}`, { values: { skin: "board" } }));
        expect(skinOf(venueOf(await (await doorOn("next")).settings()).skin, "")).toBe("board");
        ok(await staff.patch(`${settings}/${String(row.id)}`, { values: { skin: null } }));
        expect(venueOf(await (await doorOn("next")).settings()).skin).toBeNull();
        // Its sample came with 0.3.4, which marked nothing: the update adds the column as a no on every dish, so only the
        // owner's own mark is served.
        expect(menuModel(await fresh.menu()).dishes.filter((d) => d.popular).map((d) => d.name)).toEqual(["Margherita"]);
        // This build's page reads the kitchen a release behind as its own look, every dish not popular, nothing missing.
        const old = await doorOn("last");
        const raw = await old.settings();
        expect(raw["venue_name"]).toBe("Juniper Kitchen");
        for (const column of NEW_READS["ordering_settings"]!) expect(column in raw, column).toBe(false);
        const plain = venueOf(raw);
        expect([plain.tagline, plain.accent, plain.accentDark, plain.skin]).toEqual([null, null, null, null]);
        expect(skinOf(plain.skin, "")).toBe("kitchen");
        const menu = await old.menu();
        for (const item of menu.items) expect("popular" in item, String(item["name"])).toBe(false);
        const model = menuModel(menu);
        expect(model.dishes.length).toBe(menuModel(await fresh.menu()).dishes.length);
        expect(model.dishes.filter((d) => d.popular)).toEqual([]);
      });

      it("has the Skin pane write only what each install's row has: the whole theme on the updated, none on the one behind", async () => {
        const rowOf = async (which: Which) => ok(await staff.get<{ data: Row[] }>(`${await data(which, "settings")}?limit=1`)).data[0]!;
        const [next, last] = [await rowOf("next"), await rowOf("last")];
        // The pane's own reading of each row (`takes`): every column of the theme layer on one, none on the other.
        expect([...takes(next)].sort()).toEqual(["skin", "tagline", ...THEME_COLUMNS].sort());
        expect(takes(last).size).toBe(0);
        // Its "Make it live" on the updated install reaches that install's order page alone.
        const saved = draftOf(next);
        const values = saveOf({ ...withSkin(saved, "soft"), annText: "Open late Friday", contact: ["112 Junction Ave"] }, saved, takes(next));
        expect(values).toEqual({ skin: "soft", announcement_text: "Open late Friday", footer_contact: "112 Junction Ave" });
        ok(await staff.patch(`${await data("next", "settings")}/${String(next.id)}`, { values }));
        const updated = venueOf(await (await doorOn("next")).settings());
        expect([updated.skin, updated.announcement?.text, updated.contact]).toEqual(["soft", "Open late Friday", ["112 Junction Ave"]]);
        // The same save on the one behind writes nothing (it has none of the columns), and a write of one is refused.
        expect(saveOf({ ...withSkin(draftOf(last), "soft"), annText: "Open late Friday" }, draftOf(last), takes(last))).toEqual({});
        const refused = await staff.patch(`${await data("last", "settings")}/${String(last.id)}`, { values: { announcement_text: "Open late Friday" } });
        expect(refused.status).toBeGreaterThanOrEqual(400);
        const behind = venueOf(await (await doorOn("last")).settings());
        expect([behind.skin, behind.announcement, behind.contact, behind.sections.length]).toEqual([null, null, [], 6]);
        // Put back, so the browser test below draws the updated kitchen as before.
        ok(await staff.patch(`${await data("next", "settings")}/${String(next.id)}`, { values: { skin: null, announcement_text: null, footer_contact: null } }));
      });

      it("orders through this build's page on both, sending only what each door takes, the legal version only where taken", async () => {
        // The updated kitchen's owner publishes its legal texts in Studio (V9: the config says the version, and the
        // column each door takes it in); the kitchen a release behind keeps none and its config has no legal part.
        const one = `?connectionId=${encodeURIComponent(db.next)}`;
        for (const [kind, text] of Object.entries({ legal_notice: "Juniper Kitchen, 112 Junction Ave.", privacy: "We keep your name and e-mail.", terms: "Our terms." })) ok(await staff.put(`/api/v1/legal/apps/ordering/drafts/${kind}${one}`, { body: text }));
        expect(ok(await staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/ordering/publish${one}`, {})).data.number).toBe(1);
        const legalOf = async (which: Which) => {
          const doc = await served(which);
          return ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${doc.publishableKey}` }).get<{ data: { legal?: { scope: string; version: number | null; legalVersion?: Record<string, string> } } }>("/api/v1/public/config")).data.legal;
        };
        const nextLegal = await legalOf("next");
        expect(nextLegal?.version).toBe(1);
        expect(typeof nextLegal?.scope).toBe("string");
        // Every door that takes an order: a stranger's and a signed-in diner's, collected and brought.
        const orderDoors = (JSON.parse(MANIFEST_TEXT) as { publicAccess: { writable?: string[] }[] }).publicAccess.filter((door) => door.writable?.includes("legal_version") === true);
        expect(orderDoors).toHaveLength(4);
        expect(Object.values(nextLegal?.legalVersion ?? {})).toEqual(orderDoors.map(() => "legal_version"));
        expect(await legalOf("last")).toBeUndefined();
        expect((await (await doorOn("next")).legal()).version).toBe(1);
        expect((await (await doorOn("last")).legal()).version).toBeNull();
        for (const which of ["next", "last"] as const) {
          const door = await doorOn(which);
          const menu = await door.menu();
          const body: OrderBody = {
            values: { language: "en-US", name: which === "next" ? "Nia" : "Lou", email: `${which}.${engine}@juniper-diners.dev`, pickup_at: at("12:30") },
            children: { order_items: [{ values: { menu_item_id: menu.items.find((d) => d["name"] === "Margherita")!.id, qty: 2 } }] },
          };
          const quote = await door.quote(body);
          // The page showed version 1 (the updated kitchen's): sent only to the install whose config names its column.
          const made = await door.place({ ...body, expect: { total: String(quote.data["total"]) }, legalVersion: 1 }, `two${which}${engine}`.padEnd(28, "k"));
          const order = ok(await staff.get<{ data: Row }>(`${await data(which, "orders")}/${String(made.data.id)}`)).data;
          expect([order["name"], order["status"]], which).toEqual([which === "next" ? "Nia" : "Lou", "placed"]);
          if (which === "next") {
            expect(String(order["legal_version"])).toMatch(/^lgv_[0-9a-z]{26}$/i);
            expect(order["terms_accepted_at"]).toBeTruthy();
          } else expect("legal_version" in order).toBe(false);
        }
        expect(sent.filter((s) => s.which === "next" && !s.path.endsWith("/dry-run")).map((s) => s.values["legal_version"])).toEqual(["1"]);
        for (const create of sent.filter((s) => s.which === "last")) expect(create.values).not.toHaveProperty("legal_version");
        // What the page sent each install is what that install's own door lets a browser write.
        for (const which of ["next", "last"] as const) {
          const refs = await refsOf(which);
          const mine = sent.filter((s) => s.which === which);
          expect(mine.length, which).toBeGreaterThan(0);
          for (const create of mine) {
            const ref = Object.keys(refs).find((name) => create.path.endsWith(`/${name}`) || create.path.includes(`/${name}/`));
            expect(ref, `${which} ${create.path}`).toBeDefined();
            for (const column of Object.keys(create.values)) expect(refs[ref!]?.writable ?? [], `${which} ${ref!} ${column}`).toContain(column);
          }
        }
        // Each kitchen's order is in its own database only.
        const names = async (which: Which) => ok(await staff.get<{ data: Row[] }>(`${await data(which, "orders")}?limit=200`)).data.map((o) => o["name"]);
        expect(await names("next")).not.toContain("Lou");
        expect(await names("last")).not.toContain("Nia");
      }, 180_000);

      it("serves neither kitchen any Landing pages nor a gate: no pages add-on, one surface open to all", async () => {
        for (const which of ["next", "last"] as const) {
          const doc = (await served(which)) as { pages?: unknown; surface?: unknown };
          expect(doc.pages, which).toBeUndefined();
          // An install on this Adminium is served its one surface, open to all; the order page draws no gate.
          expect(surfaceOf(doc.surface) ?? { open: true, audience: "open" }, which).toMatchObject({ open: true, audience: "open" });
          const page = await fetch(`${server.base}${mount[which]}_pages/our-story`);
          expect(page.status, which).toBe(404);
        }
      });

      it("hands a kitchen's own skin only to the install whose build speaks its contract", async () => {
        const rename = (key: string, name: string) => (files: Record<string, Buffer>) => {
          for (const [path, field] of [
            ["manifest.json", "key"],
            ["skin.json", "name"],
          ] as const) {
            const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Row;
            doc[field] = field === "key" ? key : name;
            if (path === "manifest.json") doc["name"] = name;
            files[path] = Buffer.from(JSON.stringify(doc));
          }
        };
        for (const [which, key] of [
          ["next", "local-next-skin"],
          ["last", "local-last-skin"],
        ] as const) {
          const skin = skinBundle("skins/fernlight", rename(key, which));
          ok(await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(skin.integrity)}`, skin.buffer));
          const attached = await staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["ordering"], connectionId: db[which] });
          if (which === "next") ok(attached);
          // The release speaks no contract: refused at attach, or attached and never handed out.
          if (which === "last" && attached.status === 422) {
            expect(JSON.stringify(attached.body)).toContain("SKIN_CONTRACT");
            continue;
          }
          const state = ok(await staff.get<{ shops: { wears: boolean }[] }>(`/api/v1/add-ons/${key}/skin`));
          expect(state.shops[0]?.wears, which).toBe(which === "next");
        }
        expect((await served("next")).skin?.key).toBe("local-next-skin");
        expect((await served("last")).skin).toBeUndefined();
      }, 120_000);

      it("draws both in a real browser with no error: the one behind in its own look, the updated one in its skin", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US", timezoneId: DEMO_ZONE });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          await page.goto(`${server.base}${mount.last}`);
          await page.waitForSelector("header.jn-head .jn-head-name", { timeout: 30_000 });
          expect(await page.locator("header.jn-head .jn-head-name").textContent()).toBe("Juniper Kitchen");
          expect(await page.locator(".jn-brand-tagline").count()).toBe(0);
          expect(await page.getAttribute("html", "data-kit-skin")).toBeNull();
          await page.goto(`${server.base}${mount.next}`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 30_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-next-skin");
          // The header is there before the kitchen's settings are; its line comes with them.
          await page.waitForSelector('[data-kit-slot="header"]:has-text("Bowls by the station")', { timeout: 30_000 });
          // The skin's "Popular" on the dishes the updated kitchen marks.
          await page.waitForSelector('[data-kit-slot="dish.card"]', { timeout: 20_000 });
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 120_000);
    });
  });
});
