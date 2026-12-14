/**
 * `resolveSurfaceConfig` — the resolution
 * order is the contract: baked wins outright; only a hosted CUSTOMER build
 * fetches; every malformed answer degrades to null (the app's hard-stop),
 * never to a thrown boot.
 */
import { describe, expect, it, vi } from "vitest";

import { dinerServed } from "./data/live.ts";
import { resolveSurfaceConfig, type SurfaceConfig } from "./publicConfig.ts";

/** A config read that served one (not none, not "closed"). */
const doc = (read: SurfaceConfig | "closed" | null): SurfaceConfig | null => (read === "closed" ? null : read);

const CONFIG = { baseUrl: "", publishableKey: "adm_pub_livekey0.secret" };

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("resolveSurfaceConfig", () => {
  it("baked vars win outright — no fetch happens", async () => {
    const fetchImpl = vi.fn();
    const config = await resolveSurfaceConfig({
      baked: { baseUrl: "https://api.example.com", publishableKey: "adm_pub_baked.k" },
      hostedCustomer: true,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(config).toEqual({ baseUrl: "https://api.example.com", publishableKey: "adm_pub_baked.k" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("a hosted customer build fetches the base-derived absolute path, uncached, asking for its pages in the site format", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonRes(200, CONFIG));
    const config = await resolveSurfaceConfig({
      baked: {},
      hostedCustomer: true,
      base: "/apps/clients/customer/",
      origin: "https://shop.example.com",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(fetchImpl).toHaveBeenCalledWith("/apps/clients/customer/surface-config.json?pages=2", {
      cache: "no-store",
    });
    // The served "" baseUrl means THIS origin, normalized here once.
    expect(config).toEqual({
      baseUrl: "https://shop.example.com",
      publishableKey: "adm_pub_livekey0.secret",
    });
  });

  it("carries the install's own skin entry as Adminium hands it, and none when it hands none", async () => {
    const skin = { key: "local-fernlight-skin", base: "/apps/ordering/customer/_skin/x/", data: { path: "skin.json", integrity: "sha256-AAAA" } };
    const config = (body: unknown) =>
      resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/ordering/customer/", origin: "https://order.example.com", fetchImpl: vi.fn().mockResolvedValue(jsonRes(200, body)) as unknown as typeof fetch });
    // The kit checks the entry before anything is drawn: here it is only carried.
    expect(doc(await config({ ...CONFIG, skin }))?.skin).toEqual(skin);
    expect(await config({ ...CONFIG, skin: null })).not.toHaveProperty("skin");
    expect(await config(CONFIG)).not.toHaveProperty("skin");
  });

  it("carries the tables' real names when Adminium sends them, and nothing that is not a name", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonRes(200, { ...CONFIG, tables: { reservations: "pos_reservations", settings: "pos_settings", bad: 7, empty: "" } }));
    const config = await resolveSurfaceConfig({
      baked: {},
      hostedCustomer: true,
      base: "/apps/pos/customer/",
      origin: "https://book.example.com",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(doc(config)?.tables).toEqual({ reservations: "pos_reservations", settings: "pos_settings" });
  });

  it("a served absolute baseUrl passes through untouched", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonRes(200, { ...CONFIG, baseUrl: "https://api.other.example" }));
    const config = await resolveSurfaceConfig({
      baked: {},
      hostedCustomer: true,
      base: "/apps/clients/customer/",
      origin: "https://shop.example.com",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(doc(config)?.baseUrl).toBe("https://api.other.example");
  });

  it("carries the kitchen's pages and its customer surface as Adminium names them, and nothing else", async () => {
    const config = (body: unknown) =>
      resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/ordering/customer/", origin: "https://order.example.com", fetchImpl: vi.fn().mockResolvedValue(jsonRes(200, body)) as unknown as typeof fetch });
    const pages = { base: "/apps/ordering/customer/_pages/", list: "/apps/ordering/customer/_pages/index.json" };
    const surface = { id: "staff", name: "Staff canteen", audience: "group", open: true, primary: "canteen.example.com" };
    expect(doc(await config({ ...CONFIG, pages, surface }))).toMatchObject({ pages, surface });
    // Pages anywhere but this host, and a surface the page cannot read, are left out: one surface, open to all.
    const odd = doc(await config({ ...CONFIG, pages: { base: "https://evil.example/", list: "/x" }, surface: { id: "Staff", open: true, audience: "group" } }));
    expect([odd?.pages, odd?.surface]).toEqual([undefined, undefined]);
  });

  it("reads a surface Adminium closed with nothing to serve as closed, and any other refusal as none", async () => {
    const answer = (status: number, body: unknown) =>
      resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/ordering/customer/", origin: "https://order.example.com", fetchImpl: vi.fn().mockResolvedValue(jsonRes(status, body)) as unknown as typeof fetch });
    expect(await answer(503, { error: { code: "SURFACE_CLOSED", message: "This shop is closed." } })).toBe("closed");
    expect(await answer(503, { error: { code: "UNAVAILABLE" } })).toBeNull();
    expect(await answer(404, { error: { code: "SURFACE_CLOSED" } })).toBeNull();
  });

  it("hands a rehearsal's staff token to the order page's door, and none to anyone else", async () => {
    const read = async (body: unknown) =>
      doc(await resolveSurfaceConfig({ baked: {}, hostedCustomer: true, base: "/apps/ordering/customer/", origin: "https://o.example", fetchImpl: vi.fn().mockResolvedValue(jsonRes(200, body)) as unknown as typeof fetch }))!;
    const rehearsing = await read({ ...CONFIG, rehearsal: { csrfToken: "tok-r" } });
    expect(rehearsing.rehearsal).toEqual({ csrfToken: "tok-r" });
    expect(dinerServed(rehearsing, undefined)).toEqual({ baseUrl: "https://o.example", publishableKey: CONFIG.publishableKey, csrfToken: "tok-r" });
    const diner = await read({ ...CONFIG, rehearsal: { csrfToken: "" } });
    expect(dinerServed(diner, undefined)).not.toHaveProperty("csrfToken");
    expect(dinerServed(await read(CONFIG), "adm_pub_link.k")).toEqual({ baseUrl: "https://o.example", publishableKey: CONFIG.publishableKey, publicKeys: { link: "adm_pub_link.k" } });
  });

  it("anything but a hosted customer build never fetches", async () => {
    const fetchImpl = vi.fn();
    expect(
      await resolveSurfaceConfig({
        baked: {},
        hostedCustomer: false,
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    ["a 404 (nothing bound)", () => jsonRes(404, { error: { code: "NOT_FOUND" } })],
    ["an empty key", () => jsonRes(200, { baseUrl: "", publishableKey: "" })],
    ["a non-object body", () => jsonRes(200, "nope")],
    [
      "the SPA fallback answering HTML (older server)",
      () => new Response("<!doctype html>", { status: 200, headers: { "content-type": "text/html" } }),
    ],
    ["a network failure", () => Promise.reject(new Error("offline"))],
  ])("degrades to null on %s — the hard-stop's job, never a throw", async (_name, answer) => {
    const fetchImpl = vi.fn().mockImplementation(() => {
      const value = answer();
      return value instanceof Promise ? value : Promise.resolve(value);
    });
    expect(
      await resolveSurfaceConfig({
        baked: {},
        hostedCustomer: true,
        base: "/apps/clients/customer/",
        origin: "https://shop.example.com",
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).toBeNull();
  });
});
