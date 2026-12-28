// @vitest-environment happy-dom
/**
 * A guest's points on the order page, over the demo's Adminium: joining with a
 * press, the card's figures, a swap and its undoing, a reward on an order
 * beside a code, what the order brings, leaving — and nothing at all where the
 * kitchen has no program.
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { beside, brings, carriedRules, keptAfterLeaving, myPointsOf, rulesOf, settingsRulesOf, takesRate, toCarry, type MyPoints, type PointsEntry } from "../data/points.ts";
import { setSources } from "../data/sources.ts";
import { ApiError, type Row } from "../data/wire.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { DEMO_SIGN_IN } from "../demo/diner.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { lineKey } from "../lib/menu.ts";
import { signedIn, useAccount } from "../state/account.ts";
import { applyCode, applyReward, loadDiner, orderBody, placeOrder, replaceCart, runQuote, setField, useDiner } from "../state/diner.ts";
import { doPoints, readMyPoints, usePoints } from "../state/points.ts";
import { OrdersPage } from "./Account.tsx";
import { CheckoutPoints, BringsLine } from "./Points.tsx";
import { Totals } from "./cartParts.tsx";

let demo: DemoAdminium;
let root: Root | null = null;

const ROLES: Record<string, string> = { region: "section", button: "button", dialog: '[role="dialog"]', status: '[role="status"]' };
const nameOf = (el: Element): string => {
  const by = el.getAttribute("aria-labelledby");
  return (el.getAttribute("aria-label") ?? (by === null ? el.textContent : document.getElementById(by)?.textContent) ?? "").trim();
};
const all = (role: string, name?: string | RegExp, within: ParentNode = document): HTMLElement[] =>
  [...within.querySelectorAll<HTMLElement>(ROLES[role]!)].filter((el) => name === undefined || (typeof name === "string" ? nameOf(el) === name : name.test(nameOf(el))));
/** The one element of a role by its name, as a reader hears it. */
function one(role: string, name?: string | RegExp, within: ParentNode = document): HTMLElement {
  const found = all(role, name, within);
  if (found.length !== 1) throw new Error(`${String(found.length)} ${role} named ${String(name)}: ${all(role, undefined, within).map(nameOf).join(" | ")}`);
  return found[0]!;
}
const press = (role: string, name: string, within?: ParentNode) => act(async () => one(role, name, within).click());
const until = (check: () => void) => act(() => vi.waitFor(check));
async function render(what: ReactNode): Promise<void> {
  const box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
  await act(async () => root!.render(<I18nProvider>{what}</I18nProvider>));
}

