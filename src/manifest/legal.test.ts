/**
 * The legal texts in the manifest: the kinds the order page shows (food prepared for a set time carries no right of
 * withdrawal, so no withdrawal information), the terms needed only while the EU parts show, the business read from
 * the kitchen's own settings while Studio names none, nothing to import (0.3.4 kept no legal text), the version an
 * order was placed under kept by Adminium on both doors a diner orders through and on no door that changes an order,
 * and the kitchen's own texts written by its manager alone.
 */
import { describe, expect, it } from "vitest";

import { NO_WITHDRAWAL } from "../legal/texts.ts";
import { buildManifest, LEGAL } from "./build.ts";
import { MUST_CARRY } from "./emails.ts";
import { ROLES } from "./roles.ts";
import { TABLES } from "./tables.ts";

const manifest = buildManifest() as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const orders = TABLES.find((t) => t.ref === "orders")!;
const settings = TABLES.find((t) => t.ref === "settings")!;
const column = (ref: string) => orders.columns.find((c) => c.ref === ref) as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
const doors = (method: string) => (manifest["publicAccess"] as Record<string, any>[]).filter((e) => e["table"] === "orders" && ((e["methods"] ?? []) as string[]).includes(method)); // eslint-disable-line @typescript-eslint/no-explicit-any
const THREE = ["legal_version", "terms_accepted_at", "legal_assumed"];

