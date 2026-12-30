/**
 * The law in force, held to the manifest (product research, not legal advice):
 * the locked words; the EU switch and prices with VAT as Adminium works them
 * out (the manifest's own formulas, run by the sample's evaluator); the
 * confirmations' lines in every language; and the order page sending nothing
 * an install still on 0.3.3 cannot take.
 */
import { BUTTON_WORDS, GUARANTEE as KIT_GUARANTEE, NO_WITHDRAWAL as KIT_NO_WITHDRAWAL } from "@adminiumjs/legal-kit";
import { describe, expect, it } from "vitest";

import MANIFEST from "../../manifest.json" with { type: "json" };
import { workOut, type Formula } from "../data/sampleRows.ts";
import { lawAsks, lawFigures } from "../lib/vat.ts";
import { LOCALES } from "../manifest/labels.ts";
import { ORDER_SELECT, PUBLIC_ACCESS, SETTINGS_SELECT } from "../manifest/public.ts";
import { personalColumn } from "@adminiumjs/manifest";
import { ROLES } from "../manifest/roles.ts";
import { TABLES } from "../manifest/tables.ts";
import { EU_COUNTRIES, euOn, GUARANTEE, NO_WITHDRAWAL, ORDER_BUTTON } from "./texts.ts";

const formula = (table: string, column: string): Formula => TABLES.find((t) => t.ref === table)!.columns.find((c) => c.ref === column)!.rules!["formula"] as Formula;
const run = (table: string, column: string, row: Record<string, unknown>, scale = 2) => workOut(formula(table, column), row, scale);

describe("the locked words", () => {
  it("are in every language, and the button never carries an amount", () => {
    for (const lines of [ORDER_BUTTON, NO_WITHDRAWAL]) expect(Object.keys(lines).sort()).toEqual([...LOCALES].sort());
    expect(Object.keys(GUARANTEE).sort()).toEqual([...LOCALES].sort());
    for (const words of Object.values(ORDER_BUTTON)) expect(words).not.toMatch(/[\d$€£¥{}]/);
    expect(ORDER_BUTTON["de-DE"]).toBe("Zahlungspflichtig bestellen");
    expect(ORDER_BUTTON["en-US"]).toBe("Order and pay");
  });

  it("are legal-kit's lines, the same words 0.3.4 showed as its own copy", () => {
    for (const tag of LOCALES) {
      expect(ORDER_BUTTON[tag]).toBe(BUTTON_WORDS[tag].order);
      expect(NO_WITHDRAWAL[tag]).toBe(KIT_NO_WITHDRAWAL[tag].foodForSetTime);
      expect(GUARANTEE[tag]).toEqual(KIT_GUARANTEE[tag]);
    }
    // 0.3.4's own words, held literally: the move to the kit changed none.
    expect(NO_WITHDRAWAL["en-US"]).toBe("No right of withdrawal: food prepared for a set time");
    expect(NO_WITHDRAWAL["de-DE"]).toBe("Kein Widerrufsrecht: Speisen, die für einen festen Zeitpunkt zubereitet werden");
    expect(GUARANTEE["de-DE"].title).toBe("Gesetzliche Gewährleistung");
    // The country as 0.3.4 read it: trimmed and upper-cased (the kit compares the code as given).
    expect(euOn(null, " de ")).toBe(true);
    expect(euOn(null, "us")).toBe(false);
  });

  it("say there is no right of withdrawal, never that an order cannot be returned", () => {
    expect(NO_WITHDRAWAL["de-DE"]).toMatch(/^Kein Widerrufsrecht/);
    expect(NO_WITHDRAWAL["en-US"]).toMatch(/^No right of withdrawal/);
    for (const line of Object.values(NO_WITHDRAWAL)) expect(line).not.toMatch(/return|zurückgeb|rückgabe/i);
  });
});

