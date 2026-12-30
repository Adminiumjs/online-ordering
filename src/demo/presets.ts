/**
 * The States canvases, one address each: `#state=<preset>` opens the demo on
 * the frame the design draws — the clock, the world and the screen set as
 * that frame has them. For looking and for screenshots; the card never uses
 * it. DEMO BUILD ONLY.
 */
import { DEMO_REVIEW_LINK } from "./reviews.ts";
import { demoAdminium } from "../data/demo.ts";
import type { Id } from "../data/wire.ts";
import { instantOf, venueDay, addDays } from "../lib/venueTime.ts";
import { afterClosing, deliveryBoard, fillSlot, moveOn, sellOut } from "./shortcuts.ts";
import { DEMO_SIGN_IN } from "./diner.ts";
import { openSignInLink, useAccount } from "../state/account.ts";
import { applyCard, applyCode, applyReward, type CartLine, lineKey, openSheet, placeOrder, replaceCart, runQuote, setField, setOptIn, setTextsOk, setTo, setToArea, setWay, toggleOption, useDiner } from "../state/diner.ts";
import { UNDO_MS, useRecentMove } from "../kitchen/moves.ts";
import { addressDraftOf, freshPhone, addPhoneLine, setPhone, useKitchen, NO_CARD, loadKitchen, previewConversion } from "../state/kitchen.ts";
import { lawFigures } from "../lib/vat.ts";
import { setLarge, useLarge } from "../state/large.ts";
import { useReorderAsk } from "../state/reorder.ts";
import { askPoints, doPoints, openPoints, usePoints } from "../state/points.ts";
import { openTrack, useTrack } from "../state/track.ts";
import { goDiner, useUi } from "../state/ui.ts";
import { followPlaced } from "../diner/Checkout.tsx";
import { DEMO_CARD } from "./offers.ts";
import { DEMO_LEGAL_TEXTS } from "./legal.ts";
import { openLegal } from "../state/legal.ts";
import { showPreview } from "../app/preview.ts";
import { servePages } from "./pages.ts";
import { setGate } from "../app/gate.ts";
import { readPage, readPageList, usePages } from "../state/pages.ts";

const demo = () => demoAdminium();
const zone = () => demo().world.zone;
const today = () => venueDay(demo().now, zone());
const at = (time: string) => instantOf(venueDay(demo().now, zone()), time, zone());
const dish = (name: string) => demo().world.all("menu_items").find((d) => d["name"] === name)!.id;
const option = (dishName: string, name: string): Id => {
  const groups = demo().world.all("modifier_groups").filter((g) => g["item_id"] === dish(dishName)).map((g) => g.id);
  return demo().world.all("modifiers").find((o) => groups.includes(Number(o["group_id"])) && o["name"] === name)!.id;
};
const numbered = (n: string) => demo().world.all("orders").find((o) => o["number"] === n)!;

async function until(test: () => boolean, ms = 8000): Promise<void> {
  const end = Date.now() + ms;
  while (!test()) {
    if (Date.now() > end) return;
    await new Promise((r) => setTimeout(r, 30));
  }
}

const line = (dishId: Id, options: Id[], qty = 1): CartLine => ({ key: lineKey(dishId, options, ""), dishId, qty, options, note: "" });

/** Kwame's cart: a grain bowl (farro, grilled chicken, avocado) and a brown butter cookie — $21.50 before tax. */
function kwameCart(extra: CartLine[] = []): void {
  replaceCart([line(dish("Signature grain bowl"), [option("Signature grain bowl", "Farro"), option("Signature grain bowl", "Grilled chicken"), option("Signature grain bowl", "Avocado")]), line(dish("Brown butter cookie"), []), ...extra]);
}

function kwame(): void {
  setField("name", "Kwame");
  setField("email", "kwame.b@mail.example");
  setField("phone", "(555) 019-2205");
}

/** Juniper's worked order: two Hot peppers & honey, a Wild mushroom, Charred brussels, a Lemon tart and a Lemonade — $64.50. */
function workedCart(): void {
  replaceCart([line(dish("Hot peppers & honey"), [], 2), line(dish("Wild mushroom"), []), line(dish("Charred brussels"), []), line(dish("Lemon tart"), []), line(dish("Lemonade"), [])]);
}

/** Opens the code field or the gift card field, as a press of its link does. */
async function openOffer(which: "code" | "card"): Promise<void> {
  await until(() => document.getElementById(`jn-offer-${which}-open`) !== null, 3000);
  document.getElementById(`jn-offer-${which}-open`)?.click();
}

async function quoted(): Promise<void> {
  await runQuote();
  await until(() => useDiner.getState().quote?.state !== "busy");
}

