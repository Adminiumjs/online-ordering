/**
 * THE ORDER PAGE'S SKIN CONTRACT, HELD.
 *
 *  - `public/skin-contract.json` is a contract the kit reads, and it says what
 *    the page's own code does: the same slots, hosts, required hosts, routes,
 *    rules slots, words and icons as `props.ts`, `hosts.tsx`, `slot.tsx`,
 *    `routes.ts` and `../../components/Icon.tsx` (the kit's conformance check).
 *  - Its screens are the order page's router's (`DINER_VIEWS`, from
 *    `surface-nav.ts`), never the manifest's routes: each is a rules screen or
 *    free on purpose, and a screen nobody names is a rules screen.
 *  - Each slot's props are the ones the page gives, and a dish's card and a
 *    menu section are built with exactly the contract's fields (each one's hue
 *    is the kitchen's own).
 *  - A minor only adds: every released contract in `skin-contracts/` stays
 *    additive to the current one (the kit's `assertAdditive`), and the
 *    current one is released as it is.
 *  - The manifest says the contract the order page speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, PAGE_ADDRESS_RE, parseContract, screenKindOf, type PropSpec, type SkinContract } from "@adminiumjs/skin-kit";
import { assertAdditive, checkSkin, contractConformance, diffContracts } from "@adminiumjs/skin-kit/testing";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";

import { ICON_NAMES } from "../../components/Icon.tsx";
import { setSources } from "../../data/sources.ts";
import { DemoAdminium } from "../../demo/adminium.ts";
import { I18nProvider, setHostLocale, useI18n } from "../../i18n/index.tsx";
import { buildManifest, CUSTOMER_ROUTES, SKIN_CONTRACT } from "../../manifest/build.ts";
import { loadDiner, useDiner } from "../../state/diner.ts";
import { DINER_VIEWS, PAGE_ADDRESS, PAGES_PREFIX, SURFACE_NAV } from "../../surface-nav.ts";
import { FREE_VIEWS } from "../Shell.tsx";
import { useDishItem } from "./build.ts";
import { HOST_DRAWERS } from "./hosts.tsx";
import { pathOfRoute } from "./kit.tsx";
import { FREE_DINER_VIEWS, HOSTS, KITCHEN_ONLY, OFF_HOSTS, REQUIRED_HOSTS, REUSABLE, RULES_SLOTS, screenName, SLOT_HOSTS, SLOT_PROPS, type SlotId } from "./props.ts";
import { ROUTES, routeOf } from "./routes.ts";
import { WORDS } from "./slot.tsx";

const root = join(__dirname, "..", "..", "..");
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), "utf8"));
const contract = read("public/skin-contract.json") as SkinContract;
const SLOT_IDS = Object.keys(SLOT_PROPS) as SlotId[];
const FREE = FREE_DINER_VIEWS.map(screenName);

/** The field names of an object prop, sorted. */
const fieldsOf = (spec: PropSpec | undefined): string[] => Object.keys(spec?.props ?? {}).sort();
/** What only the kitchen's drawing is given below a path (`dish.card.item.` → `hue`). */
const kitchenOnly = (path: string) => KITCHEN_ONLY.filter((p) => p.startsWith(path)).map((p) => p.slice(path.length));

beforeEach(async () => {
  setHostLocale("en-US");
  const demo = new DemoAdminium();
  setSources({ diner: demo.diner, kitchen: demo.kitchen, clock: { now: () => demo.now, subscribe: () => () => undefined }, zone: "America/Los_Angeles", currency: "USD" });
  await loadDiner();
  Object.assign(useDiner.getInitialState(), useDiner.getState());
});

