/**
 * `manifest.json` is written from `src/manifest/` (`npm run manifest`), and
 * this is what keeps the two from drifting: an edit to a module that was not
 * written out, or a hand edit to the file, fails here with the fix named.
 *
 * It also holds the manifest's own promises that the product's validator
 * cannot see: the menu is Point of Sale's, column for column; a diner reads
 * nothing of anyone else's and nothing the kitchen keeps to itself; the
 * kitchen writes only what it needs; and the rules an order depends on are on
 * the tables they guard.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import POS_MENU from "./vendored/pos-menu-0.2.2.json" with { type: "json" };
import { ADDRESS, HEARD } from "./delivery.ts";
import { buildManifest, manifestText } from "./build.ts";
import { KITCHEN_CANCEL_CODES } from "./tables.ts";

const FILE = join(__dirname, "..", "..", "manifest.json");

type Json = Record<string, unknown>;
type Entry = Json & { table: string; methods: string[]; key?: string; select?: string[]; kind?: string };
const manifest = buildManifest() as Json & {
  requiredSchema: { tables: (Json & { ref: string; columns: (Json & { ref: string })[] })[] };
  publicAccess: Entry[];
  roles: (Json & { key: string; permissions: string[]; limits?: Record<string, Json> })[];
};
const table = (ref: string) => manifest.requiredSchema.tables.find((t) => t.ref === ref)!;
const column = (t: string, c: string) => table(t).columns.find((col) => col.ref === c)!;
const rules = (t: string, c: string) => (column(t, c)["rules"] ?? {}) as Json;
const role = (key: string) => manifest.roles.find((r) => r.key === key)!;
const states = () => table("orders")["states"] as Json & { moves: Record<string, (string | Json)[]> };

describe("manifest.json is what src/manifest/ writes", () => {
  it("is byte for byte the modules' output — run `npm run manifest` after changing them", () => {
    expect(readFileSync(FILE, "utf8") === manifestText()).toBe(true);
  });
});

describe("the menu is Point of Sale's menu@1, column for column", () => {
  const PRODUCT = process.env.ADMINIUM_REPO || fileURLToPath(new URL("../../../adminium", import.meta.url));
  const RELEASED = join(PRODUCT, "packages", "manifest", "test", "fixtures", "released", "point-of-sale-0.2.2.manifest.json");

  it.skipIf(!existsSync(RELEASED))("vendors the released tables unchanged", () => {
    const pos = JSON.parse(readFileSync(RELEASED, "utf8")) as { requiredSchema: { tables: Json[] } };
    const released = pos.requiredSchema.tables.filter((t) => (POS_MENU.tables as Json[]).some((v) => v["ref"] === t["ref"]));
    expect(POS_MENU.tables).toEqual(released);
  });

  it("keeps every menu@1 column, adding only columns that refuse nothing the till writes", () => {
    for (const vendored of POS_MENU.tables as (Json & { ref: string; columns: Json[] })[]) {
      const ours = table(vendored.ref);
      expect(ours["shape"]).toBe("menu@1");
      expect(ours.columns.slice(0, vendored.columns.length)).toEqual(vendored.columns);
      for (const extra of ours.columns.slice(vendored.columns.length)) {
        expect(extra["nullable"] === true || extra["default"] !== undefined, String(extra["ref"])).toBe(true);
      }
    }
    expect(column("menu_items", "online")).toMatchObject({ type: "bool", default: true });
    expect(column("menu_items", "online")["nullable"]).toBeUndefined();
  });
});

describe("a diner reads nothing of anyone else's, and nothing the kitchen keeps", () => {
  const NEVER = ["confirmed_by", "ready_by", "picked_up_by", "cancelled_by", "stock_today", "stock_on", "client_key", "link_token", "slot_capacity", "first_order_number", "staff_note", "customer_id", "number_seq"];

  it("never selects a stamp of who, the portions, a link code or a retry key", () => {
    const selects = (e: Entry): string[] => [
      ...(e.select ?? []),
      ...Object.values((e["children"] ?? {}) as Record<string, Json>).flatMap((child) => [
        ...((child["select"] as string[] | undefined) ?? []),
        ...Object.values((child["children"] ?? {}) as Record<string, Json>).flatMap((grand) => (grand["select"] as string[] | undefined) ?? []),
      ]),
    ];
    for (const entry of manifest.publicAccess) {
      for (const name of NEVER) expect(selects(entry), `${entry.table} ${entry.methods.join(",")}`).not.toContain(name);
    }
  });

  it("reads orders only through a signed-in diner, or one order by its own link", () => {
    for (const entry of manifest.publicAccess.filter((e) => e.table === "orders" && e.methods.includes("GET") && e.kind !== "availability")) {
      const claimed = entry["claimedBy"] !== undefined && entry["level"] === "verified";
      const own = entry.key === "link" && (entry["claim"] as Json | undefined)?.["own"] === true;
      expect(claimed || own).toBe(true);
    }
  });

  it("opens an order's own link only for 30 days after pickup, and emails it only to the order's address", () => {
    const link = manifest.publicAccess.find((e) => e.key === "link" && e.table === "orders")!;
    expect(link["claim"]).toEqual({ by: "token", column: "link_token", expires: "link_expires", stopped: "link_stopped", own: true, address: "email" });
    expect(rules("orders", "link_expires")["stamp"]).toMatchObject({ set: { moment: { column: "pickup_at", plus: { days: 30 } } } });
  });

  it("lists only dishes that are on and sold online, and options that are on", () => {
    const menu = manifest.publicAccess.find((e) => e.table === "menu_items" && e.kind === undefined)!;
    expect(menu["filters"]).toEqual([
      { column: "available", op: "eq", value: true },
      { column: "online", op: "eq", value: true },
    ]);
    expect(manifest.publicAccess.find((e) => e.table === "modifiers")!["filters"]).toEqual([{ column: "available", op: "eq", value: true }]);
  });

  it("says whether a slot is free and a dish has portions, and how many only below five", () => {
    const availability = manifest.publicAccess.filter((e) => e.kind === "availability");
    expect(availability).toEqual([
      { table: "orders", kind: "availability", methods: ["GET"] },
      { table: "order_items", kind: "availability", methods: ["GET"], showLeft: { below: 5 } },
      // Ingredients: Inventory's own words. How much is left is told as its owner set it, so no "below" here.
      { table: "menu_items", kind: "availability", methods: ["GET"], words: "inventory:stock" },
    ]);
  });

  it("shows the kitchen's own phone and address on its page: a business's, not a person's", () => {
    expect(rules("settings", "phone")["personal"]).toBe(false);
    expect(rules("settings", "address")["personal"]).toBe(false);
  });
});

describe("the diner's writes are the few the page needs", () => {
  const post = () => manifest.publicAccess.find((e) => e.table === "orders" && e.methods.includes("POST"))!;
  const posts = () => manifest.publicAccess.filter((e) => e.table === "orders" && e.methods.includes("POST"));

  it("places an order only while the kitchen takes online orders — the switch binds the diner, never the kitchen's phone orders", () => {
    // Placed to pay at pickup, or to pay now: the same switch on both. To be brought: that one, and delivery's own.
    expect(posts()).toHaveLength(4);
    const online = { table: "settings", column: "online_on" };
    expect(posts().map((entry) => entry["requireSetting"])).toEqual([[online], [online], [online, { table: "settings", column: "delivery_on" }], [online, { table: "settings", column: "delivery_on" }]]);
    const others = manifest.publicAccess.filter((e) => !posts().includes(e) && e["requireSetting"] !== undefined);
    expect(others).toEqual([]);
  });

  it("places an order to pay now as the same order, made waiting for its payment, with the link to pay it in the reply", () => {
    const [atPickup, now] = posts() as unknown as [Json, Json];
    const { defaults, pay, requirePayments, ...same } = now;
    // …open only while the kitchen takes payments online.
    expect([defaults, pay, requirePayments]).toEqual([{ status: "paying" }, true, "on"]);
    expect(same).toEqual(atPickup);
    // Each entry added later comes after every older one, so each older entry keeps its name.
    const at = (entry: unknown) => manifest.publicAccess.indexOf(entry as never);
    expect(manifest.publicAccess.slice(at(now) + 1).map((e) => e.table)).toEqual(["delivery_areas", "orders", "orders", "customer_addresses"]);
  });

  it("places an order to be brought as the same order, with where to, when, and a phone — never what the way costs", () => {
    const [atPickup, , later, now] = posts() as unknown as Json[];
    expect(later).toEqual({
      ...atPickup,
      defaults: { way: "delivery" },
      writable: [...(atPickup!["writable"] as string[]), "area_id", "deliver_at", ...ADDRESS],
      requires: ["name", "email", "phone", "area_id", "deliver_at", "address_line1"],
      requireSetting: [{ table: "settings", column: "online_on" }, { table: "settings", column: "delivery_on" }],
      anonymous: { ...(atPickup!["anonymous"] as Json), plainText: [...((atPickup!["anonymous"] as Json)["plainText"] as unknown[]), { column: "door_note", digits: 4, max: 140 }] },
    });
    expect(now).toEqual({ ...later, defaults: { way: "delivery", status: "paying" }, pay: true, requirePayments: "on" });
    // Not one of the order's figures, nor what its area said, is a diner's to send, or a person's in the kitchen.
    for (const figure of ["delivery_fee", "area_fee", "area_free_from", "area_least", "way_minutes", "area_on", "door_way", "fee_taxed"]) {
      expect([figure, (later!["writable"] as string[]).includes(figure)]).toEqual([figure, false]);
      for (const key of ["kitchen", "manager"]) {
        const limit = role(key).limits?.["orders"] as { writable?: string[]; creatable?: string[] } | undefined;
        expect([key, figure, limit?.writable?.includes(figure), limit?.creatable?.includes(figure)]).toEqual([key, figure, false, false]);
      }
    }
  });

  it("caps what nobody signed in for may send, and keeps what a stranger types plain text", () => {
    expect(post()["anonymous"]).toEqual({ perValue: { columns: ["email"], n: 10 }, perIpHour: 10, perKeyHour: 300, plainText: ["name", { column: "note", digits: 4, max: 140 }] });
    const enquiry = manifest.publicAccess.find((e) => e.table === "enquiries")!;
    expect((enquiry["anonymous"] as Json)["plainText"]).toEqual(["name", { column: "notes", digits: 4, max: 200 }]);
  });

  it("lets a diner cancel their own order while it is new, as theirs — or pay at pickup instead of online, while it waits for its payment", () => {
    const patches = manifest.publicAccess.filter((e) => e.table === "orders" && e.methods.includes("PATCH"));
    expect(patches).toHaveLength(2);
    for (const entry of patches) {
      expect(entry["writable"]).toEqual(["status", "cancel_code"]);
      expect(entry["writableValues"]).toEqual({ status: ["cancelled", "placed"], cancel_code: ["self"] });
      expect(entry["writableWhen"]).toEqual({ status: ["placed", "paying"] });
      expect(entry["defaults"]).toBeUndefined();
    }
    // The move to new from waiting for a payment never carries a cancel's reason; new → new is refused (strict).
    // …nor while a payment for it is on its way: that money would land on an order no longer waiting for it.
    expect(states().moves["paying"]).toContainEqual({ to: "placed", requires: { where: [{ column: "cancel_code", isNull: true }, { column: "may_cook", eq: 1 }], noPaymentInFlight: true } });
    expect(states()["strict"]).toBe(true);
  });
});

describe("the order's life is Adminium's", () => {
  it("moves one step at a time, refuses a second screen's repeat, and locks a finished order with its lines", () => {
    expect(states()["strict"]).toBe(true);
    expect(states()["lock"]).toEqual({ when: ["picked_up", "delivered", "cancelled", "not_collected"], except: ["link_stopped", ...ADDRESS, ...HEARD] });
    // A typed code is locked with the order; a gift card may pay until the hand-over, and never after.
    expect(states()["children"]).toEqual({
      order_items: { via: "order_id", lock: true },
      order_codes: { via: "order_id", lock: true },
      // …and a payment made online lands while the order waits for it.
      payments: { via: "order_id", createIn: ["paying", "placed", "confirmed", "preparing", "ready", "on_way"] },
    });
  });

  it("holds an order paid for online a few minutes, and cancels it unpaid — never while its payment lands", () => {
    expect(states()["starts"]).toEqual(["paying"]);
    expect(states()["initial"]).toBe("placed");
    expect(states()["timed"]).toContainEqual({
      from: "paying",
      to: "cancelled",
      at: { column: "placed_at", plus: { minutes: { table: "settings", column: "pay_hold_minutes" } } },
      set: { cancel_code: "unpaid" },
      waitsForPayment: true,
    });
  });

  it("cancels only with a reason, and holds no role on the cancel the diner makes too", () => {
    for (const [from, moves] of Object.entries(states().moves).filter(([from]) => from !== "picked_up" && from !== "delivered")) {
      const cancel = moves.find((m) => typeof m === "object" && m["to"] === "cancelled") as Json | undefined;
      expect(cancel, from).toBeDefined();
      expect(cancel!["requires"], from).toEqual({ where: [{ column: "cancel_code", isNull: false }] });
      expect(cancel!["roles"], from).toBeUndefined();
    }
  });

  it("hands over only with how it was paid, and lets only the clock or a manager mark it not collected", () => {
    const ready = states().moves["ready"]!;
    // …and how it was paid must agree with what a gift card already paid.
    const paid = [{ column: "paid_method", isNull: false }, { column: "method_ok", eq: 1 }];
    const [pickup, delivery] = ["pickup", "delivery"].map((eq) => ({ column: "way", eq }));
    expect(ready).toContainEqual({ to: "picked_up", requires: { where: [pickup, ...paid] } });
    expect(ready).toContainEqual({ to: "not_collected", roles: ["manager"], requires: { where: [pickup] } });
    // An order to be brought goes with the driver, and is delivered from the road or, where nobody said it set off, at once.
    expect(ready).toContainEqual({ to: "on_way", requires: { where: [delivery] } });
    expect(ready).toContainEqual({ to: "delivered", requires: { where: [delivery, ...paid] } });
    expect(states().moves["on_way"]).toContainEqual({ to: "delivered", requires: { where: paid } });
    expect(states().moves["on_way"]).toContainEqual({ to: "not_collected", roles: ["kitchen", "manager"] });
    expect(states()["timed"]).toContainEqual(expect.objectContaining({ from: "ready", to: "not_collected" }));
  });

  it("takes a step back only as an Undo: by the screen that saw it, within a minute, emptying the step's stamps", () => {
    const back = (from: string, to: string) => states().moves[from]!.find((m) => typeof m === "object" && m["to"] === to) as Json;
    for (const [from, to, stamp] of [["confirmed", "placed", "confirmed_at"], ["preparing", "confirmed", "preparing_at"], ["ready", "preparing", "ready_at"], ["on_way", "ready", "on_way_at"]] as const) {
      expect(back(from, to), `${from} → ${to}`).toEqual({ to, roles: ["kitchen", "manager"], undo: true, requires: { time: { before: { column: stamp, plus: { minutes: 1 } } } } });
    }
    // A hand-over taken back: a manager's, at any time, and unpaid again (how the rest was paid with it).
    expect(back("picked_up", "ready")).toEqual({ to: "ready", roles: ["manager"], undo: true, clears: ["paid_method", "rest_paid_by"], requires: { where: [{ column: "back_ok", eq: 1 }] } });
    expect(back("delivered", "on_way")).toEqual({ ...back("picked_up", "ready"), to: "on_way" });
    // Nothing else of a finished order opens but its address, and what Deliveries still says of it: how it was paid only by that move.
    expect(states().lock).toEqual({ when: ["picked_up", "delivered", "cancelled", "not_collected"], except: ["link_stopped", ...ADDRESS, ...HEARD] });
    for (const column of ["confirmed_at", "confirmed_by", "preparing_at", "ready_at", "ready_by", "on_way_at", "picked_up_at", "picked_up_by"]) {
      expect((rules("orders", column)["stamp"] as Json)["clearOnBack"], column).toBe(true);
    }
    for (const column of ["placed_at", "cancelled_at", "cancelled_by", "not_collected_at"]) {
      expect((rules("orders", column)["stamp"] as Json)["clearOnBack"], column).toBeUndefined();
    }
  });

  it("cancels what was never finished half an hour after closing, saying why", () => {
    for (const from of ["placed", "confirmed", "preparing"]) {
      expect(states()["timed"]).toContainEqual({
        from,
        to: "cancelled",
        at: { column: "pickup_at", time: { hours: { table: "hours", weekday: "weekday", open: "open", closes: "closes" }, edge: "closes" }, plus: { minutes: 30 } },
        set: { cancel_code: "closed" },
      });
    }
  });

  it("works out every price, number and total on the server", () => {
    expect(rules("orders", "number_seq")["sequence"]).toEqual({ gapless: true, startSetting: { table: "settings", column: "first_order_number" } });
    expect(rules("order_items", "unit_price")["copy"]).toEqual({ via: "menu_item_id", from: "price", mode: "always" });
    expect(rules("order_item_modifiers", "price_delta")["copy"]).toEqual({ via: "modifier_id", from: "price_delta", mode: "always" });
    for (const [t, c] of [["orders", "subtotal"], ["orders", "item_count"], ["order_items", "options_total"]] as const) expect(rules(t, c)["rollup"], c).toBeDefined();
    for (const [t, c] of [["orders", "tax"], ["orders", "total"], ["order_items", "unit_total"], ["order_items", "line_total"]] as const) expect(rules(t, c)["formula"], c).toBeDefined();
  });
});

describe("the emails say what stood, in the diner's language", () => {
  const outbox = () => (manifest as Json)["outbox"] as Json & { producers: Json[]; recipient: Json };
  const producer = (kind: string) => outbox().producers.find((p) => p["kind"] === kind)!;

  it("waits twenty seconds with the ready and receipt emails, so an Undo takes them back first", () => {
    expect(producer("order-ready")).toMatchObject({
      holdSeconds: 20,
      dropWhen: [{ column: "status", in: ["placed", "confirmed", "preparing", "picked_up", "cancelled", "not_collected"], reason: "no-longer-needed" }],
    });
    expect(producer("order-receipt")).toMatchObject({ holdSeconds: 20, dropWhen: [{ column: "status", in: ["ready"], reason: "no-longer-needed" }] });
  });

  it("queues a receipt only while Invoices & Receipts draws one and its switch is on — once per hand-over", () => {
    expect(producer("order-receipt")["gate"]).toEqual({ feature: "receipts", setting: { table: "settings", column: "receipt_email_on" } });
    expect(producer("order-receipt")["repeatBy"]).toBe("picked_up_at");
    expect((outbox()["columns"] as Json)["repeatKey"]).toBe("repeat_key");
  });

  it("writes in the language the order was placed in, whoever is signed in", () => {
    expect(outbox().recipient["language"]).toEqual({ column: "language" });
  });
});

describe("the kitchen writes only what running the day needs", () => {
  it("reads the diner's phone and email, to call them", () => {
    expect(role("kitchen").permissions).toContain("table:@orders:read_pii");
    expect(role("kitchen")["screensOnly"]).toBe(true);
  });

  it("moves, cancels with its own reasons, and records how an order was paid — nothing else of an order", () => {
    expect(role("kitchen").limits!["orders"]).toEqual({
      // …and, with a gift card paying part, how the rest was paid.
      // …and the address of an order still to be brought, put right (`address_open`).
      writable: ["status", "cancel_code", "cancel_dish", "cancel_note", "paid_method", "rest_paid_by", "next_round", "door_asked", ...ADDRESS],
      writableValues: { status: ["placed", "confirmed", "preparing", "ready", "on_way", "picked_up", "delivered", "cancelled", "not_collected"], cancel_code: KITCHEN_CANCEL_CODES },
      // A phone order, and only one: never a customer, a link's code or how it was paid.
      creatable: ["name", "phone", "email", "note", "pickup_at", "way", "area_id", "deliver_at", ...ADDRESS],
    });
    // That it is a phone order is Adminium's: a staff create is stamped one, and no writer says otherwise.
    expect(rules("orders", "channel")["stamp"]).toEqual({ set: { byOrigin: { public: "online", staff: "phone" } }, on: "create", strict: true });
    // The key to a diner's own order page is nobody's at the kitchen to read or copy.
    expect((rules("orders", "link_token")["code"] as Json)["hiddenFromStaff"]).toBe(true);
    expect(KITCHEN_CANCEL_CODES).not.toContain("self");
    expect(KITCHEN_CANCEL_CODES).not.toContain("closed");
    // Another gift card at the counter: the card's code and the order, never what it pays. Giving money back is a manager's.
    // …and nobody reads a gift card's whole code back: not the kitchen, not a manager.
    for (const key of ["kitchen", "manager"]) {
      const reads = (role(key).limits!["payments"] as { readable: string[] }).readable;
      expect([key, reads.includes("card_code"), reads.includes("card_last4"), reads.includes("amount")]).toEqual([key, false, true, true]);
    }
    expect((role("kitchen").limits!["payments"] as { creatable: string[] }).creatable).toEqual(["order_id", "card_code", "client_key", "paid_at"]);
    // The kitchen sees what went back of an order, and gives nothing back itself.
    expect(role("kitchen").permissions.filter((p) => p.includes("@payment_refunds:"))).toEqual(["table:@payment_refunds:read"]);
    expect(role("kitchen").permissions).not.toContain("payments:@:refund");
    expect(role("manager").permissions).toContain("payments:@:refund");
  });

  it("switches dishes and options and sets portions, and never touches the settings, hours, closures or customers", () => {
    expect(role("kitchen").limits!["menu_items"]).toEqual({ writable: ["available", "stock_today", "stock_on"] });
    expect(role("kitchen").limits!["modifiers"]).toEqual({ writable: ["available"] });
    for (const t of ["settings", "hours", "closures", "customers"]) {
      for (const action of ["create", "update", "delete"]) expect(role("kitchen").permissions).not.toContain(`table:@${t}:${action}`);
    }
    expect(role("kitchen").permissions.some((p) => p.startsWith("table:@customers:"))).toBe(false);
  });
});

describe("every word the manifest shows", () => {
  it("is in the eight languages", async () => {
    const { untranslated } = await import("./labels.ts");
    buildManifest();
    expect(untranslated()).toEqual([]);
  });
});

describe("the Overview's links", () => {
  it("open pages the app declares", () => {
    const manifest = buildManifest() as { pages: { ref: string; config?: { layout?: { items: { config: Record<string, unknown> }[] } } }[] };
    const refs = new Set(manifest.pages.map((p) => p.ref));
    const overview = manifest.pages.find((p) => p.ref === "ordering-overview")!;
    const hrefs = overview.config!.layout!.items.flatMap((item) => [item.config["href"], item.config["viewAllHref"]]).filter((h): h is string => typeof h === "string");
    expect(hrefs.length).toBeGreaterThan(10);
    expect(hrefs.map((h) => /^\/p\/([^?]+)/.exec(h)?.[1]).filter((ref) => ref === undefined || !refs.has(ref))).toEqual([]);
  });
});

describe("paying online, as the manifest asks Adminium", () => {
  type Payable = Record<string, unknown> & { payments: Record<string, unknown>; refunds: Record<string, unknown>; refundOn: Record<string, unknown> };
  const payable = () => ((manifest as Json)["payments"] as { payables: Payable[] }).payables;

  it("makes an order payable only while it waits for its payment, by ways that settle at once, and the payment makes it new", () => {
    expect(payable().map((p) => p["table"])).toEqual(["orders"]);
    const p = payable()[0]!;
    expect([p["payableWhen"], p["status"], p["instantOnly"], p["receipt"], p["returnTo"]]).toEqual([
      [{ column: "status", eq: "paying" }],
      { column: "status", paid: "placed", from: ["paying"] },
      true,
      "app",
      "/o",
    ]);
    // Gift cards and online payments in one table, so "paid" stays one figure with one cap.
    expect([p.payments["table"], p.payments["link"], p.payments["method"], p.payments["reference"]]).toEqual(["payments", "order_id", { column: "method", values: { "*": "online" } }, "payment_ref"]);
    expect(rules("orders", "paid")["rollup"]).toMatchObject({ from: "payments", sum: "kept", balance: { column: "due", of: "total" }, cap: true });
  });

  it("keeps refunds as rows of its own, sends back only the online ones, and posts to a gift card only a gift card's", () => {
    const p = payable()[0]!;
    expect(p.refunds).toMatchObject({ model: "rows", table: "payment_refunds", payment: "payment_id", when: [{ column: "method", eq: "online" }], auto: { values: { method: "online", automatic: true } } });
    const postings = (ref: string) => (manifest.requiredSchema.tables.find((t) => t.ref === ref) as unknown as { postings: Json[] }).postings;
    // Judged on what the writer sends (a column's default is not there yet): a card's code, and a refund that says online.
    expect(postings("payments").map((x) => x["only"])).toEqual([{ column: "card_code", set: true }]);
    expect(postings("payment_refunds").map((x) => [x["id"], x["unlessSet"]])).toEqual([["card-refund", "method"], ["points-back", undefined]]);
    // A payment before online payments was a gift card's; a refund that names no way went back to a card, as every one did.
    expect(column("payments", "method")["default"]).toBe("gift_card");
    expect([column("payment_refunds", "method")["default"], column("payment_refunds", "method")["nullable"]]).toEqual([undefined, true]);
  });

  it("refunds a free cancel by itself only for the diner, the clock or someone who may refund, behind the kitchen's switch; never 'not collected'", () => {
    const p = payable()[0]!;
    expect(p.refundOn).toEqual({
      moves: [{ from: ["placed", "confirmed", "preparing", "ready"], to: "cancelled", by: ["customer", "system", "refund-right"] }],
      switch: { table: "settings", column: "auto_refund" },
    });
    expect(role("manager").permissions).toContain("payments:@:refund");
  });

  it("holds an order waiting for its payment against its slot and its portions, as any order still wanted", () => {
    const tables = manifest.requiredSchema.tables as unknown as { ref: string; capacity?: { countWhere: { values: string[] } } }[];
    for (const ref of ["orders", "order_items"]) expect(tables.find((t) => t.ref === ref)!.capacity!.countWhere.values).toContain("paying");
  });
});
