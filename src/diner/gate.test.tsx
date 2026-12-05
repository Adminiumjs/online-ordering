/**
 * The customer surface's gate on the order page: the config's surface read as
 * text only, the page's fetch hearing each refusal for the surface's own
 * reason, the door reading a list the surface keeps from a visitor as none
 * (the settings still read), what opens behind each gate (the legal pages;
 * the sign-in where the visitor may yet sign in), a sign-in link or code for
 * another surface sending the page to that surface's home, and the page drawn
 * behind each gate: no nav, no announcement, no pages, the footer linking
 * nothing the gate keeps shut.
 */
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../data/sources.ts", async (load) => {
  const real = await load<typeof import("../data/sources.ts")>();
  return { ...real, useNow: () => real.sources().clock.now() };
});

import DinerApp from "../app/DinerApp.tsx";
import { drawnView, EARS, gateNow, leaveForHome, leaving, listenForSurface, OPEN_PAST_GATE, setGate, surfaceOf, type Gate } from "../app/gate.ts";
import { AdminiumDiner } from "../data/adminiumDiner.ts";
import { setSources, sources } from "../data/sources.ts";
import { ApiError } from "../data/wire.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { servePages } from "../demo/pages.ts";
import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { openSignInLink, setCode, setFindEmail, signInWithCode, useAccount } from "../state/account.ts";
import { loadDiner, useDiner } from "../state/diner.ts";
import { useLegal } from "../state/legal.ts";
import { readPageList, usePages } from "../state/pages.ts";
import { goDiner, useUi, type DinerView } from "../state/ui.ts";

let demo: DemoAdminium;

beforeEach(async () => {
  setHostLocale("en-US");
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useUi.setState({ mobileMenu: false, category: "all" });
  usePages.setState({ list: [], read: {} });
  useAccount.setState({ person: null, orders: null, find: { step: "email", email: "", touched: false, codeOpen: false, code: "", sentAt: 0, sends: 0, error: null, linkExpired: false, busy: false } });
  await loadDiner();
});

afterEach(() => {
  setGate(null);
  servePages(false);
});

describe("the surface the page was served for", () => {
  it("is read as text only, and one the page cannot read is none", () => {
    expect(surfaceOf({ id: "canteen", name: " Staff canteen ", audience: "group", open: true, primary: "canteen.juniper.example" })).toEqual({ id: "canteen", name: "Staff canteen", audience: "group", open: true, primary: "canteen.juniper.example" });
    expect(surfaceOf({ id: "main", name: "", audience: "open", open: false, primary: null })).toEqual({ id: "main", name: null, audience: "open", open: false, primary: null });
    for (const bad of [null, [], { id: "Main", audience: "open", open: true }, { id: "main", audience: "everyone", open: true }, { id: "main", audience: "open", open: "yes" }]) expect(surfaceOf(bad)).toBeNull();
  });
});