/** Kwame places his order and lands on its confirmation. */
async function kwamePlaces(): Promise<void> {
  kwameCart();
  kwame();
  await quoted();
  const placed = await placeOrder("en-US");
  if (placed !== null) await followPlaced(placed);
  await until(() => useTrack.getState().state === "ok");
}

async function signedInAsKwame(): Promise<void> {
  useAccount.setState({ find: { ...useAccount.getState().find, email: "kwame.b@mail.example" } });
  await demo().diner.requestSignIn("kwame.b@mail.example");
  await openSignInLink(DEMO_SIGN_IN.token);
  goDiner("orders");
}

/** Kwame at checkout with a mobile typed: the box for texts shows under it. */
/** Kwame, signed in, with a reward swapped already. */
async function kwameSwapped(): Promise<void> {
  await signedInAsKwame();
  await doPoints({ kind: "swap", reward: usePoints.getState().program!.rewards.find((one) => one.here)!.id });
  usePoints.setState({ done: null });
}

async function textsCheckout(phone: string, tick = false): Promise<void> {
  kwameCart();
  setField("name", "Kwame");
  setField("email", "kwame.b@mail.example");
  setField("phone", phone);
  if (tick) setTextsOk(true);
  await quoted();
  goDiner("checkout");
}

/** An order of today's board made ready a while ago, its diner having asked for a text, and how that text went. */
function readyWithText(number: string, minutesAgo: number, outcome: { status: string; error: string | null; code: string } | null): void {
  const o = numbered(number);
  const when = new Date(demo().now - minutesAgo * 60_000).toISOString();
  demo().world.update("orders", o.id, { status: "ready", texts_ok: true, confirmed_at: o["confirmed_at"] ?? when, preparing_at: o["preparing_at"] ?? when, ready_at: when, ready_by: "Sam" });
  if (outcome !== null) {
    demo().world.insert("messages", { kind: "order-ready-text", status: outcome.status, to_address: null, language: "en-US", order_id: o.id, enquiry_id: null, customer_id: null, due: when, created_at: when, sent_at: outcome.status === "sent" ? when : null, error: outcome.error, text_reason: outcome.code, skip_reason: null, repeat_key: null });
  }
}

const door = { line1: "48 Cedar Street", line2: "2nd floor", postcode: "92501", town: "Riverside", note: "Side door, the bell is broken" };

/** Kwame at checkout, his order brought to Cedar Street. */
async function deliveryCheckout(to: Partial<typeof door> = {}): Promise<void> {
  kwameCart();
  kwame();
  setWay("delivery");
  setTo({ ...door, ...to });
  await quoted();
  goDiner("checkout");
}

/** …placed, and carried as far as the last of `steps`. */
async function deliveryPlaced(steps: ("cooked" | "planned" | "on_way" | "delivered" | "failed")[]): Promise<void> {
  await deliveryCheckout();
  const placed = await placeOrder("en-US");
  if (placed === null) return;
  await followPlaced(placed);
  await until(() => useTrack.getState().state === "ok");
  const id = useTrack.getState().order!.order.id;
  let minute = demo().now;
  for (const step of steps) {
    minute += 7 * 60_000;
    demo().advanceTo(minute);
    if (step === "cooked") for (let i = 0; i < 3; i += 1) moveOn(demo(), id);
    else demo().engine.vanSays(id, step, step === "failed" ? "nobody_there" : null);
  }
  await openTrack(useTrack.getState().token!);
}

const brings = (doorCard = false) => {
  demo().setDeliveries(true);
  if (doorCard) demo().world.update("settings", demo().world.settings().id, { door_card: true, door_way: 3 });
};
/** The kitchen's board with an order to the door in every place. */
let onBoard: ReturnType<typeof deliveryBoard> | null = null;
const boardWithVans = () => {
  brings(true);
  onBoard = deliveryBoard(demo());
};

const sample = { heads: 30, headsText: "30", other: "", notes: "Office party — mostly pizza, a few vegan bowls", name: "Maya Chen", phone: "(555) 010-4471", email: "maya@riverside-studio.example" };

/**
 * A kitchen in Germany: its EU parts on, 7 % VAT. With `vat` "in", set up since 0.3.4 and its prices
 * including VAT; "plus", from before 0.3.4 and still adding tax on top (the kitchen screen asks); "country", no country
 * yet (the EU parts show, and the kitchen screen asks for it).
 */
function euKitchen(vat: "in" | "plus" | "country"): void {
  const w = demo().world;
  const setUp = vat === "in" ? new Date(demo().now).toISOString() : null;
  const row = w.update("settings", w.settings().id, { home_country: vat === "country" ? null : "DE", sells_eu: null, tax_rate: 7, tax_mode: vat === "in" ? "included" : null, set_up_at: setUp, vat_convert: null });
  w.update("settings", w.settings().id, lawFigures(row));
}

