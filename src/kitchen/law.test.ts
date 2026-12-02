/**
 * The price conversion as the kitchen screen runs it, on the demo's Adminium:
 * a German kitchen from before 0.3.4, its prices with 7 % added on top. Every
 * price on the menu is converted once, at the kitchen's own rate; a price
 * changed by hand in between is left as it is and named; a conversion stopped
 * part way is finished from its plan without converting a price twice; and a
 * finished one is never offered again.
 */
import { beforeEach, describe, expect, it } from "vitest";

import { setSources } from "../data/sources.ts";
import { DemoAdminium } from "../demo/adminium.ts";
import { buildPlan, converted, readPlan, toMinor, withVat } from "../lib/convert.ts";
import { canConvert, lawAsks, lawFigures } from "../lib/vat.ts";
import { loadKitchen, openResume, previewConversion, runConversion, useKitchen } from "../state/kitchen.ts";

let demo: DemoAdminium;
const world = () => demo.world;
const settings = () => world().settings();
const prices = () => [...world().all("menu_items").map((d) => [`d${String(d.id)}`, toMinor(d["price"], 2)] as const), ...world().all("modifiers").map((o) => [`o${String(o.id)}`, toMinor(o["price_delta"], 2)] as const)];

beforeEach(async () => {
  demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  const row = world().update("settings", settings().id, { home_country: "DE", sells_eu: null, tax_rate: 7, tax_mode: null, set_up_at: null, vat_convert: null });
  world().update("settings", settings().id, lawFigures(row));
  useKitchen.setState({ load: "busy", signedOut: false, orders: [], slots: {}, phone: null, cancel: null, lawSheet: null });
  await loadKitchen();
});

describe("converting the menu's prices", () => {
  it("is asked of a kitchen from before 0.3.4 in the EU, previewing every price at its own rate", async () => {
    expect(lawAsks(settings())).toEqual({ country: false, vat: "old", resume: false });
    await previewConversion();
    const plan = useKitchen.getState().lawSheet!.plan;
    expect(plan.rate).toBe("7.000");
    const priced = prices().filter(([, v]) => v !== null && v !== 0);
    expect(plan.lines.length).toBe(priced.length);
    for (const line of plan.lines) expect(toMinor(line.to, 2)).toBe(withVat(toMinor(line.from, 2)!, 7000));
  });

  it("converts every price once, reads prices as including VAT, names a price changed by hand, and is never offered again", async () => {
    const was = new Map(prices());
    await previewConversion();
    const plan = useKitchen.getState().lawSheet!.plan;
    // A manager changes one dish by hand while the preview is open.
    const touched = plan.lines.find((l) => l.table === "menu_items")!;
    world().update("menu_items", touched.id, { price: 99 });
    expect(await runConversion()).toBe(true);
    const sheet = useKitchen.getState().lawSheet!;
    expect([sheet.done, sheet.kept]).toEqual([true, [touched.name]]);
    for (const [key, value] of prices()) {
      const before = was.get(key)!;
      if (key === `d${String(touched.id)}`) expect(value).toBe(9900);
      else if (before === null || before === 0) expect(value).toBe(before);
      else expect([key, value]).toEqual([key, withVat(before, 7000)]);
    }
    const row = settings();
    expect([row["tax_mode"], converted(row["vat_convert"]), readPlan(row["vat_convert"])]).toEqual(["included", true, null]);
    expect(lawAsks({ ...row, ...lawFigures(row) })).toEqual({ country: false, vat: null, resume: false });
    // Cleared by hand in the dashboard afterwards: asked again, but never offered the conversion a second time.
    world().update("settings", row.id, { tax_mode: null });
    expect(lawAsks(settings()).vat).toBe("old");
    expect(converted(settings()["vat_convert"])).toBe(true);
  });

  it("finishes a conversion stopped part way from its plan, converting no price twice", async () => {
    const was = new Map(prices());
    await previewConversion();
    const kitchen = demo.kitchen as unknown as { setPrice: (...args: unknown[]) => Promise<unknown> };
    const real = kitchen.setPrice.bind(kitchen);
    let writes = 0;
    kitchen.setPrice = async (...args: unknown[]) => {
      writes += 1;
      if (writes > 3) throw new Error("the connection dropped");
      return real(...args);
    };
    expect(await runConversion()).toBe(false);
    expect(useKitchen.getState().lawSheet!.failed).toBe(true);
    // From the moment it started, every order reads the prices as including VAT: no diner pays tax on top of a converted price.
    const row = settings();
    expect([row["tax_mode"], readPlan(row["vat_convert"])?.lines.length]).toEqual(["included", buildPlan(useKitchen.getState().menuRows!, 7, "USD").lines.length]);
    expect(lawAsks(row).resume).toBe(true);

    kitchen.setPrice = real;
    useKitchen.setState({ lawSheet: null });
    openResume();
    expect(useKitchen.getState().lawSheet!.resume).toBe(true);
    expect(await runConversion()).toBe(true);
    for (const [key, value] of prices()) {
      const before = was.get(key)!;
      expect([key, value]).toEqual([key, before === null || before === 0 ? before : withVat(before, 7000)]);
    }
    expect(converted(settings()["vat_convert"])).toBe(true);
  });

  it("is never offered for a menu shared with Point of Sale, which adds tax on top at the till, nor a second time", async () => {
    expect([canConvert(settings(), false), canConvert(settings(), true), canConvert(null, false)]).toEqual([true, false, false]);
    await previewConversion();
    await runConversion();
    expect(canConvert(settings(), false)).toBe(false);
  });
});