describe("the page's fetch and door", () => {
  const answer = (status: number, body: unknown) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it("hears each refusal for the surface's own reason, and passes the answer on untouched", async () => {
    const heard: Gate[] = [];
    const ears = { refused: (g: Gate) => heard.push(g) };
    for (const [status, code] of [[401, "SURFACE_SIGN_IN_REQUIRED"], [403, "SURFACE_NOT_MEMBER"], [403, "SURFACE_CLOSED"], [403, "FORBIDDEN"], [404, "SURFACE_CLOSED"]] as const) {
      const res = await listenForSurface(answer(status, { error: { code } }), ears)("/api/v1/public/records/x");
      expect(res.status).toBe(status);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe(code);
    }
    expect(heard).toEqual(["sign-in", "not-member", "closed"]);
  });

  it("keeps a closed page closed whatever is refused after", () => {
    EARS.refused("closed");
    EARS.refused("sign-in");
    expect(gateNow()).toBe("closed");
  });

  it("reads what the surface keeps from a stranger as none, the kitchen's settings still, and hears the sign-in gate", async () => {
    const heard: Gate[] = [];
    const settingsRow = { id: 1, venue_name: "Juniper Kitchen", phone: "(555) 010-2030" };
    // Adminium on a members' surface: the config and the settings answer, every other list is refused for the surface.
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/public/config")) return new Response(JSON.stringify({ data: { timezone: "America/Los_Angeles", currency: "USD", now: "2026-07-28T18:40:00Z", refs: {}, claim: null } }), { status: 200 });
      if (url.includes("settings")) return new Response(JSON.stringify([settingsRow]), { status: 200 });
      return new Response(JSON.stringify({ error: { code: "SURFACE_SIGN_IN_REQUIRED", message: "Sign in to open this shop." } }), { status: 401 });
    }) as typeof fetch;
    const door = new AdminiumDiner({ baseUrl: "https://kitchen.example", publishableKey: "adm_pub_x.y" }, { fetch: fetchImpl, storage: null, ears: { refused: (g) => heard.push(g) } });
    expect((await door.settings())["venue_name"]).toBe("Juniper Kitchen");
    expect(await door.menu()).toEqual({ categories: [], items: [], groups: [], options: [] });
    expect([await door.hours(), await door.closures(), await door.slots("2026-07-28"), await door.dishes("2026-07-28")]).toEqual([[], [], [], []]);
    expect(heard).toContain("sign-in");
  });
});

describe("what opens behind a gate", () => {
  it("is the legal pages everywhere, and the sign-in where the visitor may yet sign in", () => {
    expect(OPEN_PAST_GATE).toEqual({ closed: ["legal"], "sign-in": ["legal", "find"], "not-member": ["legal", "find"] });
    const asked: DinerView[] = ["home", "menu", "checkout", "page", "legal", "find", "orders", "track"];
    expect(asked.map((v) => drawnView(v, null))).toEqual(asked);
    expect(asked.map((v) => drawnView(v, "closed"))).toEqual(["gate", "gate", "gate", "gate", "legal", "gate", "gate", "gate"]);
    expect(asked.map((v) => drawnView(v, "sign-in"))).toEqual(["find", "find", "find", "find", "legal", "find", "find", "find"]);
    expect(asked.map((v) => drawnView(v, "not-member"))).toEqual(["gate", "gate", "gate", "gate", "legal", "find", "gate", "gate"]);
  });
});

describe("a sign-in for another surface", () => {
  const here = { origin: "https://juniper.example", pathname: "/apps/ordering/customer/" };
  // The page's own address, where a link for another surface is refused.
  beforeEach(() => void vi.stubGlobal("window", { location: here }));
  afterEach(() => void vi.unstubAllGlobals());

  it("goes only to an http(s) address with no credentials, never to where the page already is", () => {
    const went: string[] = [];
    const was = leaving.to;
    leaving.to = (url) => went.push(url);
    try {
      expect(leaveForHome("https://canteen.juniper.example", "c#tok", here)).toBe(true);
      expect(leaveForHome("https://juniper.example/apps/ordering/customer/", "c#tok", here)).toBe(false);
      for (const bad of ["javascript:alert(1)", "https://u:p@evil.example/", "not an address", "", null]) expect(leaveForHome(bad, "c", here)).toBe(false);
      expect(went).toEqual(["https://canteen.juniper.example/c#tok"]);
    } finally {
      leaving.to = was;
    }
  });

  it("opens the same link, or types the same code, at that surface's home, having spent nothing here", async () => {
    const went: string[] = [];
    const was = leaving.to;
    leaving.to = (url) => went.push(url);
    const elsewhere = new ApiError(409, "SURFACE_ELSEWHERE", "This link opens on another page.", { home: "https://canteen.juniper.example" });
    const port = sources().diner;
    const spies = [vi.spyOn(port, "verifyLink").mockRejectedValue(elsewhere), vi.spyOn(port, "verifyCode").mockRejectedValue(elsewhere)];
    try {
      expect(await openSignInLink("tok-123")).toBe(false);
      // Not called expired: the link is still good, there.
      expect(useAccount.getState().find.linkExpired).toBe(false);
      setFindEmail("kwame.b@mail.example");
      setCode("123456");
      expect(await signInWithCode()).toBe(false);
      expect(useAccount.getState().find.error).toBeNull();
      expect(went).toEqual(["https://canteen.juniper.example/c#tok-123", "https://canteen.juniper.example/find"]);
    } finally {
      leaving.to = was;
      for (const spy of spies) spy.mockRestore();
    }
    // Any other refusal is what it always was.
    const other = vi.spyOn(port, "verifyLink").mockRejectedValue(new ApiError(410, "LINK_EXPIRED", "gone"));
    expect(await openSignInLink("tok-456")).toBe(false);
    expect(useAccount.getState().find.linkExpired).toBe(true);
    other.mockRestore();
  });
});