/**
 * An owner's theme over the order page (Kitchen settings › Skin): a teal accent with its own dark, a cream page, the
 * featured dishes before the strip and the hours last, a line under the name, round corners and a serif for headings,
 * the announcement with a link to the menu, and the footer's own lines with an Instagram link.
 */
export const OWNER_THEME = {
  tagline: "Bowls and pizza by the station",
  accent: "#0f766e",
  accent_dark: "#5eead4",
  page_bg: "#f7f3ea",
  heading_face: "serif",
  shape: "round",
  home_sections: "hero,featured,strip,sections,findus,hours",
  announcement_text: "Summer bowls are back: every Friday in July.",
  announcement_link: "menu",
  announcement_link_label: "See the menu",
  footer_contact: "112 Junction Ave, Riverside\nhello@juniper.example",
  footer_links: "Instagram https://instagram.com/juniperkitchen",
} as const;

function ownerTheme(): void {
  const w = demo().world;
  w.update("settings", w.settings().id, { ...OWNER_THEME });
}

interface Preset {
  /** The clock, on the kitchen's day. */
  time?: string;
  /** What happens to the world before the page reads it. */
  world?: () => void | Promise<void>;
  /** Kitchen presets open the kitchen. */
  kitchen?: boolean;
  /** The screen, once the page has read. */
  ui?: () => void | Promise<void>;
}

