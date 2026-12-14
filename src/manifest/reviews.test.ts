/**
 * The review e-mails and who may touch a review, as the manifest says them: the request the morning after a pickup and
 * one reminder four days on, both behind the kitchen's switch and the Reviews feature, dropped when the order is no
 * longer to be asked or is reviewed; in every language the stars as links, the write button, the stop link with words
 * for a mail that has none, the "alike" line only while the order page shows reviews, the postal address in the
 * footer; no template asks for the two links the engine fills. And the columns: decided by the server, said at the
 * sale, the diner's own no.
 */
import { describe, expect, it } from "vitest";

import { buildManifest } from "./build.ts";
import { LOCALES } from "./labels.ts";
import { REVIEW_KINDS, REVIEW_REMINDER_DAYS } from "./outbox.ts";
import { DINERS_OWN, SAID_AT_SALE } from "./roles.ts";

const manifest = buildManifest() as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const template = (kind: string) => manifest.emailTemplates.find((t: { key: string }) => t.key === `ordering-${kind}`);
const producer = (kind: string) => manifest.outbox.producers.find((p: { kind: string }) => p.kind === kind);
const ordersOf = (role: string) => manifest.roles.find((r: { key: string }) => r.key === role).limits.orders;
const column = (table: string, ref: string) => manifest.requiredSchema.tables.find((t: { ref: string }) => t.ref === table).columns.find((c: { ref: string }) => c.ref === ref);

describe("the review e-mails' producers", () => {
  it.each([
    ["review-request", 1],
    ["review-reminder", 1 + REVIEW_REMINDER_DAYS],
  ])("%s goes at 10:00 on day %i after the pickup, behind the switch and the feature, once a pickup", (kind, days) => {
    const p = producer(kind);
    expect(p.gate).toEqual({ feature: "reviews", setting: { table: "settings", column: "reviews_on" } });
    expect(p.onChange).toEqual({ table: "orders", column: "status", to: "picked_up", where: { column: "review_ask", eq: 1 } });
    expect(p.due).toEqual({ date: "picked_up_at", days, at: "10:00" });
    expect([p.repeatBy, p.supersede, p.link]).toEqual(["picked_up_at", "review", "order_id"]);
    // An undone pickup, a diner's no or a review taken: nothing more goes.
    expect(p.dropWhen).toEqual([
      { column: "review_ask", eq: 0, reason: "no-longer-needed" },
      { column: "reviewed_at", isNull: false, reason: "no-longer-needed" },
    ]);
  });

  it("names the review links' kinds, the page they open and the purpose a stop link stops", () => {
    expect(manifest.outbox.reviewLinks).toEqual({ kinds: [...REVIEW_KINDS], link: "order", page: "/review" });
    for (const kind of REVIEW_KINDS) expect(manifest.outbox.purposes[kind]).toBe("surveys");
  });

  it("reviews the kitchen, from an order that may be asked, as the person who ordered", () => {
    const review = manifest.requiredSchema.tables.find((t: { ref: string }) => t.ref === "orders").review;
    expect(review).toMatchObject({ by: { addOn: "forms" }, needs: "reviews", about: { link: "venue_id" }, when: { path: ["review_ask"], in: [1] }, person: ["customer_id"], stamp: "reviewed_at" });
    // How it goes out: the kitchen's mode and its "show reviews on the order page" switch. No patient's tick here.
    expect(review.publish).toEqual({ mode: { table: "settings", column: "reviews_publish" }, site: { table: "settings", column: "reviews_public" } });
    expect(manifest.addOns.suggests.find((s: { key: string }) => s.key === "forms")).toMatchObject({ range: "^1.0.34", checked: true });
  });
});

