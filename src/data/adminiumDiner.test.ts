/**
 * The order page's door over a fake public API: the refs it names, the
 * sessions it keeps for the tab (one per key), and the answers it reads back.
 */
import { describe, expect, it } from "vitest";

import { AdminiumDiner } from "./adminiumDiner.ts";
import { ApiError } from "./wire.ts";

const BASE = "https://kitchen.example";
const served = { baseUrl: BASE, publishableKey: "adm_pub_customer", tables: { orders: "ordering_orders" }, publicKeys: { link: "adm_pub_link" } };

/** Session storage as a tab has it. */
function tab(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}

type Seen = { method: string; path: string; key: string | null; session: string | null; body: unknown };

/** A public API answering by method and path; every request kept. */
function fakeApi(route: (seen: Seen) => { status?: number; body: unknown } | undefined) {
  const seen: Seen[] = [];
  const fetch: typeof globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    const s: Seen = {
      method: (init?.method ?? "GET").toUpperCase(),
      path: url.pathname.replace("/api/v1/public", ""),
      key: headers.get("authorization"),
      session: headers.get("x-adminium-public-session"),
      body: typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : null,
    };
    seen.push(s);
    const reply = route(s) ?? (s.path === "/challenge" ? { body: { data: { id: "ch", salt: "s", difficulty: 1, expiresAt: Date.now() + 60_000 } } } : { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND", message: "no" } } });
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200, headers: { "content-type": "application/json" } });
  }) as typeof globalThis.fetch;
  return { fetch, seen };
}

const PLACED = {
  data: { id: 118, number: "2118", total: "23.27", pickup_at: "2026-07-28T19:00:00.000Z" },
  children: { order_items: [] },
  link: { key: "link", token: "LINKCODE12345678", session: "link-session", expiresAt: Date.now() + 30 * 60_000 },
};

describe("placing an order", () => {
  it("sends the price shown and the retry key with the save, never with the quote", async () => {
    const api = fakeApi((s) => (s.path.endsWith("/dry-run") ? { body: { data: { total: "23.27" }, children: {}, capacity: [], exact: true } } : s.method === "POST" && s.path === "/records/ordering_orders_verified_2" ? { status: 201, body: PLACED } : undefined));
    const diner = new AdminiumDiner(served, { fetch: api.fetch, storage: tab() });
    const body = { values: { pickup_at: "2026-07-28T19:00:00.000Z" }, children: { order_items: [{ values: { menu_item_id: 3, qty: 1 } }] }, expect: { total: "23.27" } };
    await diner.quote(body);
    await diner.place(body, "k".repeat(32));
    const [quote, save] = api.seen.filter((s) => s.path.startsWith("/records/"));
    expect(quote!.body).toEqual({ values: body.values, children: body.children });
    expect(save!.body).toMatchObject({ values: { ...body.values, client_key: "k".repeat(32) }, expect: { total: "23.27" } });
    expect(save!.key).toBe("Bearer adm_pub_customer");
  });

  it("follows the order it placed through the link key's session, and keeps it for the tab", async () => {
    const storage = tab();
    const api = fakeApi((s) => {
      if (s.method === "POST") return { status: 201, body: PLACED };
      if (s.path === "/records/ordering_orders_claimed") return { body: { data: [{ id: 118, number: "2118", status: "placed" }] } };
      if (s.path.startsWith("/records/ordering_order_item")) return { body: { data: [] } };
      return undefined;
    });
    const diner = new AdminiumDiner(served, { fetch: api.fetch, storage });
    const reply = await diner.place({ values: {}, children: { order_items: [] } }, "k".repeat(32));
    expect(reply.link).toEqual({ key: "link", token: "LINKCODE12345678" });
    // A reload: a new door on the same tab.
    const again = new AdminiumDiner(served, { fetch: api.fetch, storage });
    expect((await again.linkedOrder()).order["number"]).toBe("2118");
    const read = api.seen.find((s) => s.path === "/records/ordering_orders_claimed")!;
    expect([read.key, read.session]).toEqual(["Bearer adm_pub_link", "link-session"]);
  });

  it("answers an order's page with no session as nobody's", async () => {
    const diner = new AdminiumDiner(served, { fetch: fakeApi(() => undefined).fetch, storage: tab() });
    await expect(diner.linkedOrder()).rejects.toMatchObject({ status: 404, code: "PUBLIC_REF_NOT_FOUND" });
  });
});

