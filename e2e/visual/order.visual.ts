/**
 * ONLINE ORDERING'S ORDER PAGE, DRAWN IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * Why this exists. `npm run e2e` walks every screen of the demo card with axe,
 * but keeps no baselines and leaves the two rules jsdom cannot run to chance.
 * The skin seam that follows maps every inline style literal of the order page
 * onto tokens, one for one, and moves the screens a skin restyles onto
 * classes; this run is how that change proves it moved nothing. Every state
 * below is screenshotted against a Linux baseline and swept by axe with
 * `color-contrast` and `target-size` ON. A change meant to show updates the
 * baselines in the same commit and says so in `DECLARED-DIFFS.md`.
 *
 * What it drives. The demo build (`npm run build:demo`), served as the website
 * frames it (`adminium-app serve-demo`), with no Adminium anywhere: Juniper Kitchen lives in
 * the page (`src/demo/`) and mounts the same `DinerApp` a real order page does.
 * The look is set before the first paint: the theme by the colour scheme and
 * the app's own remembered choice, the language by the app's own remembered
 * choice (`online-ordering-theme`, `online-ordering-locale`, written before the
 * page's scripts run). A state is then reached in one of two ways, never by a
 * message the card posts (which a page still starting could lose):
 *
 *   - the app's own States presets (`#state=<preset>`, `src/demo/presets.ts`):
 *     read once at boot, the world and the screen set before and after the
 *     first read, and the page marks `html[data-preset]` only once the preset
 *     is done, so the run waits for that mark and nothing can overtake it;
 *   - pressing what a diner presses (the phone menu, the language menu, the
 *     pay choice, the order button, the account menu, a field left empty…),
 *     buttons found by role and their name in the page's language
 *     (`src/i18n/messages`), never by inline `style`.
 *
 * One state has neither: "not found" is reached by the card's own `go("404")`
 * posted to the page itself (the bridge accepts `source === window.parent`,
 * which is the page at top level), after the page is up, and proved by the
 * screen it draws.
 *
 * Determinism. The demo keeps its own clock (Tue 28 Jul 2026, 11:40 in
 * Riverside, `src/demo/world.ts`); the browser's `Date` is pinned to the same
 * moment, so a countdown drawn from `Date.now` (the sign-in code's "send it
 * again") reads the same each run. Fonts are waited for, motion is reduced,
 * animations and the caret are off in every screenshot, toasts are waited
 * out, the pointer is moved off whatever it pressed, and the server answers
 * nothing but the built files. Each test is a fresh browser context, so a
 * fresh Juniper Kitchen.
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 * Every diner state at 1280 light in en-US (`BASE`), and about twenty of them
 * again in a chosen mix of dark, Arabic (ar-EG, right to left) and 390
 * (`more`), the busiest screens first: the home page, the menu, a dish, the
 * cart drawer and page, checkout with the order button, the EU parts above it,
 * the confirmation, following an order, finding one and ordering again, large
 * orders. The phone menu exists only below 1000 px: it is shot at 390 in
 * light, dark and Arabic (V24's "Arabic phone menu open"). One German shot is
 * the order button at 390 with the EU parts on (the locked "Zahlungspflichtig
 * bestellen", V24).
 *
 * The EU parts (prices with VAT, the no-withdrawal line and the guarantee box
 * above the button) show only for a kitchen in the EU; the demo's kitchen is
 * in the US, so those states open on the app's own EU presets (a kitchen in
 * Germany, `euKitchen()`), and the rest are the EU-off look.
 *
 * Every screen is shot as the viewport shows it from the top, but for the home
 * page at 1280, shot whole; a state about a part lower down (`at`) is scrolled
 * until that part is in the middle of the viewport first. Overlays are shot
 * where they are.
 *
 * The kitchen's Landing pages at /pages/<address> (the demo's `?pages=on`) are
 * shot too: a live page inside the header and footer, the nav and the phone
 * menu naming it, a draft's 404 (the order page's own); and the customer
 * surface's gate: closed, a legal page open behind it, the sign-in with its
 * why, and a diner the kitchen did not invite.
 *
 * The kitchen's screens are staff screens (no skin reaches them) and are not
 * in this table, but for its Skin tab (a manager's): the pane as it opens, a
 * change marked, a field it refuses named in its bar, the owner's colours
 * shown as held, a section moved with the focus kept, what a cook is told,
 * and its Preview drawn on the demo's own order page. The owner's theme on
 * the order page is shot too: the home page in the owner's order with the
 * announcement, its footer lines, a rules screen under the announcement, and
 * a preview tab's band.
 *
 * ─── THE AXE ALLOW-LIST ────────────────────────────────────────────────────
 *
 * Online Ordering as it is in 0.3.4 is the baseline. Each violation it already
 * has is listed in `ALLOWED` with its rule, the element and why, so the run is
 * green today and red the moment anything adds a new one. Nothing is fixed
 * here; an entry is deleted when the app is fixed.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { contractLabelProblem } from "@adminiumjs/skin-kit";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { MESSAGES, type MessageKey } from "../../src/i18n/messages/index.ts";
import { ORDER_BUTTON } from "../../src/legal/texts.ts";

// ── the looks ───────────────────────────────────────────────────────────────

type Theme = "light" | "dark";
type Lang = "en-US" | "ar-EG" | "de-DE";
interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

const HEIGHT = { 390: 844, 1280: 900 } as const;
const look = (theme: Theme, width: 390 | 1280, lang: Lang = "en-US"): Look => ({ theme, width, lang });

/** Every state, once. */
const BASE = look("light", 1280);
const DARK = look("dark", 1280);
const PHONE = look("light", 390);
const PHONE_AR = look("light", 390, "ar-EG");
const PHONE_DARK = look("dark", 390);
const PHONE_DE = look("light", 390, "de-DE");