describe("the order page behind a gate", () => {
  async function page(gate: Gate, view: DinerView, setup: () => void | Promise<void> = () => undefined): Promise<string> {
    servePages(true);
    demo.world.update("settings", demo.world.settings().id, { announcement_on: true, announcement_text: "Summer bowls are back, Fridays only." });
    await loadDiner();
    await readPageList();
    await setup();
    setGate(gate);
    goDiner(view);
    Object.assign(useUi.getInitialState(), useUi.getState());
    Object.assign(useDiner.getInitialState(), useDiner.getState());
    Object.assign(usePages.getInitialState(), usePages.getState());
    Object.assign(useAccount.getInitialState(), useAccount.getState());
    Object.assign(useLegal.getInitialState(), useLegal.getState());
    return renderToString(
      <I18nProvider>
        <DinerApp link={null} />
      </I18nProvider>,
    );
  }

  it("draws every place, the announcement and the pages while there is no gate", async () => {
    const html = await page(null as unknown as Gate, "home");
    expect(html).toContain("Summer bowls are back, Fridays only.");
    expect(html).toContain('class="jn-nav jn-head-link"');
    expect(html).toContain(">Our story<");
  });

  it("closed: says so, names none of its places, and keeps the legal pages open", async () => {
    const html = await page("closed", "menu");
    expect(html).toContain("This page is closed");
    expect(html).toContain("Juniper Kitchen isn&#x27;t taking orders here just now.");
    expect(html).toMatch(/<main id="main" class="jk-rules jn-page-main" data-kit-rules-main="">/);
    expect(html).not.toContain('class="jn-nav jn-head-link"');
    expect(html).not.toContain("Summer bowls are back");
    expect(html).not.toContain("Our story");
    expect(html).toContain("data-kit-band");
    const legal = await page("closed", "legal", () => useUi.setState({ page: "terms" }));
    expect(legal).not.toContain("This page is closed");
  });

  it("sign-in: the order page's own sign-in, with a word of why", async () => {
    const html = await page("sign-in", "menu");
    expect(html).toContain("Juniper Kitchen keeps this page for its diners.");
    expect(html).toContain('type="email"');
    expect(html).not.toContain('class="jn-nav jn-head-link"');
  });

  it("not invited: who is signed in, a call to the kitchen and a way to sign in with another address", async () => {
    const html = await page("not-member", "home", () => useAccount.setState({ person: { email: "sam.reed@example.com", name: null, at: new Date(demo.now).toISOString() } }));
    expect(html).toContain("This page is for invited diners");
    expect(html).toContain("You&#x27;re signed in as sam.reed@example.com, which isn&#x27;t on Juniper Kitchen&#x27;s list.");
    expect(html).toMatch(/href="tel:[^"]+"[^>]*>.*Call Juniper Kitchen/);
    expect(html).toContain("Sign in with another address");
  });
});