const PRESETS: Record<string, Preset> = {
  // States 1 — Home
  "opens-later": { time: "10:30" },
  "closed-tonight": { time: "21:30" },
  "closed-today": { world: () => void demo().world.insert("closures", { from_date: today(), to_date: today(), reason: "Private event", active: true }) },
  "online-off": { world: () => void demo().world.update("settings", demo().world.settings().id, { online_on: false }) },
  "no-slots": { time: "20:40" },
  "stopped-today": { world: () => { for (let m = 12 * 60; m <= 20 * 60 + 45; m += 15) demo().world.insert("slot_pauses", { slot_at: new Date(at(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`)).toISOString(), active: true, paused_by: "Sam", paused_at: new Date(demo().now).toISOString() }); } },
  loading: { ui: () => useDiner.setState({ load: "busy" }) },
  "load-error": { ui: () => useDiner.setState({ load: "err" }) },
  // States 2 — Menu and Large orders
  menu: { ui: () => goDiner("menu") },
  "menu-loading": { ui: () => { goDiner("menu"); useDiner.setState({ load: "busy" }); } },
  "menu-error": { ui: () => { goDiner("menu"); useDiner.setState({ load: "err" }); } },
  "sheet-bowl": { ui: () => { goDiner("menu"); openSheet(dish("Signature grain bowl")); } },
  "sheet-pizza": {
    ui: () => {
      goDiner("menu");
      openSheet(dish("Build your own pizza"));
      const groups = demo().world.all("modifier_groups").filter((g) => g["item_id"] === dish("Build your own pizza"));
      for (const g of groups) {
        const options = demo().world.all("modifiers").filter((o) => o["group_id"] === g.id);
        const take = g["kind"] === "check" ? Number(g["max"] ?? 1) : 1;
        for (const o of options.slice(0, take)) toggleOption(g.id, o.id);
      }
    },
  },
  "preorder-menu": { time: "21:30", ui: () => goDiner("menu") },
  "menu-empty": {
    world: () => { for (const d of demo().world.all("menu_items").filter((x) => demo().world.get("menu_categories", Number(x["category_id"]))?.["name"] === "Sweets")) demo().world.update("menu_items", d.id, { online: false }); },
    ui: () => {
      const sweets = useDiner.getState().data?.menu.categories.find((c) => c.name === "Sweets");
      goDiner("menu", sweets === undefined ? {} : { category: sweets.id });
    },
  },
  large: { ui: () => goDiner("large") },
  "large-filled": { ui: () => { setLarge({ ...sample, date: addDays(today(), 4) }); goDiner("large"); } },
  "large-error": { ui: () => { setLarge({ ...sample, date: addDays(today(), 4) }); useLarge.setState({ failed: "other" }); goDiner("large"); } },
  "large-sent": { ui: async () => { setLarge({ ...sample, date: addDays(today(), 4) }); goDiner("large"); const { sendEnquiry } = await import("../state/large.ts"); await sendEnquiry("en-US"); } },
  // States 3 — Cart and Checkout
  cart: { ui: async () => { kwameCart(); await quoted(); goDiner("cart"); } },
  // Offers — a code and a gift card at checkout (the worked order: $64.50, Pizza pair −$16.00)
  "offer-code": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await openOffer("code"); } },
  "offer-applied": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await applyCode("LUNCH5"); } },
  "offer-invalid": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await applyCode("WELCOME01"); } },
  "offer-signin": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await applyCode("WELCOME10"); } },
  "offer-min": { ui: async () => { replaceCart([line(dish("Margherita"), []), line(dish("Lemonade"), [])]); kwame(); await quoted(); goDiner("checkout"); await applyCode("LUNCH5"); } },
  "offer-checking": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await openOffer("code"); useDiner.setState({ checking: "code" }); } },
  "offer-changed": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); useDiner.setState({ priceMoved: true, codeError: { kind: "invalid" } }); } },
  "gift-open": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await openOffer("card"); } },
  "gift-applied": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await applyCard(DEMO_CARD.code); } },
  "gift-invalid": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await applyCard("GC-AAAA-BBBB-CCCC"); } },
  "gift-full": { ui: async () => { replaceCart([line(dish("Lemonade"), [], 2)]); kwame(); await quoted(); goDiner("checkout"); await applyCard(DEMO_CARD.code); } },
  "gift-balance": { ui: () => goDiner("giftCard") },
  "offer-placed": { ui: async () => { workedCart(); kwame(); await quoted(); goDiner("checkout"); await applyCode("LUNCH5"); await applyCard(DEMO_CARD.code); const placed = await placeOrder("en-US"); if (placed !== null) await followPlaced(placed); } },
  "offer-cart": { ui: async () => { workedCart(); await quoted(); goDiner("cart"); } },
  drawer: { ui: async () => { kwameCart(); await quoted(); useDiner.setState({ drawer: true }); } },
  // The cart's own quote (asked 250 ms after the cart is set) is waited for, not asked again beside it: a second quote in
  // flight would land after the frame is drawn and take its "checking" away.
  checking: { ui: async () => { kwameCart(); kwame(); goDiner("checkout"); await until(() => useDiner.getState().quote?.state === "ok"); useDiner.setState({ quote: { key: "checking", state: "busy", reply: null } }); } },
  checkout: { ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); } },
  // A kitchen that asks diners for a review, its e-mail set (the one its owner's theme shows): checkout says so beside
  // the e-mail field's section, with the diner's box for this order.
  "checkout-reviews": {
    world: () => void demo().world.update("settings", demo().world.settings().id, { reviews_on: true, email: "hello@juniper.example" }),
    ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); },
  },
  // The kitchen's legal texts: a page of its sample texts, a page not written yet, and the press after the kitchen
  // published again three hours ago (past the two hours a version shown stays good): nothing ordered, the page says so.
  "legal-terms": { ui: () => openLegal("terms") },
  // The kitchen's published reviews, and a review e-mail's page for this morning's #2108 with four stars chosen in the
  // e-mail (the address's path is written first, then its code: the demo's link stands for the e-mail's).
  reviews: { ui: () => goDiner("reviews") },
  "review-link": {
    ui: () => {
      goDiner("review");
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#${DEMO_REVIEW_LINK}2108&star=4`);
    },
  },
  // The same page where the kitchen publishes at once and holds flagged ones: it promises the review goes up now.
  "review-link-now": {
    world: () => void demo().world.update("settings", demo().world.settings().id, { reviews_publish: "hold", reviews_publish_asked: new Date(demo().now).toISOString() }),
    ui: () => {
      goDiner("review");
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#${DEMO_REVIEW_LINK}2108&star=4`);
    },
  },
  "legal-notice": { ui: () => openLegal("legal-notice") },
  "legal-missing": { world: () => demo().diner.legalTexts.publish({ terms: DEMO_LEGAL_TEXTS.terms }), ui: () => openLegal("privacy") },
  "terms-moved": {
    ui: async () => {
      kwameCart();
      kwame();
      await quoted();
      goDiner("checkout");
      demo().diner.legalTexts.publish(undefined, 3 * 60 * 60_000);
      await placeOrder("en-US");
    },
  },
  placing: { ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); useDiner.setState({ placing: true }); } },
  price: { ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); useDiner.setState({ priceChanged: { lines: [{ name: "Signature grain bowl", from: 18, to: 18.5 }], total: 23.82, totalText: "23.82" } }); } },
  "slot-filled": {
    world: () => fillSlot(demo(), "12:15"),
    ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); useDiner.setState({ slotNotice: { time: "12:15", day: today(), reason: "full" }, pick: null }); },
  },
  "sold-out": {
    world: () => sellOut(demo()),
    ui: async () => {
      kwameCart([line(dish("Wild mushroom"), [])]);
      kwame();
      await quoted();
      goDiner("checkout");
      useDiner.setState({ soldOut: { dishId: dish("Wild mushroom"), short: false, left: null, day: today() } });
    },
  },
  stopped: { ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); useDiner.setState({ placeError: "stopped" }); } },
  "too-many": { ui: async () => { replaceCart([line(dish("Margherita"), [], 13)]); kwame(); await quoted(); goDiner("checkout"); useDiner.setState({ placeError: "toomany" }); } },
  offline: { ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); useDiner.setState({ placeError: "offline" }); } },
  // The law in force: a German kitchen's order page and its manager's cards.
  "menu-eu": { world: () => euKitchen("in"), ui: () => goDiner("menu") },
  "checkout-eu": { world: () => euKitchen("in"), ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); } },
  "checkout-eu-plus": { world: () => euKitchen("plus"), ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); } },
  "price-eu": { world: () => euKitchen("in"), ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); useDiner.setState({ priceChanged: { lines: [{ name: "Signature grain bowl", from: 18, to: 18.5 }], total: 22, totalText: "22.00" } }); } },
  "k-law-country": { kitchen: true, world: () => euKitchen("country") },
  "k-law-vat": { kitchen: true, world: () => euKitchen("plus") },
  "k-law-convert": { kitchen: true, world: () => euKitchen("plus"), ui: async () => { await previewConversion(); } },
  // To the door: Deliveries is there and delivery is on (cash at the door).
  "home-delivery": { world: () => brings() },
  "cart-delivery": { world: () => brings(), ui: async () => { await deliveryCheckout(); goDiner("cart"); } },
  "checkout-delivery": { world: () => brings(), ui: () => deliveryCheckout() },
  "checkout-delivery-empty": { world: () => brings(), ui: async () => { kwameCart(); kwame(); setWay("delivery"); await quoted(); goDiner("checkout"); } },
  "checkout-delivery-outside": { world: () => brings(), ui: () => deliveryCheckout({ postcode: "90210" }) },
  "checkout-delivery-least": { world: () => brings(), ui: async () => { await deliveryCheckout({ postcode: "92504" }); } },
  "checkout-delivery-named": {
    world: () => { brings(); for (const row of demo().world.all("delivery_areas")) demo().world.update("delivery_areas", row.id, { postcodes: null }); },
    ui: async () => { await deliveryCheckout(); setToArea(demo().world.all("delivery_areas")[0]!.id); await quoted(); },
  },
  "confirm-delivery": { world: () => brings(), ui: () => deliveryPlaced([]) },
  "track-delivery": { world: () => brings(), ui: async () => { await deliveryPlaced(["cooked", "planned"]); useTrack.setState({ first: false }); } },
  "track-on-way": { world: () => brings(), ui: async () => { await deliveryPlaced(["cooked", "planned", "on_way"]); useTrack.setState({ first: false }); } },
  "track-delivered": { world: () => brings(), ui: async () => { await deliveryPlaced(["cooked", "planned", "on_way", "delivered"]); useTrack.setState({ first: false }); } },
  "track-not-delivered": { world: () => brings(), ui: async () => { await deliveryPlaced(["cooked", "planned", "on_way", "failed"]); useTrack.setState({ first: false }); } },
  // …and in the kitchen: the board, a ticket, the hand-over, an address put right, the shelf, a phone order, the settings.
  "k-delivery": { kitchen: true, world: boardWithVans },
  "k-delivery-ticket": { kitchen: true, world: boardWithVans, ui: () => useKitchen.setState({ ticket: onBoard!.placed.id }) },
  "k-delivery-road": { kitchen: true, world: boardWithVans, ui: () => useKitchen.setState({ ticket: onBoard!.failed.id }) },
  "k-delivery-handoff": { kitchen: true, world: boardWithVans, ui: () => useKitchen.setState({ handoff: { id: onBoard!.there.id, paid: null, busy: false, card: NO_CARD } }) },
  "k-delivery-not": { kitchen: true, world: boardWithVans, ui: () => useKitchen.setState({ askNotDelivered: onBoard!.failed.id }) },
  "k-delivery-address": { kitchen: true, world: boardWithVans, ui: () => useKitchen.setState({ ticket: onBoard!.placed.id, addressDraft: addressDraftOf(demo().world.get("orders", onBoard!.placed.id)!) }) },
  // What looks wrong with one: no postcode, and handed over after the kitchen had taken it back or cancelled it.
  "k-delivery-warned": {
    kitchen: true,
    world: () => {
      boardWithVans();
      const { world, engine } = demo();
      world.update("orders", onBoard!.placed.id, { postcode: null });
      for (const row of [onBoard!.cooking, onBoard!.way]) world.update("orders", row.id, { delivery_stage: 4, delivery_state: "delivered", delivery_ended_at: new Date(engine.now).toISOString() });
      world.update("orders", onBoard!.way.id, { status: "cancelled", cancel_code: "other", cancel_note: "The road is closed", cancelled_at: new Date(engine.now).toISOString() });
    },
  },
  "k-delivery-cancelled": { kitchen: true, world: () => PRESETS["k-delivery-warned"]!.world!(), ui: () => useKitchen.setState({ ticket: onBoard!.way.id }) },
  "k-delivery-shelf": { kitchen: true, world: boardWithVans, ui: () => useKitchen.setState({ tab: "shelf" }) },
  "k-delivery-hours": { kitchen: true, world: () => brings(), ui: () => useKitchen.setState({ tab: "hours" }) },
  "k-delivery-phone": {
    kitchen: true,
    world: () => brings(),
    ui: () => {
      useKitchen.setState({ phone: freshPhone() });
      addPhoneLine(dish("Margherita"), [], 2);
      addPhoneLine(dish("Lemonade"), [], 1);
      setPhone({ way: "delivery", line1: "9 Summit Road", postcode: "92504", town: "Riverside", time: "12:30", name: "Dana R.", phone: "(555) 017-4410" });
    },
  },
  // States 4 — Track and Find
  confirm: { ui: kwamePlaces },
  track: { ui: async () => { await kwamePlaces(); useTrack.setState({ first: false }); } },
  "track-kitchen": {
    ui: async () => {
      await kwamePlaces();
      const id = useTrack.getState().order!.order.id;
      moveOn(demo(), id);
      demo().advanceTo(at("11:45"));
      moveOn(demo(), id);
      demo().advanceTo(at("11:52"));
      await openTrack(useTrack.getState().token!);
    },
  },
  "track-cancel": { ui: async () => { await kwamePlaces(); useTrack.setState({ first: false, cancelAsk: true }); } },
  "track-cancelled": {
    ui: async () => {
      await kwamePlaces();
      demo().advanceTo(at("11:52"));
      await demo().kitchen.cancel(useTrack.getState().order!.order.id, "placed", "ran_out", "Signature grain bowl", null);
      await openTrack(useTrack.getState().token!);
    },
  },
  "track-noshow": {
    ui: async () => {
      await kwamePlaces();
      const id = useTrack.getState().order!.order.id;
      for (let i = 0; i < 3; i += 1) moveOn(demo(), id);
      demo().advanceTo(at("21:05"));
      await openTrack(useTrack.getState().token!);
    },
  },
  "track-expired": { ui: () => { useTrack.setState({ state: "expired", first: false }); goDiner("track"); } },
  find: { ui: () => goDiner("find") },
  "find-sent": { ui: () => { useAccount.setState({ find: { ...useAccount.getState().find, email: "kwame.b@mail.example", step: "sent", sentAt: Date.now(), sends: 1, codeOpen: true } }); goDiner("find"); } },
  // States 5 — Order again
  "history-out": { ui: () => goDiner("orders") },
  history: { ui: signedInAsKwame },
  "history-replace": {
    ui: async () => {
      await signedInAsKwame();
      replaceCart([line(dish("Margherita"), [])]);
      const past = useAccount.getState().orders?.find((o) => o.order["status"] === "picked_up");
      if (past !== undefined) useReorderAsk.setState({ order: past });
    },
  },
  "history-delete": {
    ui: async () => {
      await signedInAsKwame();
      const person = useAccount.getState().person;
      if (person !== null) useAccount.setState({ person: { ...person, at: new Date(demo().now - 20 * 60_000).toISOString() } });
      useAccount.setState({ deleteAsk: true });
    },
  },
  "history-empty": { ui: () => { useAccount.setState({ person: { email: "new.diner@mail.example", name: null, at: new Date(demo().now).toISOString() }, orders: [] }); goDiner("orders"); } },
  // Points on Order again and at checkout: Kwame is a member, 286 points
  "points-entries": { ui: async () => { await signedInAsKwame(); openPoints("entries"); } },
  "points-swap": { ui: async () => { await signedInAsKwame(); askPoints({ kind: "swap", reward: usePoints.getState().program!.rewards.find((one) => one.here)!, use: false }); } },
  "points-held": { ui: kwameSwapped },
  "points-undo": { ui: async () => { await kwameSwapped(); askPoints({ kind: "undo", held: usePoints.getState().mine!.held[0]! }); } },
  "points-terms": { ui: async () => { await signedInAsKwame(); openPoints("terms"); } },
  "points-leave": { ui: async () => { await signedInAsKwame(); askPoints({ kind: "leave" }); } },
  "points-join": { ui: async () => { await signedInAsKwame(); await doPoints({ kind: "leave" }); usePoints.setState({ done: null }); } },
  "checkout-points": { ui: async () => { await signedInAsKwame(); workedCart(); kwame(); await quoted(); goDiner("checkout"); } },
  "checkout-reward": { ui: async () => { await kwameSwapped(); workedCart(); kwame(); await quoted(); goDiner("checkout"); await applyReward(usePoints.getState().mine!.held[0]!); } },
  // Juniper Kitchen Texts — the box for texts at checkout, under the mobile field
  "j01-no-number": { ui: () => textsCheckout("") },
  "j02-number": { ui: () => textsCheckout("(555) 019-2205") },
  "j03-ticked": { ui: () => textsCheckout("(555) 019-2205", true) },
  "j04-newsletter": { ui: async () => { await textsCheckout("(555) 019-2205"); setOptIn(true); } },
  "j05-china": { ui: () => textsCheckout("+86 138 0013 8000") },
  "j06-unreadable": { ui: () => textsCheckout("018 224", true) },
  // …and on the board: the wait for the Undo, then how each text went
  "j07-held": {
    kitchen: true,
    ui: async () => {
      const id = numbered("2114").id;
      await demo().kitchen.move(id, "preparing", "ready");
      useRecentMove.setState({ id, from: "preparing", to: "ready", until: Date.now() + UNDO_MS });
      await loadKitchen();
    },
  },
  "j10-results": {
    kitchen: true,
    world: () => {
      readyWithText("2114", 2, { status: "sent", error: null, code: "sent" });
      readyWithText("2115", 3, { status: "skipped", error: "No mobile number on file", code: "no-number" });
      readyWithText("2116", 4, { status: "skipped", error: "Not sent: this person replied STOP", code: "stopped" });
      readyWithText("2117", 5, { status: "skipped", error: "Not sent: the daily text limit is reached", code: "daily-limit" });
      readyWithText("2113", 6, { status: "sent", error: "Unknown: check with the provider before resending", code: "unknown" });
    },
  },
  // The owner's theme over the order page: the home page, a rules screen under the announcement, a skin preview's tab.
  "owner-theme": { world: ownerTheme },
  "owner-theme-rules": { world: ownerTheme, ui: async () => { kwameCart(); kwame(); await quoted(); goDiner("checkout"); } },
  "skin-preview": {
    ui: () => showPreview({ accent: "#0f766e", announcement_text: "New on the menu: the summer bowl.", announcement_link: "menu", announcement_link_label: "See the menu" }, { makeLive: () => Promise.resolve(true), close: () => undefined }),
  },
  // The kitchen's Landing pages (the demo's `?pages=on`): "Our story" live inside the order page, "Catering" a draft.
  "owner-page": { world: () => servePages(), ui: () => ownerPage("our-story") },
  "owner-page-draft": { world: () => servePages(), ui: () => ownerPage("catering") },
  // A customer surface's gate (the demo's `?surface=closed|sign-in|invited`): switched off, a legal page open behind it,
  // for signed-in diners (the sign-in says why), for invited diners with someone else signed in.
  "gate-closed": { ui: () => { setGate("closed"); goDiner("home"); } },
  "gate-terms": { ui: () => { setGate("closed"); openLegal("terms"); } },
  "gate-sign-in": { ui: () => { setGate("sign-in"); goDiner("home"); } },
  "gate-not-member": { ui: async () => { await signedInAsKwame(); setGate("not-member"); goDiner("home"); } },
  // The kitchen's Skin tab: a manager's pane, and what a cook is told.
  "k-skin": { kitchen: true, ui: () => useKitchen.setState({ tab: "skin" }) },
  "k-skin-owner": { kitchen: true, world: ownerTheme, ui: () => useKitchen.setState({ tab: "skin" }) },
  "k-skin-cook": { kitchen: true, world: () => void demo().kitchen.person.roles.splice(0, demo().kitchen.person.roles.length, "kitchen"), ui: () => useKitchen.setState({ tab: "skin" }) },
  // States 6 — the kitchen board
  "k-board": { kitchen: true },
  "k-1150": { time: "11:50", kitchen: true },
  "k-reconnecting": { kitchen: true, ui: () => demo().kitchen.setLive("reconnecting") },
  "k-ticket": { kitchen: true, ui: () => useKitchen.setState({ ticket: numbered("2114").id }) },
  "k-cancel": { kitchen: true, ui: () => useKitchen.setState({ ticket: numbered("2116").id, cancel: { id: numbered("2116").id, reason: "ran_out", dish: "Wild mushroom", dishId: dish("Wild mushroom"), note: "", markSold: true, busy: false } }) },
  "k-handoff": { kitchen: true, ui: () => useKitchen.setState({ handoff: { id: numbered("2113").id, paid: "card", busy: false, card: NO_CARD } }) },
  // Offers — the hand-over of an order a gift card paid part of, and another card at the counter
  "k-handoff-gift": { kitchen: true, ui: async () => { await demo().kitchen.cardUse(numbered("2113").id, DEMO_CARD.code, "preset-card"); await loadKitchen(); useKitchen.setState({ handoff: { id: numbered("2113").id, paid: null, busy: false, card: NO_CARD } }); } },
  "k-handoff-gift-another": { kitchen: true, ui: async () => { useKitchen.setState({ handoff: { id: numbered("2113").id, paid: "gift", busy: false, card: { ...NO_CARD, draft: DEMO_CARD.code } } }); } },
  "k-tomorrow": { kitchen: true, ui: () => useKitchen.setState({ tomorrow: true }) },
  "k-arrival": { kitchen: true, ui: async () => { const { arrive } = await import("./shortcuts.ts"); arrive(demo()); } },
  // States 7 — kitchen setup
  "k-slots": { kitchen: true, ui: () => useKitchen.setState({ tab: "slots" }) },
  "k-shelf": { kitchen: true, ui: () => useKitchen.setState({ tab: "shelf" }) },
  "k-menu": {
    kitchen: true,
    world: () => void demo().world.update("modifiers", option("Signature grain bowl", "Grilled chicken"), { available: false }),
    ui: () => useKitchen.setState({ tab: "menu", menuOpen: { [String(dish("Signature grain bowl"))]: true } }),
  },
  "k-hours": { kitchen: true, ui: () => useKitchen.setState({ tab: "hours" }) },
  // The Reviews tab: the one-time note on how reviews go out, the waiting reviews (one with the filter's advice), the
  // switches and the three ways below (asking still off and each review checked first, as every kitchen starts).
  "k-reviews": { kitchen: true, ui: () => useKitchen.setState({ tab: "reviews" }) },
  // The same where the kitchen publishes at once and holds flagged ones, the note answered: a review held, and why.
  "k-reviews-hold": {
    kitchen: true,
    world: () => void demo().world.update("settings", demo().world.settings().id, { reviews_publish: "hold", reviews_publish_asked: new Date(demo().now).toISOString() }),
    ui: () => useKitchen.setState({ tab: "reviews" }),
  },
  "k-holiday": { kitchen: true, world: () => void demo().world.insert("closures", { from_date: "2026-09-07", to_date: "2026-09-07", reason: "Labor Day", active: true }), ui: () => useKitchen.setState({ tab: "hours" }) },
  "k-closure-warn": { kitchen: true, ui: () => { const tomorrow = addDays(today(), 1); useKitchen.setState({ tab: "hours", closureDraft: { from: tomorrow, to: tomorrow, reason: "Staff day" } }); } },
  "k-phone": {
    kitchen: true,
    ui: () => {
      useKitchen.setState({ phone: freshPhone() });
      addPhoneLine(dish("Signature grain bowl"), [option("Signature grain bowl", "Farro"), option("Signature grain bowl", "Grilled chicken")], 1);
      addPhoneLine(dish("Margherita"), [], 1);
      addPhoneLine(dish("Lemonade"), [], 1);
      setPhone({ time: "12:30", name: "Dana R.", phone: "(555) 017-4410" });
    },
  },
  "k-phone-options": { kitchen: true, ui: () => { useKitchen.setState({ phone: freshPhone() }); setPhone({ sheet: { dishId: dish("Signature grain bowl"), options: [option("Signature grain bowl", "Farro")], qty: 1 } }); } },
  "k-after-closing": { kitchen: true, world: () => afterClosing(demo()) },
};