describe("an order to a door where the driver takes nothing", () => {
  const made = (due: string) => {
    const api = fakeApi((s) => {
      if (s.method === "POST") return { status: 201, body: { ...PLACED, data: { ...PLACED.data, status: "paying" }, payment: { cards: 1, amount: "23.27", due } } };
      if (s.method === "PATCH") return { body: { data: { id: 118, status: "placed" } } };
      return undefined;
    });
    return { api, diner: new AdminiumDiner(served, { fetch: api.fetch, storage: tab() }) };
  };
  const body = { values: {}, children: { order_items: [] } };

  it("goes through the door that waits for a payment, priced there too, and is new at once when gift cards paid it all", async () => {
    const { api, diner } = made("0.00");
    await diner.quote(body, { deliver: true, paidFirst: true }).catch(() => undefined);
    const reply = await diner.place(body, "k".repeat(32), { deliver: true, paidFirst: true });
    expect(reply.data["status"]).toBe("placed");
    const sent = api.seen.filter((s) => s.path.startsWith("/records/")).map((s) => `${s.method} ${s.path}`);
    expect(sent).toEqual(["POST /records/ordering_orders_verified_5/dry-run", "POST /records/ordering_orders_verified_5", "PATCH /records/ordering_orders_claimed/118"]);
  });

  it("waits for as long as something is left to pay, and an order for the pay page is left to its payment", async () => {
    for (const [due, way] of [["5.00", { paidFirst: true }], ["0.00", { payNow: true }]] as const) {
      const { api, diner } = made(due);
      expect((await diner.place(body, "k".repeat(32), { deliver: true, ...way })).data["status"]).toBe("paying");
      expect(api.seen.filter((s) => s.method === "PATCH")).toEqual([]);
    }
  });
});

describe("the order's own link", () => {
  it("opens it, and says when it is unknown or closed", async () => {
    const api = fakeApi((s) => (s.path === "/claim/token" ? ((s.body as { token: string }).token === "OPEN" ? { body: { data: { session: "s", expiresAt: Date.now() + 60_000, level: "verified" } } } : (s.body as { token: string }).token === "SHUT" ? { status: 410, body: { error: { code: "LINK_EXPIRED", message: "gone" } } } : undefined) : undefined));
    const diner = new AdminiumDiner(served, { fetch: api.fetch, storage: tab() });
    expect((await diner.openLink("OPEN")).session).toBe("s");
    await expect(diner.openLink("SHUT")).rejects.toMatchObject({ status: 410, code: "LINK_EXPIRED" });
    await expect(diner.openLink("NONE")).rejects.toMatchObject({ status: 404 });
  });
});

