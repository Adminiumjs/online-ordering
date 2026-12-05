/**
 * THE KITCHEN'S LEGAL TEXTS, KEPT BY ADMINIUM, ON A BUILT ADMINIUM (SQLite, Postgres, MySQL).
 *
 * A kitchen on this build, with Juniper Kitchen's sample, in Germany:
 *   - its config names the column both doors an order is placed through take the version in; while nothing is
 *     published the diner reads no texts, an order is taken with no version, and Studio (and the kitchen screen's
 *     door) says the three texts are missing, the business named from the kitchen's own settings;
 *   - published in Studio, version 1 is what the diner reads (the texts, the business) and an order through this
 *     build's door keeps it, accepted now; its confirmation says to keep it, prints that version's terms, its number,
 *     when it was accepted, that food prepared for a set time carries no right of withdrawal, and the kitchen's address
 *     as Adminium keeps it for this install;
 *   - published again: the version before is taken for two hours (a tab left open), then refused with the newest
 *     (`LEGAL_VERSION_MOVED`, read through public-client), as a number never published is, and nothing is ordered; an
 *     order sent with none takes the newest, marked assumed; one the kitchen takes by phone takes the newest, never
 *     accepted; no one on staff changes it;
 *   - a confirmation prints the texts of its order's version, never one published since.
 *
 * The update from the last release (0.3.4: the published tarball where `CONTRACT_LAST_TARBALL` names it, else packed
 * from its commit), on the same Adminium:
 *   - THIS checkout's order page orders on the 0.3.4 install and sends no version: its config has no legal part;
 *   - updated, the install says which texts it shows, takes a version on both doors, and has none yet: 0.3.4 kept no
 *     legal text of its own, so nothing is imported, and Studio says what is missing (the terms only while the EU
 *     parts show); every order made before keeps no version; the next order is taken as before, and once texts are
 *     published, keeps them.
 *
 * It runs with `CONTRACT=1` where a built Adminium is.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumDiner } from "../data/adminiumDiner.ts";
import type { OrderBody } from "../data/wire.ts";
import { DEMO_CURRENCY, DEMO_START, DEMO_ZONE } from "../demo/world.ts";
import { NO_WITHDRAWAL } from "../legal/texts.ts";
import { instantOf, venueDay } from "../lib/venueTime.ts";
import { appBundle, boot, Caller, commitBundle, ENGINES, missing, ok, PORTS_PER_ENGINE, releasedBundle, until, type Bundle, type Engine, type Server } from "./harness.ts";
import { ADMIN, standUp, tab, type Stand } from "./stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const why = missing();
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the legal texts contract must run here, and cannot: ${why}`);
/** Past the texts' block and before the law's: two legs, three ports an engine each. */
const PORT_BASE = Number(process.env["CONTRACT_LEGAL_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 240);
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";
const HOURS = 3_600_000;

/** The last release, as it shipped: its published tarball where one is named, else the commit its tag `v0.3.4` names. */
const RELEASED = "0.3.4";
const RELEASE_COMMIT = "ede4aa6";
const LAST_TARBALL = process.env["CONTRACT_LAST_TARBALL"] ?? "";
if (LAST_TARBALL !== "" && !existsSync(LAST_TARBALL)) throw new Error(`no tarball at ${LAST_TARBALL}`);
const last = (): Bundle & { key: string; version: string } => (LAST_TARBALL !== "" ? releasedBundle(LAST_TARBALL) : commitBundle(RELEASE_COMMIT));
/** This build, as the release that ships it: the manifest still says the last release until the release moves it. */
const nextBundle = () => {
  const doc = JSON.parse(readFileSync(join(REPO, "manifest.json"), "utf8")) as { version: string };
  if (doc.version !== RELEASED) return appBundle();
  const [a, b, c] = RELEASED.split(".").map(Number);
  return appBundle({ manifest: `${JSON.stringify({ ...doc, version: `${String(a)}.${String(b)}.${String(c! + 1)}` }, null, 2)}\n` });
};

const TERMS_1 = "## Your order\nAn order is made when you press the order button. Version one of the kitchen's terms.";
const TERMS_2 = "## Your order\nVersion two of the kitchen's terms.";
const TERMS_3 = "## Your order\nVersion three, published after the page showed version two.";
const NOTICE = "Juniper Kitchen\n112 Junction Ave, Riverside";
const PRIVACY = "We keep your name and e-mail to prepare your order.";

type Row = Record<string, unknown> & { id: number };

const TODAY = venueDay(DEMO_START, DEMO_ZONE);
/** A pickup time today (13:00 is the sample's paused slot: never asked for). */
const at = (time: string) => new Date(instantOf(TODAY, time, DEMO_ZONE)).toISOString();
/** A version's own id, as Adminium keeps it on a row. */
const LGV = /^lgv_[0-9a-z]{26}$/i;
const yes = (value: unknown) => [true, 1, "1", "true"].includes(value as never);
const no = (value: unknown) => value === null || value === undefined || [false, 0, "0", "false"].includes(value as never);
const flat = (text: string) => text.replace(/[\s  ]+/g, " ").trim();

/** Studio's legal texts for the one install on a server: publish, versions, needs. */
function studio(staff: () => Caller, connectionId: () => string) {
  const one = () => `?connectionId=${encodeURIComponent(connectionId())}`;
  return {
    publish: async (texts: Record<string, string>): Promise<number> => {
      for (const [kind, body] of Object.entries(texts)) ok(await staff().put(`/api/v1/legal/apps/ordering/drafts/${kind}${one()}`, { body }));
      return ok(await staff().post<{ data: { number: number } }>(`/api/v1/legal/apps/ordering/publish${one()}`, {})).data.number;
    },
    needs: async () => ok(await staff().get<{ data: { reads?: boolean; needs?: { missing?: string[]; identityMissing?: boolean; importFailed?: boolean } | null } }>(`/api/v1/legal/apps/ordering${one()}`)).data,
    versions: async () => ok(await staff().get<{ data: { versions: { number: number }[] } }>(`/api/v1/legal/apps/ordering/versions${one()}`)).data.versions,
  };
}

/** An order of two Margheritas through a diner's door, as its page showed `version` (none: a page that showed none). */
async function orderOn(door: AdminiumDiner, version: number | null, email: string, time: string): Promise<Row> {
  const menu = await door.menu();
  const body: OrderBody = {
    values: { language: "en-US", name: "Ilse", email, pickup_at: at(time) },
    children: { order_items: [{ values: { menu_item_id: menu.items.find((d) => d["name"] === "Margherita")!.id, qty: 2 } }] },
  };
  // A refusal with what Adminium said, so a failure shows it (the code and its params stay on the error).
  const said = (e: unknown) => {
    const refusal = e as Error & { code?: string; params?: unknown };
    refusal.message = `${refusal.message} ${String(refusal.code)} ${JSON.stringify(refusal.params)}`;
    throw refusal;
  };
  const quote = await door.quote(body).catch(said);
  const made = await door.place({ ...body, expect: { total: String(quote.data["total"]) }, ...(version === null ? {} : { legalVersion: version }) }, email.replace(/[^a-z0-9]/gi, "").padEnd(32, "k").slice(0, 60)).catch(said);
  return made.data as Row;
}

describe.skipIf(why !== null)(`the kitchen's legal texts, kept by Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`a kitchen on this build, on ${engine}`, () => {
      let stand: Stand;
      const S = studio(
        () => stand.staff,
        () => stand.connectionId,
      );
      /** What each create sent, by the door it went through. */
      const sent: { path: string; values: Row }[] = [];
      /** A fresh tab of THIS checkout's order page, booted from the install's own config; what it sends is kept. */
      const door = async () => {
        const c = ok(await new Caller(stand.server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string> }>("/apps/ordering/customer/surface-config.json"));
        const fetchIn: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", stand.server.base);
          const url = new URL(String(input), stand.server.base);
          if (init?.method === "POST" && typeof init.body === "string" && /\/public\/records\/ordering_orders/.test(url.pathname)) sent.push({ path: url.pathname, values: (JSON.parse(init.body) as { values: Row }).values });
          return fetch(url, { ...init, headers });
        };
        return new AdminiumDiner({ baseUrl: stand.server.base, publishableKey: c.publishableKey, ...(c.publicKeys === undefined ? {} : { publicKeys: c.publicKeys }), ...(c.tables === undefined ? {} : { tables: c.tables }) }, { fetch: fetchIn, storage: tab() });
      };
      const publicConfig = async () => {
        const c = ok(await new Caller(stand.server.base).get<{ publishableKey: string; legal?: { version: number | null; legalVersion?: Record<string, string> } }>("/apps/ordering/customer/surface-config.json"));
        const config = ok(await new Caller(stand.server.base, { origin: stand.server.base, authorization: `Bearer ${c.publishableKey}` }).get<{ data: { refs: Record<string, { writable?: string[] }>; legal?: { scope: string; version: number | null; legalVersion?: Record<string, string> } } }>("/api/v1/public/config")).data;
        return { served: c, config };
      };
      const order = async (version: number | null, who: string, time: string) => {
        const made = await orderOn(await door(), version, `${who}.${engine}@legal.dev`, time);
        return ok(await stand.staff.get<{ data: Row }>(`${stand.data("orders")}/${String(made.id)}`)).data;
      };
      /** The order's confirmation, as the diner reads it. */
      const confirmation = async (who: string, before: number) => flat((await stand.mailTo(`${who}.${engine}@legal.dev`, before)).text);
      const refused = async (version: number, who: string, time: string) => {
        const error = await order(version, who, time).then(
          () => null,
          (e: unknown) => e as { code?: string; params?: { latest?: unknown } },
        );
        return { code: error?.code ?? null, latest: error?.params?.latest ?? null };
      };
      const kept: { v2?: string } = {};

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_legal_${engine}${SUFFIX}`);
        // In Germany: the EU parts show, so the confirmation says there is no right of withdrawal, and the terms are needed.
        const settings = (await stand.rows("settings"))[0]!;
        ok(await stand.staff.patch(`${stand.data("settings")}/${String(settings.id)}`, { values: { home_country: "DE" } }));
      }, 600_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("names the column both doors take the version in, reads no texts while none is published, and takes an order with none", async () => {
        const { served, config } = await publicConfig();
        const doors = Object.entries(config.refs)
          .filter(([ref, e]) => ref.startsWith("ordering_orders") && (e.writable ?? []).includes("pickup_at"))
          .map(([ref]) => ref);
        expect(doors).toHaveLength(2);
        expect(config.legal).toMatchObject({ version: null });
        for (const ref of doors) expect(config.legal?.legalVersion?.[ref], ref).toBe("legal_version");
        // No door that changes an order names it: a diner's own change makes no new duty to pay.
        for (const ref of Object.keys(config.refs)) if (!doors.includes(ref)) expect(config.legal?.legalVersion?.[ref], ref).toBeUndefined();
        expect(served.legal).toMatchObject({ version: null, legalVersion: { orders: "legal_version" } });
        expect(await (await door()).legal()).toMatchObject({ version: null, texts: {} });
        const none = await order(null, "none", "12:30");
        expect([none["legal_version"] ?? null, none["terms_accepted_at"] ?? null]).toEqual([null, null]);
        // Studio says what the kitchen still needs: each text (in Germany, the terms too); the business is named from the
        // kitchen's own settings. The kitchen screen's door reads the same.
        const said = await S.needs();
        expect(said.reads).toBe(true);
        expect([...(said.needs?.missing ?? [])].sort()).toEqual(["legal_notice", "privacy", "terms"]);
        expect(said.needs?.identityMissing ?? false).toBe(false);
        const kitchen = await stand.kitchen.legalNeeds();
        expect([...(kitchen?.missing ?? [])].sort()).toEqual(["legal_notice", "privacy", "terms"]);
        expect(await S.versions()).toEqual([]);
      }, 300_000);

      it("reads version 1 once published, keeps it on an order placed under it, and prints its terms, number and acceptance in the confirmation", async () => {
        expect(await S.publish({ legal_notice: NOTICE, privacy: PRIVACY, terms: TERMS_1 })).toBe(1);
        const read = await (await door()).legal();
        expect(read).toMatchObject({ version: 1, texts: { legal_notice: NOTICE, privacy: PRIVACY, terms: TERMS_1 } });
        expect(read.business?.name).toBe("Juniper Kitchen");
        expect((await publicConfig()).config.legal?.version).toBe(1);
        expect((await S.needs()).needs?.missing ?? []).toEqual([]);
        expect((await stand.kitchen.legalNeeds())?.missing ?? []).toEqual([]);
        const before = await stand.mailCount();
        const one = await order(1, "one", "12:45");
        expect(String(one["legal_version"])).toMatch(LGV);
        expect(one["terms_accepted_at"]).toBeTruthy();
        expect(no(one["legal_assumed"])).toBe(true);
        expect(sent.at(-1)!.values["legal_version"]).toBe("1");
        const text = await confirmation("one", before);
        expect(text).toContain("This e-mail confirms the contract. Keep it");
        expect(text).toContain("Version one of the kitchen's terms.");
        expect(text).toContain("The legal texts that apply are version 1.");
        expect(text).toContain("You accepted them on");
        expect(text).toContain(NO_WITHDRAWAL["en-US"]);
        // The kitchen as Adminium keeps it for this install, in every e-mail's foot.
        expect(text).toContain("Juniper Kitchen · 112 Junction Ave");
      }, 300_000);

      it("takes the version before a publish for two hours, then refuses it with the newest, as a number never published, ordering nothing", async () => {
        expect(await S.publish({ terms: TERMS_2 })).toBe(2);
        const grace = await order(1, "grace", "13:15");
        expect(String(grace["legal_version"])).toMatch(LGV);
        expect(await refused(99, "unknown", "13:30")).toEqual({ code: "LEGAL_VERSION_MOVED", latest: 2 });
        await stand.server.setClock(DEMO_START + 3 * HOURS);
        expect(await refused(1, "stale", "15:30")).toEqual({ code: "LEGAL_VERSION_MOVED", latest: 2 });
        // Nothing ordered by a refused press.
        expect((await stand.rows("orders")).some((o) => String(o["email"]).startsWith(`stale.${engine}`) || String(o["email"]).startsWith(`unknown.${engine}`))).toBe(false);
        // Read again, as the page does on that refusal: the newest is shown and taken.
        expect((await (await door()).legal()).version).toBe(2);
        const fresh = await order(2, "fresh", "15:30");
        expect(String(fresh["legal_version"])).not.toBe(String(grace["legal_version"]));
        kept.v2 = String(fresh["legal_version"]);
      }, 300_000);

      it("gives an order sent with none the newest version, marked assumed; and one the kitchen takes by phone the newest, never accepted; no one on staff changes it", async () => {
        const assumed = await order(null, "assumed", "15:45");
        expect([String(assumed["legal_version"]), yes(assumed["legal_assumed"])]).toEqual([kept.v2, true]);
        const menu = await stand.kitchen.menu();
        const body: OrderBody = { values: { name: "Phone Caller", phone: "(555) 013-4455", pickup_at: at("16:00") }, children: { order_items: [{ values: { menu_item_id: menu.items.find((d) => d["name"] === "Lemonade")!.id, qty: 1 } }] } };
        const quote = await stand.kitchen.phoneQuote(body);
        const phone = await stand.kitchen.phoneOrder({ ...body, expect: { total: String(quote.data["total"]) } }, `phone-${engine}-0123456789abcdefghij`);
        const made = ok(await stand.staff.get<{ data: Row }>(`${stand.data("orders")}/${String(phone.data.id)}`)).data;
        expect([String(made["legal_version"]), made["terms_accepted_at"] ?? null, no(made["legal_assumed"])]).toEqual([kept.v2, null, true]);
        // Staff never accept for a diner: a change of the version is refused, and it stays as it was.
        const change = await stand.staff.patch(`${stand.data("orders")}/${String(assumed.id)}`, { values: { legal_version: "lgv_00000000000000000000000000" } });
        expect(change.status).toBeGreaterThanOrEqual(400);
        expect(String(ok(await stand.staff.get<{ data: Row }>(`${stand.data("orders")}/${String(assumed.id)}`)).data["legal_version"])).toBe(kept.v2);
      }, 300_000);

      it("confirms an order with the terms of its own version, never one published since", async () => {
        // Version 3 published a moment ago: the tab still showing version 2 is taken, and its mail prints version 2.
        expect(await S.publish({ terms: TERMS_3 })).toBe(3);
        const before = await stand.mailCount();
        const two = await order(2, "two", "16:15");
        expect(String(two["legal_version"])).toBe(kept.v2);
        const text = await confirmation("two", before);
        expect(text).toContain("Version two of the kitchen's terms.");
        expect(text).not.toContain("Version three");
        expect(text).toContain("The legal texts that apply are version 2.");
      }, 300_000);
    });

    describe.skipIf(!available)(`the update from ${RELEASED}, on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      const S = studio(
        () => staff,
        () => connectionId,
      );
      const sent: Row[] = [];
      let before: Row[] = [];
      const tableId = async (ref: string) => ok(await staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${connectionId}/schema`)).model.tables.find((t) => t.name === `ordering_${ref}`)!.id;
      const rows = async (ref: string) => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${encodeURIComponent(await tableId(ref))}?limit=200`)).data;
      const row = async (ref: string, id: unknown) => ok(await staff.get<{ data: Row }>(`/api/v1/data/${connectionId}/${encodeURIComponent(await tableId(ref))}/${String(id)}`)).data;
      const door = async () => {
        const c = ok(await new Caller(server.base).get<{ publishableKey: string; publicKeys?: Record<string, string>; tables?: Record<string, string> }>("/apps/ordering/customer/surface-config.json"));
        const fetchIn: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          const url = new URL(String(input), server.base);
          if (init?.method === "POST" && typeof init.body === "string" && /\/public\/records\/ordering_orders/.test(url.pathname)) sent.push((JSON.parse(init.body) as { values: Row }).values);
          return fetch(url, { ...init, headers });
        };
        return new AdminiumDiner({ baseUrl: server.base, publishableKey: c.publishableKey, ...(c.publicKeys === undefined ? {} : { publicKeys: c.publicKeys }), ...(c.tables === undefined ? {} : { tables: c.tables }) }, { fetch: fetchIn, storage: tab() });
      };
      const legalConfig = async () => {
        const c = ok(await new Caller(server.base).get<{ publishableKey: string }>("/apps/ordering/customer/surface-config.json"));
        return ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${c.publishableKey}` }).get<{ data: { legal?: { version: number | null; legalVersion?: Record<string, string> } } }>("/api/v1/public/config")).data.legal;
      };
      const setCountry = async (code: string) => {
        const settings = (await rows("settings"))[0]!;
        ok(await staff.patch(`/api/v1/data/${connectionId}/${encodeURIComponent(await tableId("settings"))}/${String(settings.id)}`, { values: { home_country: code } }));
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + (ENGINES.length + index) * PORTS_PER_ENGINE, DEMO_START - 60_000, { database: `oo_legal_update_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: DEMO_ZONE, currency: DEMO_CURRENCY }));
        const released = last();
        expect(released.version).toBe(RELEASED);
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(released.integrity)}`, released.buffer));
        const body = { key: "ordering", version: RELEASED, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        expect(plan.installable).toBe(true);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: [] }));
        await server.setClock(DEMO_START, true);
        ok(await staff.post("/api/v1/apps/ordering/sample-data"));
        await until(async () => (ok(await staff.get<{ loaded: boolean }>("/api/v1/apps/ordering/sample-data")).loaded ? true : undefined), "the sample to be added", 300_000);
        await server.setClock(DEMO_START);
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
      }, 600_000);
      afterAll(async () => {
        await server?.stop();
      });

      it(`orders on the ${RELEASED} install from THIS checkout's page, which sends no version: the install's config has no legal part`, async () => {
        console.info(`[legal-texts, ${engine}] ${RELEASED} from ${LAST_TARBALL === "" ? `its commit ${RELEASE_COMMIT}` : "its published tarball"}`);
        expect(await legalConfig()).toBeUndefined();
        const page = await door();
        expect((await page.legal()).version).toBeNull();
        // A page that did show a version (another install's) still sends none here.
        const made = await orderOn(page, 4, `old.${engine}@legal.dev`, "12:30");
        expect("legal_version" in (await row("orders", made.id))).toBe(false);
        expect(sent.at(-1)!).not.toHaveProperty("legal_version");
        before = await rows("orders");
      }, 300_000);

      it("updates to this build: the texts it shows are named, nothing is imported, the orders made before keep none", async () => {
        const bundle = nextBundle();
        expect(bundle.version).not.toBe(RELEASED);
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer));
        const plan = ok(await staff.post<{ plan: { installable: boolean; checksum: string; problems: unknown[] } }>("/api/v1/apps/plan", { key: bundle.key, version: bundle.version, connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await staff.post<{ from: string; to: string }>("/api/v1/apps/ordering/update", { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect([reply.body.from, reply.body.to]).toEqual([RELEASED, bundle.version]);
        // 0.3.4 kept no legal text: no version is made, and Studio says what is missing; the business is the kitchen's own.
        expect(await S.versions()).toEqual([]);
        const said = await S.needs();
        expect([said.reads, said.needs?.identityMissing ?? false, said.needs?.importFailed ?? false]).toEqual([true, false, false]);
        const legal = await legalConfig();
        expect(legal?.version ?? null).toBeNull();
        // Both doors an order is placed through take the version now.
        expect(Object.values(legal?.legalVersion ?? {})).toEqual(["legal_version", "legal_version"]);
        const after = await rows("orders");
        expect(after.map((o) => o.id).sort()).toEqual(before.map((o) => o.id).sort());
        for (const o of after) expect([o["number"], o["legal_version"] ?? null, o["terms_accepted_at"] ?? null]).toEqual([o["number"], null, null]);
      }, 300_000);

      it("needs the terms only while the order page shows the EU's parts: a kitchen outside the EU is told of two texts", async () => {
        await setCountry("US");
        expect([...((await S.needs()).needs?.missing ?? [])].sort()).toEqual(["legal_notice", "privacy"]);
        await setCountry("DE");
        expect([...((await S.needs()).needs?.missing ?? [])].sort()).toEqual(["legal_notice", "privacy", "terms"]);
      }, 300_000);

      it("takes the next order as before, and once texts are published keeps their version on it", async () => {
        const none = await orderOn(await door(), null, `after.${engine}@legal.dev`, "12:45");
        expect((await row("orders", none.id))["legal_version"] ?? null).toBeNull();
        expect(await S.publish({ legal_notice: NOTICE, privacy: PRIVACY, terms: TERMS_1 })).toBe(1);
        const page = await door();
        const read = await page.legal();
        expect(read.version).toBe(1);
        const made = await orderOn(page, read.version, `kept.${engine}@legal.dev`, "13:15");
        const kept = await row("orders", made.id);
        expect(String(kept["legal_version"])).toMatch(LGV);
        expect(kept["terms_accepted_at"]).toBeTruthy();
        expect(sent.at(-1)!["legal_version"]).toBe("1");
      }, 300_000);
    });
  });
});