export const PRESET_NAMES = Object.keys(PRESETS);

/** One of the kitchen's pages at its address, once the list and the page are read. */
async function ownerPage(address: string): Promise<void> {
  await readPageList();
  goDiner("page", { page: address });
  await readPage(address);
  await until(() => usePages.getState().read[address] !== undefined);
}

/** The website demo's `?surface=`: the order page behind a customer surface's gate, as its preset draws it. */
const SURFACE_PRESETS: Readonly<Record<string, string>> = { closed: "gate-closed", "sign-in": "gate-sign-in", invited: "gate-not-member" };

export function presetFromSurface(): string | null {
  const asked = new URLSearchParams(window.location.search).get("surface");
  return asked !== null && Object.hasOwn(SURFACE_PRESETS, asked) ? SURFACE_PRESETS[asked]! : null;
}

/** The preset the address names, if it is one. */
export function presetFromHash(): string | null {
  const match = /^#state=([\w-]+)$/.exec(window.location.hash);
  return match !== null && match[1]! in PRESETS ? match[1]! : null;
}

/** The world as the preset's frame has it, before the page reads anything. */
export async function prepareWorld(name: string): Promise<void> {
  const preset = PRESETS[name]!;
  if (preset.time !== undefined) {
    const when = at(preset.time);
    if (when < demo().now) demo().world.now = when;
    else demo().advanceTo(when);
  }
  await preset.world?.();
  if (preset.kitchen === true) useUi.setState({ persona: "kitchen" });
}

/** The screen as the preset's frame has it, once the page has read. */
export async function prepareScreen(name: string): Promise<void> {
  const preset = PRESETS[name]!;
  if (preset.kitchen === true) await until(() => useKitchen.getState().load === "ok");
  else await until(() => useDiner.getState().load === "ok");
  await preset.ui?.();
  document.documentElement.dataset["preset"] = name;
}