async function open(email: string | null): Promise<void> {
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  useDiner.setState(useDiner.getInitialState(), true);
  useAccount.setState(useAccount.getInitialState(), true);
  usePoints.setState(usePoints.getInitialState(), true);
  await loadDiner();
  await until(() => expect(usePoints.getState().program).not.toBeNull());
  if (email === null) return;
  if (!demo.world.all("customers").some((one) => one["email"] === email)) demo.world.insert("customers", { email, name: "Ama" });
  await demo.diner.requestSignIn(email);
  await demo.diner.verifyCode(email, DEMO_SIGN_IN.code);
  await signedIn();
}
const page = () => render(<OrdersPage />);
const card = () => one("region", "Your points");

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("the account page", () => {
  it("shows a member what they have, what it gets them, what comes next and when it ends", async () => {
    await open("kwame.b@mail.example");
    await page();
    const text = card().textContent!;
    for (const words of ["286", "Regular", "Enough for $5.00 off today, with 36 points to spare.", "250 points", "$12.00 off500 points · 214 to go", "At the counter only", "Coffee at the counter180 points · you have enough", "January 31, 2029120", "We e-mail you 30 days before."]) expect(text).toContain(words);
    // Only what can be had here and now is offered to swap.
    expect(all("button", /^Swap/, card())).toHaveLength(1);
  });

  it("asks before a swap, says what is left, and undoes it", async () => {
    await open("kwame.b@mail.example");
    await page();
    await press("button", "Swap 250 points for $5.00 off", card());
    const ask = one("dialog", "Swap for $5.00 off?");
    expect(ask.textContent).toContain("It costs 250 points. Left after that: 36 points.");
    await press("button", "Swap", ask);
    await until(() => expect(one("status").textContent).toBe("Swapped. You have 36 points left."));
    expect(card().textContent).toContain("214 points more and you have $5.00 off.");
    await press("button", "Undo $5.00 off: 250 points come back");
    await press("button", "Undo", one("dialog"));
    await until(() => expect(usePoints.getState().mine!.member!.balance).toBe(286));
    expect(usePoints.getState().mine!.held).toEqual([]);
  });

  it("offers no joining while the owner has written no terms", async () => {
    await open("ama@mail.example");
    const program = usePoints.getState().program!;
    usePoints.setState({ program: { ...program, rules: { ...program.rules, terms: null } } });
    await page();
    expect(all("region", "Collect points")).toEqual([]);
    expect(document.querySelector(".has-points")).toBeNull();
  });

  it("joins nobody by themselves: the press does, with the terms to read; and leaves with a press", async () => {
    await open("ama@mail.example");
    await page();
    expect(usePoints.getState().mine).toEqual({ member: null, months: [], entries: [], held: [] });
    expect(one("region", "Collect points").textContent).toContain("By joining you say yes to the terms of the program. Points end after 36 months. You can leave at any time.");
    await press("button", "terms of the program");
    expect(one("dialog", "Terms of the program").textContent).toContain("You can leave at any time on your account page");
    await press("button", "Close");
    await press("button", "Join");
    await until(() => expect(card().textContent).toContain("250 points more"));
    await press("button", "Leave", card());
    await press("button", "Leave the program", one("dialog"));
    await until(() => expect(one("status").textContent).toContain("You have left the program."));
  });

  it("shows nothing at all where the kitchen has no program, or Offers is off", async () => {
    await open("kwame.b@mail.example");
    vi.spyOn(demo.diner, "pointsProgram").mockResolvedValue(null);
    usePoints.setState(usePoints.getInitialState(), true);
    await loadDiner();
    await readMyPoints();
    await page();
    expect(document.body.textContent).not.toMatch(/point/i);
  });

  it("never shows a balance below nothing, says what is open, and counts from there", async () => {
    await open("kwame.b@mail.example");
    const mine = usePoints.getState().mine!;
    usePoints.setState({ mine: { ...mine, member: { ...mine.member!, balance: -20 }, months: [] } });
    await page();
    expect(card().textContent).toContain("Your points0");
    expect(card().textContent).toContain("20 points are still open from a refund.");
    expect(card().textContent).toContain("270 points more and you have $5.00 off.");
  });
});

describe("a press counts once", () => {
  it("is sent again with its own key when no answer came, and believed by the points alone", async () => {
    await open("kwame.b@mail.example");
    const real = demo.diner.pointsAct.bind(demo.diner);
    const keys: string[] = [];
    vi.spyOn(demo.diner, "pointsAct").mockImplementation(async (what, key?: string) => {
      keys.push(String(key));
      // It went through and its answer was lost; the same key again is refused, having counted already.
      if (keys.length === 1) {
        await real(what);
        throw new ApiError(0, "PUBLIC_NETWORK_UNAVAILABLE", "lost");
      }
      throw new ApiError(400, "PUBLIC_WRITE_REFUSED", "refused");
    });
    expect(await doPoints({ kind: "swap", reward: "1" })).toBe(true);
    expect([keys.length, new Set(keys).size, usePoints.getState().mine!.member!.balance, usePoints.getState().done]).toEqual([2, 1, 36, "swapped"]);
  });

  it("says so when nothing came of it", async () => {
    await open("kwame.b@mail.example");
    vi.spyOn(demo.diner, "pointsAct").mockRejectedValue(new ApiError(409, "PUBLIC_CARD_REFUSED", "no"));
    expect(await doPoints({ kind: "swap", reward: "1" })).toBe(false);
    expect(usePoints.getState()).toMatchObject({ failed: true, busy: false, done: null });
  });
});

