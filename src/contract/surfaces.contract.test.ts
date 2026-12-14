/**
 * SEVERAL CUSTOMER SURFACES, ON A BUILT ADMINIUM (0.3.83+).
 *
 * Online Ordering installed with its sample and its built order page, with the
 * manifest that ships, whose settings read is `everySurface`. The owner adds
 * two surfaces beside the kitchen's own, each on a domain of its own:
 * "Canteen", open to the diners the kitchen invited, and "Shut", switched
 * off. Driven through the order page's own door (`AdminiumDiner`, its fetch
 * listening for the surface) and its own config read, as a browser on each
 * domain asks:
 *
 * - the config names each surface (`surfaceOf`), and serves the switched-off
 *   one, so the page can say closed beside its legal pages;
 * - a stranger on Canteen is refused the menu with
 *   `401 SURFACE_SIGN_IN_REQUIRED`, heard as the sign-in gate, and still reads
 *   the settings (the kitchen's name, phone and look); the kitchen's own
 *   address is open to all, as it always was;
 * - on Shut the menu is refused `403 SURFACE_CLOSED`, heard as closed; the
 *   settings still read;
 * - in a real browser on each domain: Shut draws "This page is closed" in
 *   place of the home page, and a legal page opens behind it; Canteen asks a
 *   stranger to sign in, saying why;
 * - last, the kitchen's key taken back: its config answers
 *   `503 SURFACE_CLOSED`, which the page reads as closed with nothing else to
 *   read.
 *
 * It runs where a built Adminium and a built add-ons checkout are, after
 * `npm run build:surface`, and says why it skipped otherwise.
 */
import { existsSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { surfaceOf, type Gate } from "../app/gate.ts";
import { AdminiumDiner } from "../data/adminiumDiner.ts";
import { resolveSurfaceConfig } from "../publicConfig.ts";
import { Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, type Engine } from "../testing/contract-harness.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "ordering", "customer", "index.html"));
const why = missing() ?? (built ? null : "no built order page (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the surfaces contract must run here, and cannot: ${why}`);
vi.setConfig({ testTimeout: 240_000 });
// +210: clear of 5060/5061 from the usual base, ports fetch refuses to dial (SIP, the spec's "bad ports").
const PORT_BASE = Number(process.env["CONTRACT_SURFACES_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 210);

/** The surfaces' own domains: made up, never resolved (the request names each as its `Host`). */
const MEMBERS = "canteen.juniper-kitchen-diners.dev";
const SHUT = "closed.juniper-kitchen-diners.dev";
const MOUNT = "/apps/ordering/customer/";
const CONFIG = `${MOUNT}surface-config.json`;

/**
 * A browser on one of the kitchen's domains: Node's fetch always says the address it dials as the `Host`, so this one
 * dials the server and says the domain, as a request that came through the domain's DNS does.
 */
function on(base: string, host: string): typeof fetch {
  const origin = `https://${host}`;
  return ((input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(String(input), base);
      const headers = Object.fromEntries(new Headers(init?.headers).entries());
      const req = request({ hostname: url.hostname, port: url.port, path: `${url.pathname}${url.search}`, method: init?.method ?? "GET", headers: { ...headers, host, origin } }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const status = res.statusCode ?? 500;
          const body = status === 204 || status === 304 ? null : Buffer.concat(chunks);
          const out = new Headers();
          for (const [name, value] of Object.entries(res.headers)) if (typeof value === "string") out.set(name, value);
          resolve(new Response(body, { status, headers: out }));
        });
      });
      req.on("error", reject);
      if (init?.body !== undefined && init.body !== null) req.write(typeof init.body === "string" ? init.body : Buffer.from(init.body as ArrayBuffer));
      req.end();
    })) as typeof fetch;
}