describe("the order page's skin contract", () => {
  it("is a contract the kit reads", () => {
    expect(contractProblems(contract)).toEqual([]);
    const parsed = parseContract(contract);
    expect([parsed.app, parsed.contract, parsed.kit, parsed.container]).toEqual(["ordering", "1.6", "1.3", "kitchen"]);
  });

  it("names what the page's own code draws (the kit's conformance check)", () => {
    expect(
      contractConformance(contract, {
        slots: SLOT_IDS,
        hosts: HOSTS,
        slotHosts: SLOT_HOSTS as Record<string, readonly string[]>,
        rulesSlots: RULES_SLOTS,
        routes: ROUTES,
        icons: ICON_NAMES,
        words: Object.fromEntries(SLOT_IDS.map((id) => [id, Object.keys(WORDS[id]((key: string) => key) as Record<string, string>)])),
        views: DINER_VIEWS.map(screenName),
        free: FREE,
      }),
    ).toEqual([]);
    // Every icon the contract lists is one the page draws, and the reverse.
    expect([...(contract.icons ?? [])].sort()).toEqual([...ICON_NAMES].sort());
    for (const id of SLOT_IDS) expect(contract.slots[id]?.requiredHosts ?? [], id).toEqual(REQUIRED_HOSTS[id] ?? []);
    expect(Object.keys(contract.slots).filter((id) => contract.slots[id]?.reusable === true)).toEqual([...REUSABLE]);
    // Only the VAT line may be drawn as off (outside EU mode), and it is, by the page's own drawer.
    expect(Object.keys(contract.hosts).filter((h) => contract.hosts[h]?.mayBeOff === true)).toEqual([...OFF_HOSTS]);
    expect(Object.keys(HOST_DRAWERS).sort()).toEqual([...HOSTS].sort());
  });

  it("takes its screens from the order page's router, and calls every screen but home, the menu and not-found a rules screen", () => {
    // The router's screens, not the manifest's routes: the manifest never names the not-found screen.
    expect(DINER_VIEWS).toContain("notfound");
    expect(Object.keys(CUSTOMER_ROUTES)).not.toContain("notfound");
    expect([...contract.screens.rules, ...FREE].sort()).toEqual(DINER_VIEWS.map(screenName).sort());
    expect(contract.screens.bare).toEqual([]);
    for (const view of DINER_VIEWS) expect(screenKindOf(contract, screenName(view), FREE), view).toBe(FREE_VIEWS.has(view as never) ? "free" : "rules");
    // Every screen with a price to pay, the diner's own or an order: a rules screen.
    for (const view of ["cart", "checkout", "track", "find", "orders", "large", "gift-card"]) expect(contract.screens.rules).toContain(view);
    // The kitchen's legal pages (1.1): a rules screen, the page's own faces, never a skin's.
    expect(contract.screens.rules).toContain("legal");
    // A screen added later and named nowhere keeps the page's own faces until it is called free.
    expect(screenKindOf(contract, "something-new", FREE)).toBe("rules");
    expect([screenName("notfound"), screenName("giftCard")]).toEqual(["not-found", "gift-card"]);
  });

  it("lists route ids the page follows with its own navigation, and a section or a dish by its id", () => {
    for (const route of contract.routes) expect(routeOf(route), route).not.toBeNull();
    expect(routeOf("menu:3")).not.toBeNull();
    expect(routeOf("dish:12")).not.toBeNull();
    // No route a skin names is checkout: an order is made from the cart's own press, never from a slot.
    expect(contract.routes).not.toContain("checkout");
    // The legal pages (1.1) by their own ids, each at its own address under `legal/`.
    // …then (1.5) the kitchen's reviews.
    expect(contract.routes.slice(-4)).toEqual(["legal-notice", "terms", "privacy", "reviews"]);
    for (const page of ["legal-notice", "terms", "privacy"]) expect(pathOfRoute(page)).toBe(`legal/${page}`);
  });

  it("gives each slot exactly the props the page gives it, the hues left to the kitchen", () => {
    for (const id of SLOT_IDS) expect(Object.keys(contract.slots[id]?.props ?? {}).sort(), id).toEqual(SLOT_PROPS[id].filter((p: string) => !kitchenOnly(`${id}.`).includes(p)).sort());
    // The featured list is the card's own item, field for field.
    expect(contract.slots["home.featured"]!.props["items"]!.of).toEqual(contract.slots["dish.card"]!.props["item"]);
    const dish = contract.slots["dish.card"]!.props["item"]!.props!;
    expect(dish["hue"]).toBeUndefined();
    // The comp map's two inputs: whether the kitchen marks a dish popular (a yes or no from its data), and the week's
    // hours in the footer.
    expect(dish["popular"]).toEqual({ kind: "bool" });
    expect(contract.slots["footer"]!.props["hours"]).toEqual({ kind: "list", of: { kind: "object", props: { days: { kind: "text" }, hours: { kind: "figure" }, figure: { kind: "bool" }, today: { kind: "bool" } } } });
    expect(contract.slots["footer"]!.props["hours"]).toEqual(contract.slots["home.hours"]!.props["rows"]);
    // A reusable slot is given its item alone: where the card stands is the kitchen's drawing's.
    expect(Object.keys(contract.slots["dish.card"]!.props)).toEqual(["item"]);
    // No prop is a bare number or a colour: a section's count is a figure, a price a figure.
    const section = contract.slots["home.categories"]!.props["items"]!.of!.props!;
    expect([section["count"], section["countLine"], dish["price"]]).toEqual(Array(3).fill({ kind: "figure" }));
    expect(section["hue"]).toBeUndefined();
    expect(KITCHEN_ONLY).toEqual(["home.featured.items[].hue", "home.categories.items[].hue", "dish.card.item.hue", "dish.card.where"]);
    // The owner's logo and line are theirs to leave empty.
    expect(contract.slots["header"]!.props["brand"]).toEqual({ kind: "object", props: { name: { kind: "text" }, logo: { kind: "image", optional: true }, tagline: { kind: "text", optional: true } } });
    // The footer's legal links are read-only: a skin may repeat them, never replace them.
    expect(contract.slots["footer"]!.props["legal"]).toEqual({ kind: "list", of: { kind: "object", props: { label: { kind: "text" }, to: { kind: "route" } } } });
  });

  it("builds a dish's card and a menu section with exactly the contract's fields", () => {
    let items: Record<string, unknown>[] = [];
    function Probe() {
      const menu = useDiner.getState().data!.menu;
      const itemOf = useDishItem("2026-07-28", "2026-07-28");
      items = menu.dishes.filter((d) => d.online).map(itemOf) as unknown as Record<string, unknown>[];
      useI18n();
      return null;
    }
    renderToString(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(items.length).toBeGreaterThan(4);
    for (const item of items) {
      expect(Object.keys(item).filter((k) => !kitchenOnly("dish.card.item.").includes(k)).sort()).toEqual(fieldsOf(contract.slots["dish.card"]!.props["item"]));
      expect(typeof item["popular"]).toBe("boolean");
      expect(ICON_NAMES).toContain(item["icon"]);
    }
    const fields = fieldsOf(contract.slots["home.categories"]!.props["items"]!.of);
    expect([...fields, ...kitchenOnly("home.categories.items[].")].sort()).toEqual(["count", "countLine", "hue", "icon", "name", "to"]);
  });

  it("keeps the legal band and the main content guarded, and the legal parts and the order button out of every slot", () => {
    expect(contract.guards).toEqual(["[data-kit-band]", "main#main"]);
    expect(Object.keys(contract.slots)).not.toContain("legal");
    expect(Object.keys(contract.hosts)).not.toContain("legal");
    // No landing page slot: a page is drawn by the kit inside the header and footer.
    expect(Object.keys(contract.slots)).not.toContain("page.text");
    // The announcement (1.2) is no rules slot: on a rules screen a package's drawing of it gives way to the page's.
    expect(contract.rulesSlots).toEqual(["header", "footer"]);
  });

  it("adds the owner's announcement and the footer's own lines as 1.2, each optional or new, so 1.0 and 1.1 skins fit", () => {
    const target = { kind: "object", props: { label: { kind: "text" }, to: { kind: "target" } } };
    expect(contract.slots["announcement"]).toEqual({ props: { text: { kind: "text" }, link: { ...target, optional: true } }, words: ["label"] });
    expect(contract.slots["footer"]!.props["lines"]).toEqual({ kind: "list", of: { kind: "text" }, optional: true });
    expect(contract.slots["footer"]!.props["social"]).toEqual({ kind: "list", of: target, optional: true });
    // A skin package drawing the announcement fits 1.2, never 1.1 (a minor only adds).
    const older = read("skin-contracts/1.1.json") as SkinContract;
    expect(Object.keys(older.slots)).not.toContain("announcement");
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    const announcing = { ...structuredClone(fern), of: { app: "ordering", contract: "1.2" }, slots: { ...(fern["slots"] as Record<string, unknown>), announcement: { t: "stack", c: [{ t: "text", text: "{text}" }] } } };
    expect(checkSkin(contract, announcing, files)).toEqual({ ok: true, problems: [] });
    expect(checkSkin(older, announcing, files).ok).toBe(false);
  });

  it("reserves every face the page's own stacks name, and draws its accent on its tint at AA in both themes", () => {
    const tokens = readFileSync(join(root, "src", "styles", "tokens.css"), "utf8");
    const named = [...tokens.matchAll(/--app-font-(?:text|mono):\s*([^;]+);/g)].flatMap((m) => [...m[1]!.matchAll(/"([^"]+)"/g)].map((f) => f[1]!));
    expect([...new Set(named)].sort()).toEqual([...contract.reservedFaces].sort());
    // The kitchen's own tint is 10% of its accent in light and 20% in dark; under a package skin the kit derives it from
    // the skin's accent at the same shares (1.3, kit 1.2; 1.2 said 10% in both), the shares it checks.
    expect(tokens).toMatch(/--accent-soft: color-mix\(in srgb, var\(--jn-tint\) 10%, transparent\)/);
    expect(tokens).toMatch(/--accent-soft: color-mix\(in srgb, var\(--jn-tint\) 20%, transparent\)/);
    expect(contract.derived).toEqual({ "--accent-soft": ["--accent", "--surface", { light: 10, dark: 20 }] });
    expect(contract.aaPairs).toEqual([{ fg: "--accent", on: "--accent-soft", need: 4.5 }]);
  });

  it("pins the order button's corner as the kitchen draws it (1.3), and adds nothing a skin draws", () => {
    // The corner the page's own tokens give the order button (`--jn-contract-radius`), whatever skin is worn.
    const tokens = readFileSync(join(root, "src", "styles", "tokens.css"), "utf8");
    expect(tokens).toMatch(/--app-contract-radius: var\(--jn-contract-radius\);/);
    expect(contract.contractRadius).toBe(/--jn-contract-radius: (\d+px);/.exec(tokens)?.[1]);
    // 1.3 changes no slot, host, route or screen: 1.2 with the pinned corner and the per-theme tint is 1.3.
    const older = read("skin-contracts/1.2.json") as Record<string, unknown>;
    const released = read("skin-contracts/1.3.json") as Record<string, unknown>;
    const drawn = (c: Record<string, unknown>) => Object.fromEntries(Object.entries(c).filter(([k]) => !["$comment", "contract", "kit", "contractRadius", "derived", "looks"].includes(k)));
    expect(drawn(released)).toEqual(drawn(older));
    expect([older["contract"], older["kit"], older["contractRadius"]]).toEqual(["1.2", "1.1", undefined]);
    expect([released["contract"], released["kit"], released["contractRadius"]]).toEqual(["1.3", "1.2", contract.contractRadius]);
  });

  it("takes its pages in the site format and changes nothing else (1.4, kit 1.3): a 1.3 skin fits as it is", () => {
    // 1.4 against 1.3, as released: 1.5 adds more (below).
    const changes = diffContracts(read("skin-contracts/1.3.json") as SkinContract, read("skin-contracts/1.4.json") as SkinContract);
    expect(changes.map((c) => `${c.kind} ${c.path} ${c.what}`)).toEqual(["additive pages.format takes its pages in the site format"]);
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    expect(checkSkin(contract, fern, files)).toEqual({ ok: true, problems: [] });
  });

  it("adds the reviews' two rules screens and their route, and changes nothing else (1.5): a 1.4 skin fits as it is", () => {
    const reviews = read("skin-contracts/1.5.json") as SkinContract;
    expect([reviews.contract, reviews.kit]).toEqual(["1.5", "1.3"]);
    const changes = diffContracts(read("skin-contracts/1.4.json") as SkinContract, reviews);
    expect(changes.every((c) => c.kind === "additive"), JSON.stringify(changes)).toBe(true);
    expect(changes.map((c) => c.path).filter((p) => !/route|screen|rules/.test(p))).toEqual([]);
    expect(contract.routes).toContain("reviews");
    expect(contract.routes).not.toContain("review");
    expect(contract.screens.rules).toEqual(expect.arrayContaining(["reviews", "review"]));
    expect(screenKindOf(contract, "reviews", FREE)).toBe("rules");
    expect(screenKindOf(contract, "review", FREE)).toBe("rules");
    // No slot of their own: the slots are 1.4's.
    expect(Object.keys(contract.slots).sort()).toEqual(Object.keys((read("skin-contracts/1.4.json") as SkinContract).slots).sort());
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    expect(checkSkin(contract, fern, files)).toEqual({ ok: true, problems: [] });
  });

  it("adds the truck, and nothing else (1.6): a 1.5 skin fits as it is", () => {
    expect([contract.contract, contract.kit]).toEqual(["1.6", "1.3"]);
    const before = read("skin-contracts/1.5.json") as SkinContract;
    expect(diffContracts(before, contract).every((c) => c.kind === "additive")).toBe(true);
    const same = (c: SkinContract) => ({ ...c, $comment: "", contract: "", icons: [] });
    expect(same(contract)).toEqual(same(before));
    expect((contract.icons ?? []).filter((icon) => !(before.icons ?? []).includes(icon))).toEqual(["truck"]);
  });

  it("shows pages at /pages/ in the site format kit 1.3 reads, the order page's one parameter path, held to the kit's address rule", () => {
    expect(parseContract(contract).pages).toEqual({ prefix: `/${PAGES_PREFIX}/`, format: 2 });
    expect(PAGE_ADDRESS.source).toBe(PAGE_ADDRESS_RE.source);
    // The prefix is no screen's path: a page's address never shadows one.
    expect(SURFACE_NAV.map((e) => e.path)).not.toContain(PAGES_PREFIX);
    expect(DINER_VIEWS.map(screenName)).not.toContain(PAGES_PREFIX);
  });

  it("fits a kitchen's own skin package (Fernlight, `skins/fernlight/`), and refuses one that reaches past it", () => {
    const fern = read("skins/fernlight/skin.json") as Record<string, unknown>;
    const manifest = read("skins/fernlight/manifest.json") as { key: string; addOn: { attaches: { app: string }[]; skin: { of: unknown; data: string; assets: string[] } } };
    expect(manifest.key).toMatch(/^local-/);
    expect(manifest.addOn.attaches).toEqual([{ app: "ordering" }]);
    // Written for 1.0, it fits 1.6 unchanged: a minor only adds.
    expect(manifest.addOn.skin.of).toEqual({ app: "ordering", contract: "1.0" });
    const files = manifest.addOn.skin.assets;
    expect(checkSkin(contract, fern, files)).toEqual({ ok: true, problems: [] });
    for (const file of files) expect(readdirSync(join(root, "skins", "fernlight", file.split("/")[0]!)), file).toContain(file.split("/")[1]);
    // Every face it brings carries its licence beside it.
    for (const face of fern["faces"] as { file: string }[]) expect(files.some((f) => /OFL-.*\.txt$/.test(f) && f.startsWith(face.file.split("/")[0]!))).toBe(true);
    const bad = (change: (s: Record<string, unknown>) => void) => {
      const copy = structuredClone(fern);
      change(copy);
      return checkSkin(contract, copy, files).ok;
    };
    const slots = (s: Record<string, unknown>) => s["slots"] as Record<string, Record<string, unknown>>;
    // A slot on a rules screen's main, a prop the kitchen keeps to itself, a host a slot may not place, a link out of
    // the page, a required host left out (the cart; the VAT line), the kitchen's own face declared, another app's
    // contract.
    expect(bad((s) => (slots(s)["checkout"] = { t: "text", text: "x" }))).toBe(false);
    expect(bad((s) => ((slots(s)["dish.card"]!["c"] as unknown[]).push({ t: "text", text: "{item.hue}" })))).toBe(false);
    expect(bad((s) => ((slots(s)["home.hero"]!["c"] as unknown[]).push({ t: "host", name: "language" })))).toBe(false);
    expect(bad((s) => ((slots(s)["home.featured"]!["c"] as unknown[]).push({ t: "link", to: "javascript:alert(1)", text: "x" })))).toBe(false);
    expect(bad((s) => ((slots(s)["home.featured"]!["c"] as unknown[]).push({ t: "link", to: "//evil.example", text: "x" })))).toBe(false);
    expect(bad((s) => (slots(s)["header"] = { t: "stack", c: [{ t: "host", name: "nav" }, { t: "host", name: "theme" }] }))).toBe(false);
    expect(bad((s) => ((slots(s)["home.featured"]!["c"] as Record<string, unknown>[]).splice(2, 1)))).toBe(false);
    expect(bad((s) => (slots(s)["footer"] = { t: "text", text: "{line}" }))).toBe(false);
    expect(bad((s) => ((s["faces"] as unknown[]).push({ family: "Manrope", file: "fonts/archivo.woff2", weight: "400" })))).toBe(false);
    expect(bad((s) => (s["of"] = { app: "hotel", contract: "1.0" }))).toBe(false);
  });

  it("is released as it is, and only adds within a major", () => {
    expect(read(`skin-contracts/${contract.contract}.json`)).toEqual(contract);
    for (const file of readdirSync(join(root, "skin-contracts"))) {
      const released = read(join("skin-contracts", file)) as SkinContract;
      if (released.contract.split(".")[0] === contract.contract.split(".")[0]) expect(() => assertAdditive(released, contract), file).not.toThrow();
    }
  });

  it("is the contract the manifest says the order page speaks", () => {
    const manifest = buildManifest() as { frontends: { side: string; skin?: { contract: string } }[] };
    expect(SKIN_CONTRACT).toBe(contract.contract);
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin).toEqual({ contract: contract.contract });
    expect(manifest.frontends.find((f) => f.side === "staff")?.skin).toBeUndefined();
    expect((read("manifest.json") as typeof manifest).frontends.find((f) => f.side === "customer")?.skin).toEqual({ contract: "1.6" });
  });
});