describe("signing in", () => {
  const signIn = (answers: (s: Seen) => { status?: number; body: unknown } | undefined) =>
    fakeApi((s) => {
      if (s.path === "/claim/link") return { status: 202, body: { data: { sentTo: "k•••@m•••.example" } } };
      if (s.path === "/claim/link/peek") return { body: { data: { firstName: "Kwame" } } };
      if (s.path === "/claim/link/verify") return { body: { data: { session: "person", expiresAt: Date.now() + 30 * 60_000, level: "verified" } } };
      return answers(s);
    });

  it("reads who is signed in from their own row, and keeps no address of theirs in the browser", async () => {
    const api = signIn((s) => (s.path === "/records/ordering_customers_claimed" ? { body: { data: [{ name: "Kwame B.", email: "kwame.b@mail.example" }] } } : undefined));
    const storage = tab();
    const diner = new AdminiumDiner(served, { fetch: api.fetch, storage });
    await diner.requestSignIn("kwame.b@mail.example");
    await diner.verifyCode("kwame.b@mail.example", "284716");
    expect(await diner.signedIn()).toMatchObject({ email: "kwame.b@mail.example", name: "Kwame B." });
    for (let i = 0; i < storage.length; i += 1) expect(storage.getItem(storage.key(i)!)).not.toContain("kwame.b@");
  });

  it("says a wrong code with the tries left", async () => {
    const api = fakeApi((s) => (s.path === "/claim/link/verify" ? { status: 403, body: { error: { code: "PUBLIC_CODE_WRONG", message: "no", params: { triesLeft: 3 } } } } : undefined));
    const error = await new AdminiumDiner(served, { fetch: api.fetch, storage: tab() }).verifyCode("kwame.b@mail.example", "000000").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect([(error as ApiError).code, (error as ApiError).params["triesLeft"]]).toEqual(["PUBLIC_CODE_WRONG", 3]);
  });

  it("forgets the tab's sessions when the diner's details are deleted", async () => {
    const storage = tab();
    const api = signIn((s) => (s.method === "DELETE" && s.path === "/account" ? { body: { data: {} } } : s.method === "POST" && s.path === "/records/ordering_orders_verified_2" ? { status: 201, body: PLACED } : undefined));
    const diner = new AdminiumDiner(served, { fetch: api.fetch, storage });
    await diner.place({ values: {}, children: { order_items: [] } }, "k".repeat(32));
    await diner.verifyLink("TOKEN");
    expect(storage.length).toBeGreaterThanOrEqual(2);
    await diner.forget();
    expect([storage.getItem("ordering.session.customer"), storage.getItem("ordering.session.link")]).toEqual([null, null]);
  });
});