describe.each(LOCALES)("the review e-mails in %s", (tag) => {
  it.each(REVIEW_KINDS)("%s: stars that open the page with that star, the button, the stop link or words to write, the address", (kind) => {
    const t = template(kind);
    expect(t).toBeDefined();
    const mail = t.locales[tag];
    const block = (id: string) => mail.blocks.find((b: { id: string }) => b.id === id);
    expect(block("stars").data.links.map((l: { url: string }) => l.url)).toEqual([1, 2, 3, 4, 5].map((n) => `{{reviewLink}}&star=${String(n)}`));
    expect(block("stars").data.links.map((l: { label: string }) => (l.label.match(/★/g) ?? []).length)).toEqual([1, 2, 3, 4, 5]);
    // "★★ 2/5" in the reader's digits: ٢/٥ in Arabic.
    const digit = (n: number) => new Intl.NumberFormat(tag).format(n);
    expect(block("stars").data.links.map((l: { label: string }) => l.label.replace(/^★+ /, ""))).toEqual([1, 2, 3, 4, 5].map((n) => `${digit(n)}/${digit(5)}`));
    if (tag === "ar-EG") expect(block("stars").data.links[1].label).toBe("★★ ٢/٥");
    expect(block("write")).toMatchObject({ block: "email.button", data: { url: "{{reviewLink}}" } });
    expect(block("stop")).toMatchObject({ block: "email.social", showWhen: { var: "stopLink" }, data: { links: [{ url: "{{stopLink}}" }] } });
    const note = block("stop-note");
    expect(note).toMatchObject({ block: "email.text", showWhen: { var: "stopLink" } });
    expect(note.otherwise).toContain("{{legal.business.email}}");
    expect(block("alike").data.onlyWith).toBe("practice.reviews_shown");
    expect(mail.footer).toContain("{{legal.business.address|}}");
    // The engine fills these two: a template that asked for them would be refused.
    expect(t.vars).not.toContain("reviewLink");
    expect(t.vars).not.toContain("stopLink");
    expect(JSON.stringify(mail)).not.toMatch(/\{\{(?!reviewLink|stopLink|appName|legal\.|order\.|recipient\.|practice\.)/);
  });

  it("asks once and reminds once, in other words", () => {
    expect(template("review-request").locales[tag].subject).not.toBe(template("review-reminder").locales[tag].subject);
  });
});

describe("the review columns", () => {
  it("are the server's to decide, but for the tick a manager sets at the sale and the diner's own no", () => {
    for (const ref of ["channel", "review_ask_from", "venue_id", "reviewed_at", "review_ask"]) {
      for (const role of ["kitchen", "manager"]) {
        expect(ordersOf(role).writable ?? [], `${role} ${ref}`).not.toContain(ref);
        expect(ordersOf(role).creatable ?? [], `${role} ${ref}`).not.toContain(ref);
      }
    }
    expect(SAID_AT_SALE).toEqual(["told_reviews"]);
    expect(ordersOf("manager").creatable).toContain("told_reviews");
    expect(ordersOf("manager").writable).not.toContain("told_reviews");
    expect(ordersOf("kitchen").creatable).not.toContain("told_reviews");
    expect(DINERS_OWN["orders"]).toContain("no_review_request");
    for (const role of ["kitchen", "manager"]) expect(ordersOf(role).writable ?? []).not.toContain("no_review_request");
  });

  it("stamp the channel by who made the order, the asking's start at the create, and the kitchen's link from its settings", () => {
    expect(column("orders", "channel").rules.stamp).toMatchObject({ set: { byOrigin: { public: "online", staff: "phone" } }, strict: true });
    expect(column("orders", "review_ask_from").rules.stamp).toMatchObject({ strict: true });
    expect(column("orders", "venue_id").rules.default).toEqual({ from: { table: "settings", column: "id" } });
    // Asking starts off on every install: the owner turns it on.
    expect(column("settings", "reviews_on").default).toBe(false);
    expect(column("settings", "reviews_public").default).toBe(true);
    expect(column("settings", "reviews_public_since").rules.stamp).toMatchObject({ on: { column: "reviews_public", values: [true] } });
    // Every review checked first on every install, new and updated (no starting row may choose for the owner); the
    // Reviews tab's note offers the faster mode once, and keeps when it was answered.
    expect([column("settings", "reviews_publish").enum, column("settings", "reviews_publish").default]).toEqual([["check", "hold", "open"], "check"]);
    expect(column("settings", "reviews_publish_asked")).toMatchObject({ type: "timestamptz", nullable: true });
    expect(manifest.seeds ?? []).toEqual([]);
  });

  it("let the order page read how a new review goes out, for what its review page promises", () => {
    const settings = manifest.publicAccess.find((e: { table: string; select?: string[] }) => e.table === "settings" && e.select?.includes("reviews_on"));
    expect(settings.select).toEqual(expect.arrayContaining(["reviews_on", "reviews_public", "reviews_publish", "email", "review_link"]));
    expect(settings.select).not.toContain("reviews_publish_asked");
  });

  it("let only a manager read and move reviews: state, the reason and the reply", () => {
    const grants = (role: string) => manifest.roles.find((r: { key: string }) => r.key === role).tables.filter((t: { addOn?: string }) => t.addOn === "forms");
    expect(grants("kitchen")).toEqual([]);
    expect(grants("manager")).toEqual([
      { addOn: "forms", table: "reviews", actions: ["read", "update"], limit: { writable: ["state", "hide_reason", "reply"] } },
      { addOn: "forms", table: "review_totals", actions: ["read"] },
    ]);
  });
});