// ── the demo ────────────────────────────────────────────────────────────────

/** The demo's own "now" (`src/demo/world.ts` `DEMO_START`): Tue 28 Jul 2026, 11:40 in Riverside (Los Angeles). */
const DEMO_START = Date.parse("2026-07-28T18:40:00Z");

/** The built-in skins a kitchen may wear instead of its own (`src/diner/skins/`), opened with the demo's `?skin=`. */
const SKINS = ["soft", "poster", "board"] as const;
type Skin = (typeof SKINS)[number];

/** Each skin's accent (its `tokens.css`): the order button wears it (the owner's rule), in its own face and words. */
const SKIN_ACCENT: Record<Skin, Record<Theme, string>> = {
  soft: { light: "rgb(168, 60, 98)", dark: "rgb(244, 169, 195)" },
  poster: { light: "rgb(28, 61, 209)", dark: "rgb(147, 168, 255)" },
  board: { light: "rgb(30, 74, 51)", dark: "rgb(147, 207, 166)" },
};

/** A fresh Juniper Kitchen in a look, opened as the website opens it, on a States preset or on the home page, in a built-in skin. */
async function open(page: Page, l: Look, preset: string | undefined, skin?: Skin, staff = false, more?: string): Promise<void> {
  await page.setViewportSize({ width: l.width, height: HEIGHT[l.width] });
  await page.emulateMedia({ colorScheme: l.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(DEMO_START);
  // The app's own remembered choices, read at boot (`src/state/ui.ts`, `src/i18n/index.tsx`): set before any script runs.
  await page.addInitScript(([theme, lang]) => {
    localStorage.setItem("online-ordering-theme", theme);
    localStorage.setItem("online-ordering-locale", lang);
  }, [l.theme, l.lang] as const);
  // A built-in skin (`?skin=`), and the demo's own flags a state asks for (`?pages=on`: the kitchen's Landing pages).
  const q = new URLSearchParams(more ?? "");
  if (skin !== undefined) q.set("skin", skin);
  const query = q.toString() === "" ? "" : `?${q.toString()}`;
  await page.goto(preset === undefined ? `./${query}` : `./${query}#state=${preset}`);
  if (preset !== undefined) await expect(page.locator(`html[data-preset="${preset}"]`)).toHaveCount(1, { timeout: 20_000 });
  // The kitchen's screens (staff) have their tab panel where the order page has its main.
  await expect(page.locator(staff ? "#jn-kpanel" : "#main")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", l.theme);
  await expect(page.locator("html")).toHaveAttribute("lang", l.lang);
  await expect(page.locator("html")).toHaveAttribute("dir", l.lang === "ar-EG" ? "rtl" : "ltr");
  if (skin === undefined) await expect(page.locator("html")).not.toHaveAttribute("data-skin", /./);
  else await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
}

/** Everything drawn and still: no toast passing, nothing loading (unless the state is the loading), fonts in, then placed and two frames painted. */
async function still(page: Page, place: "top" | "here" | string, busy: boolean, staff = false): Promise<void> {
  await page.mouse.move(0, 0);
  // The toast is the shell's live region after the main (`src/components/Toaster.tsx`); in the kitchen, the new
  // orders the demo's kitchen hears say so in one for ten seconds.
  await expect(page.locator(staff ? '[role="status"][aria-live="polite"] > *' : '#main ~ [role="status"][aria-live="polite"] > *')).toHaveCount(0, { timeout: 15_000 });
  if (!busy) await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 10_000 });
  await page.waitForLoadState("networkidle");
  await page.evaluate(async (place) => {
    await document.fonts.ready;
    if (place === "top") window.scrollTo(0, 0);
    else if (place !== "here") document.querySelector(place)?.scrollIntoView({ block: "center", inline: "nearest" });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, place);
}

// ── what a diner does ───────────────────────────────────────────────────────

/** The app's own words for a key in the page's language, as a button is named. */
async function say(page: Page, key: MessageKey, params: Record<string, string> = {}): Promise<string> {
  const lang = ((await page.locator("html").getAttribute("lang")) ?? "en-US") as Lang;
  const raw = MESSAGES[lang][key] ?? MESSAGES["en-US"][key];
  if (raw === undefined) throw new Error(`no words for "${key}"`);
  return raw.split("|")[0]!.replace(/\{(\w+)\}/g, (m, name: string) => params[name] ?? m);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A button pressed by its name, as a diner finds it. */
async function press(page: Page, key: MessageKey, within = page.locator("body")): Promise<void> {
  await within.getByRole("button", { name: await say(page, key), exact: true }).click();
}

const ORDER = "[data-kit-contract]";
const BEFORE = '[data-legal="before-order"]';

/** The order button in the page's language. */
async function orderButton(page: Page) {
  const lang = ((await page.locator("html").getAttribute("lang")) ?? "en-US") as Lang;
  return page.getByRole("button", { name: ORDER_BUTTON[lang], exact: true });
}

/** A radio of the pay choice, found by the start of its name. */
async function payRadio(page: Page, key: "pay.now" | "co.pay") {
  const group = page.getByRole("radiogroup", { name: await say(page, "pay.head") });
  return group.getByRole("radio", { name: new RegExp(`^${escape(await say(page, key))}`) });
}

/** The card's `go`, posted to the page itself (the bridge takes `source === window.parent`, the page at top level). */
async function cardGo(page: Page, screen: string): Promise<void> {
  await page.evaluate((s) => window.postMessage({ type: "adminium:demo:go", dv: 1, screen: s }, window.location.origin), screen);
}

/** Kwame's cart, from the "cart" preset, taken to checkout by its own button. */
async function cartToCheckout(page: Page): Promise<void> {
  await press(page, "cart.checkout", page.getByRole("main"));
  await expect(page.locator("#jn-co-name")).toBeVisible();
}

// ── the states ──────────────────────────────────────────────────────────────

interface State {
  id: string;
  /** The app's States preset the page opens on (`#state=<preset>`); the home page when absent. */
  preset?: string;
  /** What a diner does after the page opens. */
  drive?: (page: Page) => Promise<void>;
  /** The selector that proves the state was reached. */
  proof: string;
  /** The looks beyond `BASE`. */
  more?: Look[];
  /** Instead of `[BASE, ...more]`: a state that exists only at some widths. */
  looks?: Look[];
  /** A part lower down, scrolled into the middle of the viewport. */
  at?: string;
  /** An overlay, shot where it is. */
  overlay?: boolean;
  /** A loading state: something on it stays busy. */
  busy?: boolean;
  /** A kitchen screen (staff): no skin reaches it. */
  staff?: boolean;
  /** The demo's own flags in the address (`pages=on`). */
  query?: string;
}

const SHEET = '[role="dialog"][aria-modal="true"]';

const STATES: State[] = [
  // ── Home: open, later, closed, paused, loading ──
  { id: "home", proof: "#jn-hours", more: [DARK, PHONE, PHONE_AR, PHONE_DARK] },
  {
    id: "phone-menu",
    drive: async (p) => {
      await press(p, "shell.nav.open", p.locator("header"));
      await expect(p.getByRole("dialog")).toBeVisible();
    },
    proof: "nav[role=dialog]",
    overlay: true,
    looks: [PHONE, PHONE_AR, PHONE_DARK],
  },
  {
    id: "language-menu",
    drive: async (p) => {
      await p.locator("footer").getByRole("button", { name: await say(p, "shell.language") }).click();
    },
    proof: 'footer [role="menu"]',
    at: 'footer [role="menu"]',
  },
  { id: "opens-later", preset: "opens-later", proof: "#jn-hours" },
  { id: "closed-tonight", preset: "closed-tonight", proof: "#jn-hours", more: [PHONE] },
  { id: "closed-today", preset: "closed-today", proof: "#jn-hours" },
  { id: "online-off", preset: "online-off", proof: "#jn-hours", more: [PHONE_AR] },
  { id: "no-slots", preset: "no-slots", proof: "#jn-hours" },
  { id: "stopped-today", preset: "stopped-today", proof: "#jn-hours" },
  { id: "loading", preset: "loading", proof: '#main [aria-busy="true"]', busy: true },
  { id: "load-error", preset: "load-error", proof: '#main [role="alert"]' },
  {
    id: "home-eu",
    preset: "menu-eu",
    drive: async (p) => {
      await p.locator("header").getByRole("button", { name: await say(p, "shell.home", { name: "Juniper Kitchen" }) }).click();
      await expect(p.locator("#jn-hours")).toBeVisible();
    },
    proof: '[data-legal="vat-note"]',
    at: '[data-legal="vat-note"]',
  },

  // ── The menu, a dish ──
  { id: "menu", preset: "menu", proof: "#main h1", more: [DARK, PHONE, PHONE_AR] },
  { id: "menu-eu", preset: "menu-eu", proof: '[data-legal="vat-note"]' },
  { id: "menu-loading", preset: "menu-loading", proof: '#main [aria-busy="true"]', busy: true },
  { id: "menu-error", preset: "menu-error", proof: '#main [role="alert"]' },
  { id: "menu-empty", preset: "menu-empty", proof: "#main h1" },
  { id: "preorder-menu", preset: "preorder-menu", proof: "#main h1" },
  { id: "sheet-bowl", preset: "sheet-bowl", proof: SHEET, overlay: true, more: [DARK, PHONE, PHONE_AR] },
  { id: "sheet-pizza", preset: "sheet-pizza", proof: SHEET, overlay: true },
  {
    id: "sheet-eu",
    preset: "menu-eu",
    drive: async (p) => {
      await p.getByRole("button", { name: /^Signature grain bowl/ }).first().click();
      await expect(p.locator(SHEET)).toBeVisible();
    },
    proof: `${SHEET} [data-legal="vat-note"]`,
    overlay: true,
  },

  // ── The cart ──
  { id: "drawer", preset: "drawer", proof: "aside[role=dialog]", overlay: true, more: [PHONE, PHONE_AR] },
  { id: "cart", preset: "cart", proof: "#main h1", more: [DARK, PHONE] },
  { id: "offer-cart", preset: "offer-cart", proof: "#main h1" },

  // ── Checkout: the order button, the pay choice, the EU parts above it ──
  { id: "checkout", preset: "checkout", proof: ORDER, at: BEFORE, more: [DARK, PHONE, PHONE_AR] },
  { id: "checkout-form", preset: "checkout", proof: "#jn-co-name" },
  // A kitchen that asks for reviews: the line that it will, and the diner's "Don't ask me to review this order".
  { id: "checkout-reviews", preset: "checkout-reviews", proof: "#jn-co-no-review", at: "#jn-co-no-review", more: [DARK, PHONE, PHONE_AR] },
  {
    id: "checkout-pickup",
    preset: "checkout",
    drive: async (p) => {
      const pickup = await payRadio(p, "co.pay");
      await pickup.click();
      await expect(pickup).toBeChecked();
    },
    proof: ORDER,
    at: BEFORE,
  },
  {
    id: "checkout-blocked",
    preset: "cart",
    drive: async (p) => {
      await cartToCheckout(p);
      await p.locator("#jn-co-name").click();
      await p.locator("#jn-co-email").click();
      await p.locator("#jn-co-phone").click();
      await expect(p.locator("#jn-co-email-msg[role=alert]")).toBeVisible();
    },
    proof: `${ORDER}[aria-disabled="true"]`,
    at: "#jn-co-name",
  },
  // How the contract is made: folded above the total, opened by the diner (the legal kit's words, the page's faces).
  {
    id: "checkout-steps",
    preset: "checkout",
    drive: async (p) => {
      await p.locator(`${BEFORE} details[data-legal="contract-steps"] summary`).click();
      await expect(p.locator(`${BEFORE} details[data-legal="contract-steps"]`)).toHaveAttribute("open", "");
    },
    proof: `${BEFORE} details[data-legal="contract-steps"][open]`,
    at: BEFORE,
    more: [PHONE_AR, PHONE_DE],
  },
  // The kitchen published its texts again while the diner ordered: nothing ordered, the page says so above the button.
  { id: "terms-moved", preset: "terms-moved", proof: "#jn-terms-moved", at: "#jn-terms-moved", more: [PHONE] },
  { id: "checkout-eu", preset: "checkout-eu", proof: `${BEFORE} [data-legal="guarantee"]`, at: BEFORE, more: [DARK, PHONE, PHONE_AR, PHONE_DE] },
  { id: "checkout-eu-plus", preset: "checkout-eu-plus", proof: `${BEFORE} [data-legal="no-withdrawal"]`, at: BEFORE },
  { id: "checking", preset: "checking", proof: ORDER, at: BEFORE, busy: true },
  { id: "placing", preset: "placing", proof: `${ORDER}[aria-busy="true"]`, at: BEFORE, busy: true },
  { id: "price", preset: "price", proof: `${SHEET} ${ORDER}`, overlay: true, more: [PHONE] },
  { id: "price-eu", preset: "price-eu", proof: `${SHEET} [data-legal="no-withdrawal"]`, overlay: true },
  { id: "slot-filled", preset: "slot-filled", proof: '#main [role="alert"]' },
  { id: "sold-out", preset: "sold-out", proof: SHEET, overlay: true },
  { id: "stopped", preset: "stopped", proof: '#main [role="alert"]', at: '#main [role="alert"]' },
  { id: "too-many", preset: "too-many", proof: '#main [role="alert"]', at: '#main [role="alert"]' },
  { id: "offline", preset: "offline", proof: '#main [role="alert"]', at: '#main [role="alert"]' },

  // ── Offers: a code and a gift card at checkout, the gift card's balance ──
  { id: "offer-code", preset: "offer-code", proof: "#main input:focus, #main input", at: BEFORE },
  { id: "offer-applied", preset: "offer-applied", proof: ORDER, at: BEFORE, more: [PHONE_AR] },
  { id: "offer-invalid", preset: "offer-invalid", proof: '#main [role="alert"]', at: '#main [role="alert"]' },
  { id: "offer-signin", preset: "offer-signin", proof: '#main [role="alert"]', at: '#main [role="alert"]' },
  { id: "offer-min", preset: "offer-min", proof: '#main [role="alert"]', at: '#main [role="alert"]' },
  { id: "offer-checking", preset: "offer-checking", proof: ORDER, at: BEFORE, busy: true },
  { id: "offer-changed", preset: "offer-changed", proof: '#main [role="alert"]', at: '#main [role="alert"]' },
  { id: "gift-open", preset: "gift-open", proof: ORDER, at: BEFORE },
  { id: "gift-applied", preset: "gift-applied", proof: ORDER, at: BEFORE, more: [DARK] },
  { id: "gift-invalid", preset: "gift-invalid", proof: '#main [role="alert"]', at: '#main [role="alert"]' },
  { id: "gift-full", preset: "gift-full", proof: ORDER, at: BEFORE },
  { id: "gift-balance", preset: "gift-balance", proof: "#jn-view-title", more: [PHONE] },
  { id: "offer-placed", preset: "offer-placed", proof: "#main h1" },

  // ── The box for texts under the mobile field ──
  { id: "texts-no-number", preset: "j01-no-number", proof: "#jn-co-phone", at: "#jn-co-phone" },
  { id: "texts-number", preset: "j02-number", proof: "#jn-co-phone", at: "#jn-co-phone" },
  { id: "texts-ticked", preset: "j03-ticked", proof: "#jn-co-phone", at: "#jn-co-phone" },
  { id: "texts-newsletter", preset: "j04-newsletter", proof: "#jn-co-opt-in:checked", at: "#jn-co-phone" },
  { id: "texts-china", preset: "j05-china", proof: "#jn-co-phone", at: "#jn-co-phone" },
  { id: "texts-unreadable", preset: "j06-unreadable", proof: "#jn-co-phone", at: "#jn-co-phone" },

  // ── The order placed, followed, cancelled ──
  { id: "confirm", preset: "confirm", proof: "#main h1", more: [DARK, PHONE, PHONE_AR] },
  {
    id: "track-paid",
    preset: "checkout",
    drive: async (p) => {
      await expect(await payRadio(p, "pay.now")).toBeChecked();
      await (await orderButton(p)).click();
      await expect(p.getByText(await say(p, "pay.paidOnline"))).toBeVisible({ timeout: 20_000 });
    },
    proof: "#jn-view-title",
    more: [PHONE],
  },
  { id: "track", preset: "track", proof: "#jn-view-title", more: [DARK, PHONE, PHONE_AR] },
  { id: "track-kitchen", preset: "track-kitchen", proof: "#jn-view-title" },
  { id: "track-cancel", preset: "track-cancel", proof: SHEET, overlay: true, more: [PHONE] },
  { id: "track-cancelled", preset: "track-cancelled", proof: "#jn-view-title" },
  { id: "track-noshow", preset: "track-noshow", proof: "#jn-view-title" },
  { id: "track-expired", preset: "track-expired", proof: "#main h1" },

  // ── Finding an order, ordering again ──
  { id: "find", preset: "find", proof: "#main input[type=email]", more: [PHONE_AR] },
  {
    id: "find-refused",
    preset: "find",
    drive: async (p) => {
      await press(p, "find.send", p.getByRole("main"));
    },
    proof: '#main [role="alert"]',
  },
  { id: "find-sent", preset: "find-sent", proof: "#main h1", more: [PHONE] },
  { id: "history-out", preset: "history-out", proof: "#main h1" },
  { id: "history", preset: "history", proof: "#main h1", more: [DARK, PHONE, PHONE_AR] },
  {
    id: "history-menu",
    preset: "history",
    drive: async (p) => {
      await press(p, "orders.account", p.getByRole("main"));
      await expect(p.getByRole("menu")).toBeVisible();
    },
    proof: '[role="menu"]',
    overlay: true,
  },
  { id: "history-replace", preset: "history-replace", proof: SHEET, overlay: true },
  { id: "history-delete", preset: "history-delete", proof: SHEET, overlay: true },
  // Points beside the orders: a reward in hand, the question before a swap, somebody who has not joined; and at checkout.
  { id: "points-held", preset: "points-held", proof: ".jn-pts-held", more: [DARK, PHONE, PHONE_AR] },
  { id: "points-swap", preset: "points-swap", proof: SHEET, overlay: true, more: [PHONE] },
  { id: "points-entries", preset: "points-entries", proof: SHEET, overlay: true, more: [PHONE_AR] },
  { id: "points-join", preset: "points-join", proof: ".jn-pts", more: [DARK, PHONE, PHONE_AR] },
  { id: "checkout-points", preset: "checkout-points", proof: ".jn-pts-offer", at: ".jn-pts-offer", more: [DARK, PHONE, PHONE_AR] },
  { id: "checkout-reward", preset: "checkout-reward", proof: ORDER, at: BEFORE, more: [PHONE, PHONE_AR] },
  { id: "history-empty", preset: "history-empty", proof: "#main h1" },

  // ── Large orders: a phone enquiry, not an order ──
  { id: "large", preset: "large", proof: "#main h1", more: [PHONE, PHONE_AR] },
  {
    id: "large-refused",
    preset: "large",
    drive: async (p) => {
      // The send button stays off until the enquiry can go; a diner who leaves the fields wrong sees why at each.
      await p.getByLabel(await say(p, "co.name"), { exact: true }).fill("P");
      await p.getByLabel(await say(p, "large.phone"), { exact: true }).fill("12");
      await p.getByLabel(await say(p, "co.email"), { exact: true }).fill("priya@");
      await p.locator("#main textarea").click();
      await expect(p.locator('#main [role="alert"]')).toHaveCount(3);
    },
    proof: '#main [role="alert"]',
    at: '#main [role="alert"]',
  },
  { id: "large-filled", preset: "large-filled", proof: "#main h1", at: "#main textarea" },
  { id: "large-error", preset: "large-error", proof: '#main [role="alert"]', at: '#main [role="alert"]' },
  { id: "large-sent", preset: "large-sent", proof: "#main h1", more: [PHONE] },

  // ── The kitchen's legal texts: the band after the footer, a page, a page not written yet ──
  { id: "legal-band", proof: "nav[data-kit-band]", at: "nav[data-kit-band]", looks: [DARK, PHONE, PHONE_AR] },
  { id: "legal-terms", preset: "legal-terms", proof: '[data-legal-page="terms"]', more: [DARK, PHONE, PHONE_AR] },
  // The kitchen's reviews: the full page (its average, bars and every published review), and the "How was it?" page a
  // review e-mail's link opens, four stars chosen in the e-mail.
  { id: "reviews", preset: "reviews", proof: ".rv-page .rv-avg", more: [DARK, PHONE, PHONE_DARK, PHONE_AR, look("light", 1280, "ar-EG")] },
  { id: "review-link", preset: "review-link", proof: 'main.rv-review [role="radio"][aria-checked="true"]', more: [DARK, PHONE, PHONE_AR] },
  // The review sent from that page: the thanks.
  {
    id: "review-link-thanks",
    preset: "review-link",
    drive: async (p) => {
      await expect(p.locator('main.rv-review [role="radio"][aria-checked="true"]')).toBeVisible();
      await p.getByRole("button", { name: await say(p, "rv.form.send"), exact: true }).click();
    },
    proof: "main.rv-review .rv-status h1",
    more: [PHONE_AR],
  },
  // Where the kitchen publishes at once: the page promises it goes up now, and the thanks say it is up.
  { id: "review-link-now", preset: "review-link-now", proof: 'main.rv-review [role="radio"][aria-checked="true"]', more: [PHONE_AR] },
  {
    id: "review-link-now-thanks",
    preset: "review-link-now",
    drive: async (p) => {
      await expect(p.locator('main.rv-review [role="radio"][aria-checked="true"]')).toBeVisible();
      await p.getByRole("button", { name: await say(p, "rv.form.send"), exact: true }).click();
    },
    proof: "main.rv-review .rv-status h1",
    more: [PHONE_AR],
  },
  // The home page's reviews block where a whole-page shot does not reach it: the phone, dark, and right to left.
  { id: "home-reviews", proof: ".jn-reviews .rv-block", at: ".jn-reviews .rv-block", looks: [PHONE, PHONE_DARK, PHONE_AR, look("light", 1280, "ar-EG")] },
  { id: "legal-notice", preset: "legal-notice", proof: '[data-legal-page="legal-notice"]' },
  { id: "legal-missing", preset: "legal-missing", proof: ".jn-legal-none" },

  // ── The owner's theme (Kitchen settings › Skin): held colours, faces, corners, sections, announcement, footer ──
  { id: "owner-theme", preset: "owner-theme", proof: '[data-slot="announcement"] [role="region"]', more: [DARK, PHONE_AR] },
  { id: "owner-theme-footer", preset: "owner-theme", proof: 'footer [class$="-own-lines"]', at: 'footer [class$="-own-lines"]' },
  // A rules screen under the announcement: the page's own drawing of it, the order button in the owner's held accent.
  { id: "owner-theme-rules", preset: "owner-theme-rules", proof: ORDER },
  // A tab the kitchen's Skin pane opened as its preview: the band across the top, the unsaved skin under it.
  { id: "skin-preview", preset: "skin-preview", proof: ".jn-preview", more: [PHONE] },

  // ── The kitchen's Skin tab (a manager's; staff, no skin reaches it) ──
  { id: "k-skin", preset: "k-skin", proof: "#jn-sk-h", staff: true, looks: [BASE, DARK] },
  // The kitchen's Reviews tab: what came in, and the two switches.
  { id: "k-reviews", preset: "k-reviews", proof: "#jn-krv-settings", staff: true, looks: [BASE, DARK, PHONE_AR] },
  // Its Hidden tab: the reason a review was hidden, and what a manager may do with it then.
  {
    id: "k-reviews-hidden",
    preset: "k-reviews",
    staff: true,
    drive: async (p) => {
      await p.getByRole("tab", { name: new RegExp(`^${escape(await say(p, "krv.hidden"))}`) }).click();
      await expect(p.getByRole("tab", { name: new RegExp(`^${escape(await say(p, "krv.hidden"))}`) })).toHaveAttribute("aria-selected", "true");
    },
    proof: '[role="tabpanel"] article',
    looks: [BASE, PHONE_AR],
  },
  // Publishing at once, flagged ones held: the hold and its reason under the waiting review, the three ways below.
  { id: "k-reviews-hold", preset: "k-reviews-hold", proof: '[role="tabpanel"] article .jk-rv-warn', staff: true, looks: [BASE, DARK, PHONE_AR] },
  // Delete opened on that review (the Super Admin's and the Admin's; the demo's manager stands in): a reason from the
  // list, "This can't be undone", and the press that deletes, refused until a reason is chosen.
  {
    id: "k-reviews-delete",
    preset: "k-reviews-hold",
    staff: true,
    drive: async (p) => {
      const card = p.locator('[role="tabpanel"] article').filter({ hasText: "Tom B." });
      await card.getByRole("button", { name: await say(p, "krv.st.delete.open"), exact: true }).click();
      await card.getByRole("button", { name: await say(p, "krv.st.delete.confirm"), exact: true }).click();
      await expect(card.getByRole("alert")).toBeVisible();
    },
    proof: '[role="tabpanel"] article [role="alert"]',
    looks: [BASE, PHONE_AR],
  },
  {
    id: "k-skin-changed",
    preset: "k-skin",
    staff: true,
    drive: async (p) => {
      await p.locator(".jn-sk-thumb input").nth(3).check();
      await p.locator("#jn-sk-tag").fill("Bowls and pizza by the station");
      await expect(p.locator('.jn-sk-bar[data-tone="accent"]')).toBeVisible();
    },
    proof: '.jn-sk-bar[data-tone="accent"]',
  },
  {
    id: "k-skin-invalid",
    preset: "k-skin",
    staff: true,
    drive: async (p) => {
      await p.locator("#jn-sk-c-accent-light").fill("navy");
      await expect(p.locator('.jn-sk-bar[data-tone="danger"]')).toBeVisible();
    },
    proof: '.jn-sk-bar[data-tone="danger"]',
    at: "#jn-sk-c-accent-light",
  },
  { id: "k-skin-owner", preset: "k-skin-owner", proof: "#jn-sk-c-accent-light-msg", staff: true, at: "#jn-sk-col-h" },
  {
    id: "k-skin-sections",
    preset: "k-skin-owner",
    staff: true,
    drive: async (p) => {
      await p.locator("#jn-sk-sec-strip-up").click();
      await expect(p.locator("#jn-sk-sec-strip-up")).toBeFocused();
    },
    proof: "#jn-sk-sec-h",
    at: "#jn-sk-sec-h",
  },
  { id: "k-skin-cook", preset: "k-skin-cook", proof: "#jn-sk-h", staff: true },
  {
    id: "k-skin-preview",
    preset: "k-skin-owner",
    staff: true,
    drive: async (p) => {
      await p.locator(".jn-sk-thumb input").nth(1).check();
      await p.locator(".jn-sk-bar").getByRole("button", { name: await say(p, "kskin.preview"), exact: true }).click();
      await expect(p.locator(".jn-preview")).toBeVisible();
      await expect(p.locator("html")).toHaveAttribute("data-skin", "soft");
    },
    proof: ".jn-preview",
  },

  // ── The kitchen's Landing pages at /pages/<address> (the demo's `?pages=on`): "Our story" live, "Catering" a draft ──
  { id: "owner-page", preset: "owner-page", proof: "main#main .kit-page h1", more: [DARK, PHONE] },
  {
    id: "owner-page-nav",
    query: "pages=on",
    drive: async (p) => {
      await p.locator("header .jn-head-nav").getByRole("button", { name: "Our story", exact: true }).click();
      await expect(p.locator("main#main .kit-page h1")).toBeVisible();
    },
    proof: '.jn-head-nav [aria-current="page"]',
  },
  {
    id: "owner-page-menu",
    query: "pages=on",
    drive: async (p) => {
      await press(p, "shell.nav.open", p.locator("header"));
      await expect(p.getByRole("dialog").getByRole("button", { name: "Our story", exact: true })).toBeVisible();
    },
    proof: "nav[role=dialog]",
    overlay: true,
    looks: [PHONE],
  },
  { id: "owner-page-draft", preset: "owner-page-draft", proof: "#main h1" },

  // ── A customer surface's gate (the demo's `?surface=`): closed, a legal page behind it, sign in, not invited ──
  { id: "gate-closed", preset: "gate-closed", proof: '.jn-gate[data-gate="closed"]', more: [DARK, PHONE_AR] },
  { id: "gate-terms", preset: "gate-terms", proof: '[data-legal-page="terms"]' },
  { id: "gate-sign-in", preset: "gate-sign-in", proof: ".jn-gate-why", more: [PHONE_AR] },
  { id: "gate-not-member", preset: "gate-not-member", proof: '.jn-gate[data-gate="not-member"]' },

  // ── What no page is ──
  {
    id: "not-found",
    drive: async (p) => {
      await cardGo(p, "404");
      await expect(p.locator("#jn-hours")).toHaveCount(0);
    },
    proof: "#main h1",
    more: [PHONE_AR],
  },
];

// ── axe ─────────────────────────────────────────────────────────────────────

/** The usual tags, with the two rules jsdom cannot run switched ON. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

interface Allowed {
  rule: string;
  /** The node's axe target, joined with a space; a pattern matches any part of it. */
  target: RegExp;
  /** Only in these states; every state when absent. */
  states?: string[];
  /** Only in this theme; both when absent. */
  theme?: Theme;
  why: string;
}

/**
 * TODAY'S VIOLATIONS, EACH ONE NAMED. Online Ordering 0.3.4 as it is; A0 fixes nothing.
 * Delete an entry when the app is fixed; never widen one to let a new element through.
 */
const ALLOWED: Allowed[] = [
  // Not a look: the phone menu is a `<nav role="dialog" aria-modal="true">` (Shell.tsx `MobileMenu`), and a nav may not
  // take the dialog role. It is read as a dialog all the same.
  { rule: "aria-allowed-role", target: /^(nav\[role="dialog"\]|\.jn-pmenu)$/, states: ["phone-menu", "owner-page-menu"], why: "the phone menu is a <nav> with role=dialog (Shell.tsx MobileMenu); not a look" },
  // Not a look: the cart drawer is an `<aside role="dialog" aria-modal="true">` (Cart.tsx `CartDrawer`), and an aside may
  // not take the dialog role.
  { rule: "aria-allowed-role", target: /^aside$/, states: ["drawer"], why: "the cart drawer is an <aside> with role=dialog (Cart.tsx CartDrawer); not a look" },
];

/** The two rules this run exists for: each must have looked at something, or the run proves nothing about it. */
const MUST_RUN = ["color-contrast", "target-size"];

function allowed(rule: string, target: string, state: string, theme: Theme): boolean {
  return ALLOWED.some((a) => a.rule === rule && a.target.test(target) && (a.states === undefined || a.states.includes(state)) && (a.theme === undefined || a.theme === theme));
}

/** `VISUAL_AXE_DUMP=<dir>`: every state's violations written there too, to read the list from (never in CI). */
const DUMP = process.env["VISUAL_AXE_DUMP"];

// ── the run ─────────────────────────────────────────────────────────────────

/** One state in one look (in a built-in skin, or the kitchen's own): its screenshot, the order button's locks, axe. */
async function shoot(page: Page, info: TestInfo, state: State, l: Look, name: string, skin?: Skin): Promise<void> {
  const outside: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol !== "data:" && url.protocol !== "blob:" && url.host !== new URL(info.project.use.baseURL!).host) outside.push(r.url());
  });

  await open(page, l, state.preset, skin, state.staff === true, state.query);
  await state.drive?.(page);
  await expect(page.locator(state.proof).first(), `never reached ${state.proof}`).toBeVisible({ timeout: 15_000 });
  await still(page, state.overlay === true ? "here" : (state.at ?? "top"), state.busy === true, state.staff === true);

  const whole = (state.id === "home" || state.id === "owner-theme" || state.id === "reviews") && l.width === 1280;
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: whole });

  // A rules screen (its main marked `jk-rules`) and every dialog carry no slot: only the header and the footer are a look's there.
  expect(await page.locator("main.jk-rules [data-slot], [role=dialog] [data-slot]").count(), "a slot inside a rules screen").toBe(0);

  // Every order button on the screen is the kit's locked one: its class and mark, outside every slot, never the
  // amount, in the kitchen's own face and corners; under a skin, in the skin's accent (the owner's rule).
  const contracts = await page.locator(ORDER).evaluateAll((els) =>
    els.map((e) => {
      const css = getComputedStyle(e);
      return { kit: e.classList.contains("kit-contract"), inSlot: e.closest("[data-slot], [data-kit-slot]") !== null, words: (e.textContent ?? "").trim(), face: css.fontFamily, radius: css.borderTopLeftRadius, off: e.getAttribute("aria-disabled") === "true" };
    }),
  );
  for (const c of contracts) {
    expect(c.kit, `${c.words}: the kit's class`).toBe(true);
    expect(c.inSlot, `${c.words}: inside a slot`).toBe(false);
    expect(contractLabelProblem(c.words), c.words).toBeNull();
    expect(c.face, `${c.words}: the kitchen's own face`).toMatch(/^"?Manrope/);
    expect(["12px", "13px"], `${c.words}: the kitchen's own corners`).toContain(c.radius);
  }
  if (skin !== undefined) {
    const live = page.locator(`${ORDER}:not([aria-disabled="true"])`);
    for (let i = 0; i < (await live.count()); i++) await expect(live.nth(i), "the order button in the skin's accent").toHaveCSS("background-color", SKIN_ACCENT[skin][l.theme]);
  }

  const result = await new AxeBuilder({ page })
    .withTags(TAGS)
    .options({ rules: { "color-contrast": { enabled: true }, "target-size": { enabled: true } } })
    .analyze();
  const nodes = (rules: typeof result.violations) => rules.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, impact: v.impact ?? "?", target: n.target.join(" "), summary: n.failureSummary ?? "" })));
  const found = nodes(result.violations);
  if (DUMP !== undefined) {
    mkdirSync(DUMP, { recursive: true });
    writeFileSync(join(DUMP, `${name}.json`), JSON.stringify(found, null, 1));
  }
  // What axe could not decide (text over a picture, a gradient) is kept for a reader, not failed on.
  await info.attach("axe.json", { body: JSON.stringify({ violations: found, incomplete: nodes(result.incomplete) }, null, 2), contentType: "application/json" });
  expect(result.passes.length, "axe examined nothing").toBeGreaterThan(0);
  const looked = new Set([...result.passes, ...result.violations, ...result.incomplete].map((r) => r.id));
  for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
  expect(
    found.filter((f) => !allowed(f.rule, f.target, state.id, l.theme)).map((f) => `${f.rule} (${f.impact}): ${f.target}`),
    `${name}: axe found violations not in ALLOWED`,
  ).toEqual([]);

  expect(outside, "the page reached outside the static server").toEqual([]);
  expect(errors, "the page threw").toEqual([]);
}

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const l of state.looks ?? [BASE, ...(state.more ?? [])]) {
      const name = `${state.id}--${l.theme}-${String(l.width)}-${l.lang}`;
      test(name, async ({ page }, info) => shoot(page, info, state, l, name));
    }
  });
}