describe("the kitchen's legal texts", () => {
  const LEGAL = { data: { version: 3, publishedAt: "2026-12-02T09:30:00.000Z", texts: { terms: { body: "## Terms\nOurs.", source: "own" }, privacy: { body: "  ", source: "own" }, withdrawal_info: { body: "Not ours", source: "own" } }, identity: { name: "Juniper Kitchen", address: "112 Junction Ave" } } };
  const config = (legal: unknown) => ({ body: { data: { refs: {}, timezone: "America/Los_Angeles", currency: "USD", ...(legal === undefined ? {} : { legal }) } } });
  const body = { values: { pickup_at: "2026-07-28T19:00:00.000Z" }, children: { order_items: [{ values: { menu_item_id: 3, qty: 1 } }] }, expect: { total: "23.27" }, legalVersion: 3 };

  it("reads the newest version, its written texts of the three kinds and the business; a refusal reads as none", async () => {
    const api = fakeApi((s) => (s.path === "/legal" ? { body: LEGAL } : undefined));
    expect(await new AdminiumDiner(served, { fetch: api.fetch, storage: tab() }).legal()).toEqual({ version: 3, texts: { terms: "## Terms\nOurs." }, business: { name: "Juniper Kitchen", address: "112 Junction Ave" } });
    const none = fakeApi(() => undefined);
    expect(await new AdminiumDiner(served, { fetch: none.fetch, storage: tab() }).legal()).toEqual({ version: null, texts: {}, business: null });
  });

  it("sends the version shown only where the install's config names the column for the door it places through", async () => {
    const taking = fakeApi((s) => (s.path === "/config" ? config({ scope: "i1", version: 3, legalVersion: { ordering_orders_verified_2: "legal_version" } }) : s.method === "POST" ? { status: 201, body: PLACED } : undefined));
    const diner = new AdminiumDiner(served, { fetch: taking.fetch, storage: tab() });
    await diner.place(body, "k".repeat(32));
    expect(taking.seen.find((s) => s.method === "POST")!.body).toMatchObject({ values: { legal_version: "3" } });
    // Paying now goes through the other door, which this config does not name: nothing is sent there.
    await diner.place(body, "p".repeat(32), { payNow: true });
    const toPay = taking.seen.filter((s) => s.method === "POST").at(-1)!;
    expect(toPay.path).toBe("/records/ordering_orders_verified_3");
    expect((toPay.body as { values: Record<string, unknown> }).values).not.toHaveProperty("legal_version");
    // An install still on 0.3.4: its config has no `legal`, and its door takes no version.
    const old = fakeApi((s) => (s.path === "/config" ? config(undefined) : s.method === "POST" ? { status: 201, body: PLACED } : undefined));
    await new AdminiumDiner(served, { fetch: old.fetch, storage: tab() }).place(body, "k".repeat(32));
    expect((old.seen.find((s) => s.method === "POST")!.body as { values: Record<string, unknown> }).values).not.toHaveProperty("legal_version");
    // Nothing shown, nothing asked: the config is not even read for it.
    const shown = fakeApi((s) => (s.method === "POST" ? { status: 201, body: PLACED } : undefined));
    const { legalVersion: _none, ...plain } = body;
    await new AdminiumDiner(served, { fetch: shown.fetch, storage: tab() }).place(plain, "k".repeat(32));
    expect(shown.seen.map((s) => s.path)).not.toContain("/config");
  });

  it("hands on a moved version as LEGAL_VERSION_MOVED with the newest number", async () => {
    const api = fakeApi((s) =>
      s.path === "/config"
        ? config({ scope: "i1", version: 4, legalVersion: { ordering_orders_verified_2: "legal_version" } })
        : s.method === "POST"
          ? { status: 409, body: { error: { code: "LEGAL_VERSION_MOVED", message: "moved", params: { latest: 4 } } } }
          : undefined,
    );
    const error = await new AdminiumDiner(served, { fetch: api.fetch, storage: tab() }).place(body, "k".repeat(32)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect([(error as ApiError).status, (error as ApiError).code, (error as ApiError).params["latest"]]).toEqual([409, "LEGAL_VERSION_MOVED", 4]);
  });
});

describe("the kitchen's reviews", () => {
  it("reads the app's totals (one kitchen: its about is empty), and a key that can't read them as no block", async () => {
    const totals = { data: [{ app: "ordering", about_table: "", about_key: "", count: 4, sum: 16, c1: 0, c2: 1, c3: 0, c4: 1, c5: 2 }] };
    const api = fakeApi((s) => (s.path === "/records/forms_review_totals" ? { body: totals } : undefined));
    const diner = new AdminiumDiner(served, { fetch: api.fetch, storage: tab() });
    expect(await diner.reviewSource().totals(null)).toEqual({ count: 4, sum: 16, bars: [2, 1, 0, 1, 0] });
    // An updated install whose key was never given the review lists (Forms connected after the update): 404, no block.
    const without = fakeApi(() => undefined);
    const bare = new AdminiumDiner(served, { fetch: without.fetch, storage: tab() });
    expect(await bare.reviewSource().totals(null)).toBeNull();
    expect(await bare.reviewSource().page({ about: null, stars: null, limit: 10, offset: 0 })).toEqual({ list: [], count: null, next: null });
    // Switched off: the same.
    const off = fakeApi(() => ({ status: 403, body: { error: { code: "PUBLIC_SWITCHED_OFF", message: "off" } } }));
    expect(await new AdminiumDiner(served, { fetch: off.fetch, storage: tab() }).reviewSource().totals(null)).toBeNull();
  });

  it("says what Adminium did with a review sent from the e-mail's link: on the page now, waiting, or nothing said", async () => {
    for (const [reply, state] of [[{ data: { reviewedAt: "2026-07-28T19:00:00.000Z", state: "published" } }, "published"], [{ data: { reviewedAt: "2026-07-28T19:00:00.000Z", state: "waiting" } }, "waiting"], [{ data: { reviewedAt: "2026-07-28T19:00:00.000Z" } }, null]] as const) {
      const api = fakeApi((s) => (s.path === "/review-link/take" ? { status: 201, body: reply } : undefined));
      expect(await new AdminiumDiner(served, { fetch: api.fetch, storage: tab() }).sendReviewLink("tok", { stars: 5, title: null, body: "Good." })).toEqual({ state });
    }
  });
});