describe("the legal texts in the manifest", () => {
  it("shows a legal notice and a privacy notice needed wherever the kitchen is, the terms only in the EU, and never a withdrawal text", () => {
    expect(manifest["legal"]).toEqual(LEGAL);
    expect(LEGAL.kinds).toEqual(["legal_notice", "privacy", "terms"]);
    // Owner 2026-12-04: the terms are needed while the order page shows the EU's consumer parts, as Print Shop's and Hotel's.
    expect(manifest["legal"]["whenEu"]).toEqual(["terms"]);
    // The kitchen's own switch: the legal kit's worked-out `eu_on`, so a kitchen outside the EU is not told it lacks terms.
    expect(manifest["legal"]["eu"]).toEqual({ table: "settings", column: "eu_on" });
    expect(settings.columns.find((c) => c.ref === "eu_on")?.rules?.["formula"]).toBeDefined();
  });

  it("names the business from the kitchen's own settings, every column one the settings have", () => {
    const refs = settings.columns.map((c) => c.ref);
    const { table, name, address, phone, email } = LEGAL.identity;
    expect(table).toBe("settings");
    // …its e-mail too, since where a diner says no to review e-mails.
    for (const ref of [name, ...address, phone, email]) expect(refs).toContain(ref);
  });

  it("imports nothing: 0.3.4 kept no legal text in its settings", () => {
    expect(manifest["legal"]).not.toHaveProperty("import");
    const texts = settings.columns.map((c) => c.ref).filter((ref) => /terms|privacy|legal|imprint|withdraw/.test(ref));
    expect(texts).toEqual([]);
  });

  it("keeps the version an order was placed under, with when it was accepted and whether it was assumed", () => {
    expect(column("legal_version")).toMatchObject({ type: "text", nullable: true, maxLength: 30, rules: { personal: false, legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } });
    expect(column("terms_accepted_at")).toMatchObject({ type: "timestamptz", nullable: true });
    expect(column("legal_assumed")).toMatchObject({ type: "bool", nullable: true });
  });

  it("lets every door a diner orders through send the version, and no door that changes an order", () => {
    const places = doors("POST");
    // Placing to pay at pickup, and placing to pay now; the same two for an order to be brought.
    expect(places).toHaveLength(4);
    for (const door of places) {
      expect(door["writable"]).toContain("legal_version");
      for (const ref of THREE.slice(1)) expect(door["writable"]).not.toContain(ref);
    }
    // A diner's own change of an order (cancel, or "pay at pickup instead" on one waiting for its payment) makes no new
    // duty to pay: the same order at the same total. So no change door names the version (Adminium 0.3.89 would take a
    // newer one there), and the order keeps the one it was placed under.
    const changes = doors("PATCH");
    expect(changes.length).toBeGreaterThan(0);
    for (const door of changes) {
      expect(door["writable"]).toEqual(["status", "cancel_code"]);
      expect(door["writableValues"]["status"]).toEqual(["cancelled", "placed"]);
    }
  });

  it("lets no role type the three, and gives the kitchen's own texts to its manager alone", () => {
    for (const role of ROLES) {
      const limits = (role as unknown as { limits?: Record<string, { writable?: string[]; creatable?: string[] }> }).limits?.["orders"];
      for (const ref of THREE) {
        expect(limits?.writable ?? [], `${role.key} ${ref}`).not.toContain(ref);
        expect(limits?.creatable ?? [], `${role.key} ${ref}`).not.toContain(ref);
      }
      expect([role.key, role.permissions.includes("legal:@:edit")]).toEqual([role.key, role.key === "manager"]);
    }
  });

  it("prints in each confirmation the terms its order was placed under, the no-withdrawal line, the guarantee, the version and its acceptance, kept in an edited copy", () => {
    type Tpl = { key: string; mustCarry?: string[]; locales: Record<string, { blocks: { id: string; data: Record<string, unknown> }[]; footer: string }> };
    const templates = manifest["emailTemplates"] as Tpl[];
    const confirmations = templates.filter((t) => t.mustCarry !== undefined).map((t) => t.key);
    expect(confirmations).toEqual(["ordering-order-confirmation", "ordering-order-confirmation-phone", "ordering-order-confirmation-prepaid", "ordering-order-confirmation-paid", "ordering-delivery-confirmation", "ordering-delivery-confirmation-phone"]);
    for (const t of templates) {
      for (const [tag, locale] of Object.entries(t.locales)) {
        // Every e-mail names the kitchen as Adminium keeps it for this install, never another's.
        expect(locale.footer, `${t.key} ${tag}`).toContain("{{appName}} · {{legal.business.address|}} · {{legal.business.phone|}}");
        expect(locale.footer, `${t.key} ${tag}`).not.toContain("practice.address");
        const ids = locale.blocks.map((b) => b.id);
        if (!confirmations.includes(t.key)) {
          for (const id of MUST_CARRY) expect(ids, `${t.key} ${tag}`).not.toContain(id);
          continue;
        }
        for (const id of MUST_CARRY) expect(ids, `${t.key} ${tag}`).toContain(id);
        expect(t.mustCarry).toEqual([...MUST_CARRY]);
        const block = (id: string) => locale.blocks.find((b) => b.id === id)!;
        expect(block("keep-it").data["onlyWith"]).toBe("practice.eu_on");
        expect(block("terms").data).toEqual({ paras: ["{{order.legal.terms}}"], onlyWith: "order.legal.terms" });
        expect(block("no-withdrawal").data).toEqual({ paras: [NO_WITHDRAWAL[tag as keyof typeof NO_WITHDRAWAL]], onlyWith: "practice.eu_on" });
        expect(block("guarantee").data["onlyWith"]).toBe("practice.eu_on");
        expect(block("legal-version").data["onlyWith"]).toBe("order.legal.version");
        expect(JSON.stringify(block("legal-version").data)).toContain("{{order.legal.version}}");
        expect(block("legal-accepted").data["onlyWith"]).toBe("order.legal.accepted_at");
        // "Keep this e-mail" right under the heading; the legal parts after the order's figures and where to pick it up.
        expect(ids.indexOf("keep-it")).toBeLessThan(ids.indexOf("body"));
        expect(ids.indexOf("terms")).toBeGreaterThan(ids.indexOf("directions"));
        // No withdrawal information, model form or "Cancel a contract": food prepared for a set time carries no right of withdrawal.
        for (const id of ["withdraw", "withdraw-title", "form"]) expect(ids).not.toContain(id);
      }
    }
  });
});