// ── each built-in skin: the reduced table ───────────────────────────────────

/**
 * Each built-in skin (Soft, Poster, Menu Board) over the states where a skin
 * shows: every slot it draws (the home page, open, closed and paused; the
 * menu; the 404; the header and footer over a rules screen), the free screens'
 * own blocks it restyles (the menu's tabs and list), and the rules screens it
 * reaches by its tokens only (a dish, the cart, checkout with the order button
 * in the skin's accent, the order placed and followed, finding an order, the
 * diner's orders, large orders, the gift card, the legal texts). The phone
 * menu at 390 (Soft keeps the theme switch there, CD44) and in Arabic; the
 * order button in German at 390 with the EU parts on. Every shot asserts the
 * skin is worn, the order button's locks and its colour, and axe with contrast
 * and target size on.
 */
const SKIN_TABLE: Record<string, Look[]> = {
  home: [BASE, DARK, PHONE, PHONE_DARK, PHONE_AR],
  "phone-menu": [PHONE, PHONE_AR],
  "closed-tonight": [BASE, PHONE],
  "online-off": [BASE],
  "home-eu": [BASE],
  menu: [BASE, DARK, PHONE, PHONE_AR],
  "menu-eu": [BASE],
  "sheet-bowl": [BASE, PHONE_DARK],
  drawer: [BASE],
  cart: [BASE, PHONE_DARK],
  checkout: [BASE, PHONE_DARK],
  "checkout-eu": [PHONE_DE],
  price: [BASE],
  confirm: [BASE, PHONE_DARK],
  track: [BASE, PHONE_DARK],
  find: [BASE],
  history: [BASE],
  large: [BASE],
  "gift-balance": [BASE],
  "legal-band": [BASE],
  "legal-terms": [BASE, PHONE_DARK],
  "not-found": [BASE],
  // The owner's theme over the skin: held to the skin's grounds, its faces and corners, the announcement on its ground.
  "owner-theme": [BASE, PHONE_DARK],
  // A Landing page inside the skin's header and footer, the nav naming it.
  "owner-page": [BASE],
};

for (const skin of SKINS) {
  test.describe(skin, () => {
    for (const [id, looks] of Object.entries(SKIN_TABLE)) {
      const state = STATES.find((s) => s.id === id)!;
      for (const l of looks) {
        const name = `${skin}-${id}--${l.theme}-${String(l.width)}-${l.lang}`;
        test(name, async ({ page }, info) => shoot(page, info, state, l, name, skin));
      }
    }
  });
}