describe("the EU switch", () => {
  const cases: [boolean | null, string | null, boolean][] = [
    [null, null, true],
    [null, "DE", true],
    [null, "US", false],
    [null, "GB", false],
    [false, "DE", false],
    [true, "US", true],
    [false, null, false],
  ];
  it.each(cases)("sells_eu %s, country %s: EU parts %s, in the browser's rule and the manifest's", (sells, country, on) => {
    expect(euOn(sells, country)).toBe(on);
    expect(run("settings", "eu_on", { sells_eu: sells, home_country: country }, 0)).toBe(on ? 1 : null);
  });

  it("knows every EU country, and keeps a country as an upper-case code", () => {
    for (const code of EU_COUNTRIES) expect(run("settings", "eu_on", { sells_eu: null, home_country: code }, 0)).toBe(1);
    const column = TABLES.find((t) => t.ref === "settings")!.columns.find((c) => c.ref === "home_country")!;
    expect(column.rules?.["normalize"]).toBe("code");
  });
});

describe("prices with VAT", () => {
  // The kitchen's answer, whether it was set up since 0.3.4, whether its EU parts show: whether its prices include VAT.
  const cases: [string | null, string | null, number | null, number][] = [
    ["included", null, null, 1],
    ["added", "2026-12-02T10:00:00Z", 1, 0],
    // A kitchen from before 0.3.4 keeps adding tax on top until it says otherwise.
    [null, null, 1, 0],
    // One set up since includes VAT while its EU parts show, and adds tax on top outside the EU.
    [null, "2026-12-02T10:00:00Z", 1, 1],
    [null, "2026-12-02T10:00:00Z", null, 0],
  ];
  it.each(cases)("tax_mode %s, set up %s, EU %s: prices include VAT %s", (mode, setUp, eu, vatIn) => {
    expect(run("settings", "vat_in_prices", { tax_mode: mode, set_up_at: setUp, eu_on: eu }, 0)).toBe(vatIn);
    // The demo's mirror of the rule agrees.
    const country = eu === 1 ? "DE" : "US";
    expect(lawFigures({ tax_mode: mode, set_up_at: setUp, sells_eu: null, home_country: country }).vat_in_prices).toBe(vatIn);
  });

  it("takes the VAT out of an order's total where its prices include it, and adds tax on top as before where they do not", () => {
    const order = (vat: number | null) => {
      const row: Record<string, unknown> = { status: "placed", subtotal: 21.5, discount: 5, tax_rate: 7, vat_in_prices: vat };
      row["net"] = run("orders", "net", row);
      row["tax"] = run("orders", "tax", row);
      row["total"] = run("orders", "total", row);
      row["net_subtotal"] = run("orders", "net_subtotal", row);
      row["vat_inside"] = run("orders", "vat_inside", row, 0);
      return row;
    };
    // 16.50 after the reduction: 7 % inside is 1.08, the total 16.50; on top, 1.16 and 17.66.
    expect(order(1)).toMatchObject({ net: 16.5, tax: 1.08, total: 16.5, net_subtotal: 20.42, vat_inside: 1 });
    expect(order(0)).toMatchObject({ net: 16.5, tax: 1.16, total: 17.66, net_subtotal: 21.5, vat_inside: null });
    // An order with no mark (from before 0.3.4) reads as tax on top.
    expect(order(null)).toMatchObject({ tax: 1.16, total: 17.66, vat_inside: null });
  });

  it("gives every order the settings' answer when it is made, and every order from before 0.3.4 a literal tax on top", () => {
    const column = TABLES.find((t) => t.ref === "orders")!.columns.find((c) => c.ref === "vat_in_prices")!;
    expect([column.default, column.rules?.["default"]]).toEqual([0, { from: { table: "settings", column: "vat_in_prices" } }]);
  });

  it("is nobody's to write on an order, whatever their role", () => {
    for (const role of ROLES) {
      const orders = (role.limits as unknown as Record<string, { writable?: string[]; creatable?: string[] } | undefined>)["orders"];
      expect([role.key, orders?.writable?.includes("vat_in_prices") ?? false, orders?.creatable?.includes("vat_in_prices") ?? false]).toEqual([role.key, false, false]);
    }
  });

  it("keeps every new column out of the personal ones, so the e-mails and the order page may read it (a `vat_…` name is guessed a VAT ID)", () => {
    const fresh: Record<string, string[]> = { settings: ["home_country", "sells_eu", "eu_on", "tax_mode", "set_up_at", "vat_convert", "vat_in_prices"], orders: ["vat_in_prices", "net_subtotal", "vat_inside"] };
    for (const [ref, columns] of Object.entries(fresh)) {
      const table = TABLES.find((t) => t.ref === ref)!;
      for (const column of columns) expect([ref, column, personalColumn(table as never, column)]).toEqual([ref, column, null]);
    }
  });

  it("prints a receipt whose amount before tax, tax and total add up", () => {
    const receipt = (MANIFEST as { documents: { mapping: Record<string, { column?: string }> }[] }).documents[0]!.mapping;
    expect([receipt["subtotal"]?.column, receipt["tax"]?.column, receipt["total"]?.column]).toEqual(["receipt_net", "charged_tax", "charged"]);
  });
});