describe("checkout", () => {
  const dish = (name: string) => demo.world.all("menu_items").find((one) => one["name"] === name)!.id;
  const draw = () => render(<><CheckoutPoints /><Totals gap={10} removable /><BringsLine /></>);
  async function cart(name = "Margherita", qty = 1): Promise<void> {
    replaceCart([{ key: lineKey(dish(name), [], ""), dishId: dish(name), qty, options: [], note: "" }]);
    await runQuote();
    await until(() => expect(useDiner.getState().quote?.state).toBe("ok"));
  }

  it("offers the points as a reward, puts it on the order after the question, and takes it off again", async () => {
    await open("kwame.b@mail.example");
    await cart();
    await draw();
    expect(document.body.textContent).toContain("You have 286 points");
    expect(document.body.textContent).toContain("For 250 points you get $5.00 off.");
    const net = Number(useDiner.getState().quote!.reply!.data["net"]);
    expect(document.body.textContent).toContain(`This order brings ${String(Math.floor(net))} points when you pick it up.`);
    await press("button", "Swap and use now");
    await press("button", "Swap", one("dialog"));
    await until(() => expect(document.body.textContent).toContain("Reward: $5.00 off"));
    expect(document.body.textContent).toContain(`This order brings ${String(Math.floor(net - 5))} points`);
    await press("button", "Remove $5.00 off");
    // Still theirs, and offered as the reward in hand.
    await until(() => expect(document.body.textContent).toContain("You have a reward: $5.00 off"));
    expect(useDiner.getState().reward).toBeNull();
  });

  it("places nothing while a reward is being put on the order: the press waits for the price with it", async () => {
    await open("kwame.b@mail.example");
    await cart("Margherita", 3);
    setField("name", "Kwame");
    setField("email", "kwame.b@mail.example");
    await doPoints({ kind: "swap", reward: "1" });
    const held = usePoints.getState().mine!.held[0]!;
    const before = demo.world.all("orders").length;
    const asked = applyReward(held);
    expect(await placeOrder("en-US")).toBeNull();
    expect(demo.world.all("orders").length).toBe(before);
    expect(await asked).toBe(true);
    const placed = await placeOrder("en-US");
    expect(demo.world.where("order_codes", (c) => c["order_id"] === placed!.id).map((c) => c["typed"])).toEqual([`held:${held.id}`]);
  });

  it("sends a code first and the reward after it, and a refusal takes off the one it names", async () => {
    await open("kwame.b@mail.example");
    await cart("Margherita", 3);
    await doPoints({ kind: "swap", reward: "1" });
    const held = usePoints.getState().mine!.held[0]!;
    expect(await applyCode("LUNCH5")).toBe(true);
    expect(await applyReward(held)).toBe(true);
    expect(orderBody().children["order_codes"]).toEqual([{ values: { typed: "LUNCH5" } }, { values: { typed: `held:${held.id}` } }]);
    vi.spyOn(demo.diner, "quote").mockRejectedValueOnce(new ApiError(400, "PUBLIC_WRITE_REFUSED", "no", { child: "order_codes", index: 1, reason: "add-on-off" }));
    setField("note", "x");
    await runQuote();
    expect(useDiner.getState()).toMatchObject({ code: "LUNCH5", reward: null, rewardError: { kind: "off" }, codeError: null });
  });

  it("says a code cannot be used right now while Offers is switched off, never that it is wrong", async () => {
    await open(null);
    await cart();
    for (const reason of ["add-on-off", "add-on-unavailable"]) {
      vi.spyOn(demo.diner, "quote").mockRejectedValueOnce(new ApiError(400, "PUBLIC_WRITE_REFUSED", "no", { child: "order_codes", index: 0, reason }));
      expect(await applyCode("LUNCH5")).toBe(false);
      expect(useDiner.getState().codeError, reason).toEqual({ kind: "off" });
    }
  });
});