describe.skipIf(why !== null)(`several customer surfaces, on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;

      /** The order page as a browser on `host` opens it: its config read there, its door speaking there, what it heard. */
      async function siteOn(host: string): Promise<{ diner: AdminiumDiner; doc: Record<string, unknown>; heard: Gate[] }> {
        const fetchImpl = on(stand.server.base, host);
        const doc = (await (await fetchImpl(`${stand.server.base}${CONFIG}`)).json()) as Record<string, unknown>;
        const heard: Gate[] = [];
        const diner = new AdminiumDiner(
          { baseUrl: stand.server.base, publishableKey: String(doc["publishableKey"]), publicKeys: (doc["publicKeys"] ?? {}) as Record<string, string>, tables: doc["tables"] as Record<string, string> },
          { fetch: fetchImpl, storage: null, ears: { refused: (gate) => heard.push(gate) } },
        );
        return { diner, doc, heard };
      }

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_surfaces_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { built: true });
        // The owner's surfaces beside the kitchen's own, each on a domain of its own.
        ok(await stand.staff.put("/api/v1/surfaces/ordering/customer-surfaces", { surfaces: [{ id: "main" }, { id: "canteen", name: "Canteen", audience: "group" }, { id: "shut", name: "Shut", open: false }] }));
        ok(await stand.staff.put("/api/v1/surfaces/domains", { domains: { [MEMBERS]: { appKey: "ordering", side: "customer", surface: "canteen" }, [SHUT]: { appKey: "ordering", side: "customer", surface: "shut" } } }));
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("installs the manifest that keeps the settings read open on every surface, and nothing else", () => {
        const manifest = JSON.parse(readFileSync(join(REPO, "manifest.json"), "utf8")) as { publicAccess: { table: string; methods: string[]; everySurface?: true }[] };
        expect(manifest.publicAccess.filter((e) => e.everySurface === true).map((e) => `${e.methods.join()} ${e.table}`)).toEqual(["GET settings"]);
      });

      it("names each surface in its config, and serves the switched-off one", async () => {
        expect(surfaceOf((await siteOn(MEMBERS)).doc["surface"])).toEqual({ id: "canteen", name: "Canteen", audience: "group", open: true, primary: MEMBERS });
        // Adminium serves a switched-off surface only to an app that keeps something open on every surface.
        expect(surfaceOf((await siteOn(SHUT)).doc["surface"])).toMatchObject({ id: "shut", open: false });
        const own = ok(await new Caller(stand.server.base).get<Record<string, unknown>>(CONFIG));
        expect(surfaceOf(own["surface"])).toMatchObject({ id: "main", audience: "open", open: true });
      });

      it("refuses a stranger on Canteen the menu, heard as the sign-in gate, and still reads the kitchen's settings", async () => {
        const { diner, heard } = await siteOn(MEMBERS);
        expect((await diner.settings())["venue_name"]).toBe("Juniper Kitchen");
        expect((await diner.menu()).items).toEqual([]);
        expect(await diner.hours()).toEqual([]);
        expect(heard).toContain("sign-in");
        // The kitchen's own address is open to all, as it always was.
        const own = await siteOn("127.0.0.1");
        expect((await own.diner.menu()).items.length).toBeGreaterThan(0);
        expect(own.heard).toEqual([]);
      });

      it("keeps the settings on the switched-off surface, and nothing else", async () => {
        const { diner, heard } = await siteOn(SHUT);
        expect((await diner.settings())["venue_name"]).toBe("Juniper Kitchen");
        expect([(await diner.menu()).items, await diner.hours(), await diner.closures()]).toEqual([[], [], []]);
        expect(heard).toContain("closed");
        expect(heard).not.toContain("sign-in");
      });

      it("draws the gate in a real browser on each domain, a legal page open behind it", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          // The order page as a browser on `host` asks for it: every request goes to this server naming the domain as its
          // `Host` (a browser always names the port it dials, so the request goes through Node, as `on` sends it).
          let host = SHUT;
          await page.route("**/*", async (route) => {
            const asked = route.request();
            const res = await on(stand.server.base, host)(asked.url(), { method: asked.method(), headers: await asked.allHeaders(), ...(asked.postData() === null ? {} : { body: asked.postData()! }) });
            await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers.entries()), body: Buffer.from(await res.arrayBuffer()) });
          });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          const drawn = (selector: string) =>
            page.waitForSelector(selector, { timeout: 30_000 }).catch(async (error: unknown) => {
              throw new Error(`${String(error)}\nthe page at ${page.url()} drew: ${(await page.locator("body").innerText()).slice(0, 1500)}\nerrors: ${errors.join("; ")}`);
            });
          await page.goto(`${stand.server.base}/`);
          await drawn('main#main h1:has-text("This page is closed")');
          expect(await page.locator(".jn-head-nav .jn-head-link").count()).toBe(0);
          // The kitchen's name, from the settings every surface keeps open.
          expect(await page.locator(".jn-gate-line").textContent()).toContain("Juniper Kitchen");
          // A legal page opens behind the closed gate, as on any surface.
          await page.goto(`${stand.server.base}/legal/terms`);
          await drawn('main#main [data-legal-page="terms"]');
          expect(await page.locator('main#main h1:has-text("This page is closed")').count()).toBe(0);
          host = MEMBERS;
          await page.goto(`${stand.server.base}/menu`);
          await drawn('main#main input[type="email"]');
          expect(await page.locator(".jn-gate-why").textContent()).toContain("Juniper Kitchen keeps this page for its diners.");
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      });

      // Last: it closes every surface of the install.
      it("answers the config 503 SURFACE_CLOSED once the kitchen's key is taken back, read as closed", async () => {
        const doc = ok(await new Caller(stand.server.base).get<{ publishableKey: string }>(CONFIG));
        const keys = ok(await stand.staff.get<{ keys: { id: string; prefix: string; revokedAt: string | null }[] }>("/api/v1/public-keys")).keys;
        const key = keys.find((k) => k.revokedAt === null && k.prefix !== "" && doc.publishableKey.startsWith(k.prefix));
        expect(key, JSON.stringify(keys.map((k) => k.prefix))).toBeDefined();
        ok(await stand.staff.send("DELETE", `/api/v1/public-keys/${key!.id}`));
        for (const host of ["127.0.0.1", MEMBERS]) {
          const res = await on(stand.server.base, host)(`${stand.server.base}${CONFIG}`);
          const body = (await res.json()) as { error?: { code?: string } };
          expect([host, res.status, body.error?.code]).toEqual([host, 503, "SURFACE_CLOSED"]);
        }
        // The order page's own config read says closed, with nothing else to read.
        const read = await resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: MOUNT, origin: stand.server.base, fetchImpl: ((url: string, init?: RequestInit) => fetch(new URL(url, stand.server.base), init)) as typeof fetch });
        expect(read).toBe("closed");
      });
    });
  });
});