describe("the order page", () => {
  it("reads the EU switch and the prices' answer, and each order's own", () => {
    expect(SETTINGS_SELECT).toEqual(expect.arrayContaining(["eu_on", "vat_in_prices"]));
    expect(ORDER_SELECT).toContain("vat_in_prices");
  });

  it("sends nothing an install still on 0.3.3 cannot take: what it writes is 0.3.3's, column for column, the legal version only where the install's config names it, \"don't ask me for a review\" only where its settings ask for reviews, and the points rate only where its points row has a place for it", () => {
    // (The doors of delivery came after 0.3.15, and are used only where the install's own config names them.)
    const later = (entry: (typeof PUBLIC_ACCESS)[number]) => entry.table === "customer_addresses" || (entry as { defaults?: Record<string, unknown> }).defaults?.["way"] === "delivery";
    const writes = PUBLIC_ACCESS.filter((entry) => "writable" in entry && !later(entry)).map((entry) => [entry.table, [...((entry as { writable: string[] }).writable ?? [])].sort()]);
    expect(writes).toEqual([
      ["customers", ["name"]],
      ["orders", ["cancel_code", "status"]],
      ["orders", ["client_key", "email", "language", "legal_version", "name", "no_review_request", "note", "opt_in", "phone", "pickup_at", "points_by", "points_each", "points_from", "texts_ok"]],
      ["enquiries", ["client_key", "email", "heads", "language", "name", "notes", "phone", "wanted_on"]],
      ["orders", ["cancel_code", "status"]],
      ["orders", ["client_key", "email", "language", "legal_version", "name", "no_review_request", "note", "opt_in", "phone", "pickup_at", "points_by", "points_each", "points_from", "texts_ok"]],
    ]);
  });
});