describe("the rules and the figures", () => {
  it("counts whole points on what the dishes came to, from the least an order needs", () => {
    const rules = { by: "money" as const, each: 1.5, from: 10, months: 36, warnDays: 30, terms: null };
    expect([brings(rules, 9.99), brings(rules, 10), brings(rules, 11), brings({ ...rules, by: "order", each: 20 }, 11), brings(rules, 0)]).toEqual([0, 15, 16, 20, 0]);
  });

  it("carries the program over only when something moved, whatever an engine spells a number as; and empties it when it is off", () => {
    const settings = { id: 1, points_state: "on", points_by: "money", points_each: "1.00", points_from: "0.0000", points_months: 36, points_warn_days: 30, points_terms: "T" } as unknown as Row;
    const wanted = carriedRules(settings);
    const kept = { id: 1, points_on: 1, points_by: "money", points_each: 1, points_from: 0, points_months: 36, points_warn_days: 30, points_terms: "T" } as unknown as Row;
    expect(toCarry(kept, wanted)).toBeNull();
    expect(toCarry(kept, carriedRules({ ...settings, points_each: "2" } as unknown as Row))).toEqual({ points_each: "2" });
    for (const off of [null, { ...settings, points_state: "off" } as unknown as Row, { id: 1 } as unknown as Row]) expect(rulesOf({ ...kept, ...toCarry(kept, carriedRules(off)) } as Row)).toBeNull();
    // A kitchen that never had a program writes no row at all.
    expect(toCarry(undefined, carriedRules(null))).toBeNull();
  });

  it("says whether the Offers in use keeps points and takes an order's rate, whatever the switch says; and leaves out what an earlier install has no place for", () => {
    expect([{ tables: { settings: "offers_settings", points_rate_changes: "offers_points_rate_changes" } }, { tables: { settings: "offers_settings" } }, {}, undefined].map((one) => takesRate(one as { tables?: Record<string, string> } | undefined))).toEqual([true, false, false, false]);
    const off = { id: 1, points_state: "off", points_each: "1.00" } as unknown as Row;
    expect(carriedRules(off, true)).toMatchObject({ points_on: 1, points_rated: 1, points_each: null });
    expect(carriedRules(off)).toMatchObject({ points_on: 1, points_rated: null, points_each: null });
    expect(carriedRules({ id: 1 } as unknown as Row)).toMatchObject({ points_on: null, points_rated: null });
    // A first row is made without it, then read again; a row of an install from before it never gets it.
    expect(toCarry(undefined, carriedRules(off, true))).toEqual({ points_on: 1 });
    expect(toCarry({ id: 1, points_on: 1 } as unknown as Row, carriedRules(off, true))).toBeNull();
    expect(toCarry({ id: 1, points_on: 1, points_rated: null } as unknown as Row, carriedRules(off, true))).toEqual({ points_rated: 1 });
    expect([settingsRulesOf(off), settingsRulesOf(undefined), settingsRulesOf({ ...off, points_state: "ending" } as Row), settingsRulesOf({ ...off, points_state: "on" } as Row)?.each]).toEqual([null, null, null, 1]);
  });

  it("says beside a line why it is there: the owner's words, the order, the reward or the place, never another app's bare number", () => {
    const line = (more: Partial<PointsEntry>): PointsEntry => ({ id: "1", at: "2026-07-28T18:40:00Z", kind: "earn", points: 5, label: "2041", app: "ordering", said: null, ...more });
    expect([
      beside(line({})),
      beside(line({ app: "pos" })),
      beside(line({ app: "bookings", kind: "return" })),
      beside(line({ app: "ecommerce-shop" })),
      beside(line({ app: "fitness" })),
      beside(line({ app: null })),
      beside(line({ kind: "swap", label: "Coffee", app: "pos" })),
      beside(line({ kind: "undo", label: "118", app: "pos" })),
      beside(line({ kind: "adjust", label: null, app: null, said: "Sorry for the wait" })),
    ]).toEqual([{ order: "2041" }, { place: "points.at.pos" }, { place: "points.at.bookings" }, { place: "points.at.shop" }, { place: "points.at.elsewhere" }, null, { reward: "Coffee" }, null, { said: "Sorry for the wait" }]);
  });

  it("knows what is kept of whoever leaves: a year while they owe points, 60 days after a swap, undone or not, and nothing an older Offers does not keep", () => {
    const now = Date.parse("2026-07-28T18:40:00Z");
    const mine = (balance: number, kinds: PointsEntry["kind"][], days = 3, said: { said?: string | null } = { said: null }): MyPoints => ({
      member: { balance, ever: 0, level: null },
      months: [],
      entries: kinds.map((kind, i) => ({ id: String(i), at: new Date(now - days * 86_400_000).toISOString(), kind, points: 1, label: null, app: null, ...said })),
      held: [],
    });
    const kept = (of: MyPoints | null) => keptAfterLeaving(of, now);
    expect([kept(null), kept(mine(10, ["earn"])), kept(mine(10, ["earn", "swap"])), kept(mine(10, ["earn", "swap", "undo"])), kept(mine(10, ["earn", "swap"], 61)), kept(mine(-3, ["earn", "swap"], 61)), kept(mine(-3, ["earn", "swap"], 3, {}))]).toEqual([null, null, "days", "days", null, "year", null]);
  });

  it("reads a reward as open by its uses, its last day and its price in points", () => {
    const voucher = (more: Record<string, unknown>) => ({ id: 1, public_name: "A", uses_total: 1, uses_left: null, expires_on: "2026-08-01", points_spent: 50, ...more }) as unknown as Row;
    const held = (row: Row) => myPointsOf({ members: [], lots: [], entries: [], vouchers: [row] }, { levels: [], rewards: [] }, "2026-07-28").held.length;
    expect([held(voucher({})), held(voucher({ uses_left: 0 })), held(voucher({ expires_on: "2026-07-27" })), held(voucher({ points_spent: null }))]).toEqual([1, 0, 0, 0]);
  });
});