describe("the kitchen screen's asks", () => {
  it("asks nothing of an install not updated yet, nor of a kitchen that answered", () => {
    expect(lawAsks(null)).toEqual({ country: false, vat: null, resume: false });
    expect(lawAsks({ tax_rate: 7, home_country: null })).toEqual({ country: false, vat: null, resume: false });
    expect(lawAsks({ eu_on: 1, home_country: "DE", sells_eu: null, tax_mode: "included", set_up_at: null })).toEqual({ country: false, vat: null, resume: false });
    expect(lawAsks({ eu_on: null, home_country: "US", sells_eu: null, tax_mode: null, set_up_at: null })).toEqual({ country: false, vat: null, resume: false });
  });

  it("asks a kitchen with no country for it, and how its prices are typed: convert or already, or once since 0.3.4", () => {
    expect(lawAsks({ eu_on: 1, home_country: null, sells_eu: null, tax_mode: null, set_up_at: null })).toEqual({ country: true, vat: "old", resume: false });
    expect(lawAsks({ eu_on: 1, home_country: "DE", sells_eu: null, tax_mode: null, set_up_at: "2026-12-02T10:00:00Z" })).toEqual({ country: false, vat: "new", resume: false });
    // Set up since 0.3.4 outside the EU too: asked once, so a later change of country never turns its prices unseen.
    expect(lawAsks({ eu_on: null, home_country: "US", sells_eu: null, tax_mode: null, set_up_at: "2026-12-02T10:00:00Z" })).toEqual({ country: false, vat: "new", resume: false });
    expect(lawAsks({ eu_on: 1, home_country: "", sells_eu: true, tax_mode: "added", set_up_at: null })).toEqual({ country: false, vat: null, resume: false });
  });

  it("offers to finish a conversion stopped part way, and nothing else about prices meanwhile", () => {
    const plan = JSON.stringify({ v: 1, rate: "7.000", lines: [] });
    expect(lawAsks({ eu_on: 1, home_country: "DE", sells_eu: null, tax_mode: "included", set_up_at: null, vat_convert: plan })).toEqual({ country: false, vat: null, resume: true });
  });
});

describe("the confirmations", () => {
  type Block = { block: string; id: string; data: Record<string, unknown> };
  const templates = (MANIFEST as { emailTemplates: { key: string; locales: Record<string, { blocks: Block[] }> }[] }).emailTemplates;
  const CONFIRMS = ["ordering-order-confirmation", "ordering-order-confirmation-phone", "ordering-order-confirmation-prepaid", "ordering-order-confirmation-paid", "ordering-delivery-confirmation", "ordering-delivery-confirmation-phone"];

  it("carry, while the EU parts are on, the line that there is no right of withdrawal and the legal guarantee, in every language", () => {
    for (const key of CONFIRMS) {
      const template = templates.find((t) => t.key === key)!;
      for (const tag of LOCALES) {
        const blocks = template.locales[tag]!.blocks;
        const line = blocks.find((b) => b.id === "no-withdrawal")!;
        expect([key, tag, line.data["paras"], line.data["onlyWith"]]).toEqual([key, tag, [NO_WITHDRAWAL[tag]], "practice.eu_on"]);
        const title = blocks.find((b) => b.id === "guarantee-title")!;
        const text = blocks.find((b) => b.id === "guarantee")!;
        expect([title.data["onlyWith"], text.data["onlyWith"], text.data["paras"]]).toEqual(["practice.eu_on", "practice.eu_on", GUARANTEE[tag].paras]);
      }
    }
  });

  it("show the tax on top, or the VAT inside the total, by the order's own mark: one of the two, always", () => {
    for (const key of CONFIRMS) {
      const blocks = templates.find((t) => t.key === key)!.locales["en-US"]!.blocks;
      const onTop = blocks.find((b) => b.id === "totals")!;
      const inside = blocks.find((b) => b.id === "totals-vat")!;
      expect([onTop.data["onlyWithout"], inside.data["onlyWith"]]).toEqual(["order.vat_inside", "order.vat_inside"]);
      const labels = (inside.data["lines"] as { label: string }[]).map((l) => l.label);
      // …with what the way costs, on an order that is brought.
      expect(labels).toEqual(["Subtotal", ...(key.includes("delivery") ? ["Delivery fee"] : []), "Total", "Incl. VAT {{order.tax_rate.percent}}"]);
    }
  });

  it("are the only e-mails that carry them", () => {
    for (const template of templates.filter((t) => !CONFIRMS.includes(t.key))) {
      expect([template.key, template.locales["en-US"]!.blocks.filter((b) => ["no-withdrawal", "guarantee", "totals-vat"].includes(b.id)).length]).toEqual([template.key, 0]);
    }
  });
});
