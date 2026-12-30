/**
 * The kitchen's emails, one template per outbox kind, in the languages the
 * app ships.
 *
 * Each email's words are a small record of sentences (`Words`), and the layout
 * that holds them is written once below, so a translation is only the words —
 * nobody re-builds a block list per language, and no language can lose a block
 * the others have.
 *
 * `{{…}}` are the outbox's variables, filled by Adminium when it sends:
 * `order.*` and `enquiry.*` through the message's links (`order.legal.*` the
 * legal texts of the version the order was placed under); `practice.*` the
 * kitchen's settings row; `legal.business.*` the business Adminium keeps for
 * this install (Studio's, else the kitchen's own settings, never another
 * install's); `recipient.first_name` the diner; `appName` the
 * kitchen's name; `manage_url` the diner's order page. A time reads in the
 * diner's language and the kitchen's clock (`.time`, `.day_month`,
 * `.relative_day`); money in the connection's currency; a rate, a count and
 * a choice in the diner's language too (`.percent`, `.number`, `.label`).
 *
 * Only the online confirmation carries the order's own link: a code is sent
 * only to the person it opens the order for, and the ready, cancelled and
 * receipt emails have no need of it.
 *
 * A payment made online reads "Paid online" and its amount, never a card's
 * brand or digits (the pay page took them, and keeps them); money given back
 * of it "goes back to the card or PayPal account you paid with".
 */
import { legalEmailIntro, legalEmailParts, versionSource } from "@adminiumjs/legal-kit/manifest";

import { GUARANTEE } from "../legal/texts.ts";
import type { Tag } from "./labels.ts";
import { DELIVERY_WORDS, type DeliveryKind } from "./emails-delivery.ts";
import type { Kind } from "./outbox.ts";
import { EMAIL_TRANSLATIONS } from "./emails-i18n.ts";

/** One email's sentences. */
export interface Words {
  name: string;
  subject: string;
  preheader: string;
  heading?: string;
  paras: string[];
  button?: string;
}

/** Every kind but those of an order that is brought, which are made from these and a few words of their own (`everyMail`). */
export type EmailWords = Record<Exclude<Kind, DeliveryKind>, Words> & {
  /** "Pay at pickup, cash or card." */
  payAtPickup: string;
  subtotal: string;
  tax: string;
  total: string;
  /** "Incl. VAT", beside its rate, under the total of an order whose prices include VAT: the VAT inside it, never added on top. */
  vatIncluded: string;
  /** "To pay at pickup", beside what is left once reductions and gift cards are taken off. */
  toPay: string;
  /** One gift card's payment, by the last four of its code. */
  giftCardRow: string;
  /** In place of "Pay at pickup" when a gift card paid it all. */
  prepaidBox: string;
  /** In place of "Pay at pickup" when it was paid online: "Paid online · $23.27". */
  paidBox: string;
  /** What was paid online, as a row beside a gift card's. */
  onlineRow: string;
  /** The footer of an email about an order, and of one about an enquiry. */
  orderFoot: string;
  enquiryFoot: string;
  /** The review e-mails' own lines: under the stars, the button, the stop link, and the footer. */
  review: ReviewLines;
};

/** What the two review e-mails say beside their own heading and words. */
export interface ReviewLines {
  /** "Tap a star to open the review page." */
  starsHint: string;
  button: string;
  /** "We publish good and bad reviews alike.": only while the order page shows reviews. */
  alike: string;
  /** Adminium's stop link, and the line under it. */
  stop: string;
  stopNote: string;
  /** In their place where no stop link could be made: a way to say no all the same. */
  noStop: string;
  /** The footer: the kitchen's postal address and why the e-mail came. */
  foot: string;
}

const NOTHING_CHARGED = "Nothing was charged — you pay at pickup, and nothing was picked up.";
const MONEY_BACK = "The {{order.online_taken.money}} you paid online goes back to the card or PayPal account you paid with. We'll email you when it's on its way.";
const CALL_US = "Call us on {{practice.phone}} if you'd like to order again.";

export const EMAIL_EN: EmailWords = {
  payAtPickup: "Pay at pickup, cash or card.",
  subtotal: "Subtotal",
  tax: "Tax",
  total: "Total",
  vatIncluded: "Incl. VAT",
  toPay: "To pay at pickup",
  giftCardRow: "Gift card ending {{row.card_last4}}",
  prepaidBox: "Paid by gift card. Nothing to pay at the counter.",
  paidBox: "Paid online · {{order.online_taken.money}}",
  onlineRow: "Paid online",
  orderFoot: "{{appName}} · {{legal.business.address|}} · {{legal.business.phone|}}. You're getting this because you ordered from us.",
  enquiryFoot: "{{appName}} · {{legal.business.address|}} · {{legal.business.phone|}}. You're getting this because you sent us a large-order enquiry.",
  review: {
    starsHint: "Tap a star to open the review page.",
    button: "Write a review",
    alike: "We publish good and bad reviews alike.",
    stop: "Stop review requests",
    stopNote: "One click. You don't need to sign in.",
    noStop: "Don't want these? Write to {{legal.business.email}} and we won't ask again.",
    foot: "{{appName}} · {{legal.business.address|}} · {{legal.business.phone|}}. You're getting this because you ordered from us. We ask once, with one reminder.",
  },
  "order-confirmation": {
    name: "Order confirmation",
    subject: "Your order #{{order.number}} is in",
    preheader: "Pickup {{order.pickup_at.relative_day}} at {{order.pickup_at.time}} · {{order.to_pay.money}} to pay at pickup",
    heading: "Thanks, {{recipient.first_name}}.",
    paras: ["We've got your order #{{order.number}} for {{order.pickup_at.relative_day}}, {{order.pickup_at.day_month}} at {{order.pickup_at.time}}."],
    button: "Follow your order",
  },
  "order-confirmation-phone": {
    name: "Order confirmation (phone)",
    subject: "Your order #{{order.number}} is in",
    preheader: "Pickup {{order.pickup_at.relative_day}} at {{order.pickup_at.time}} · {{order.to_pay.money}} to pay at pickup",
    heading: "Thanks, {{recipient.first_name}}.",
    paras: [
      "Here is the order you placed by phone: #{{order.number}} for {{order.pickup_at.relative_day}}, {{order.pickup_at.day_month}} at {{order.pickup_at.time}}.",
      "Call us on {{practice.phone}} if anything changes.",
    ],
  },
  "order-ready": {
    name: "Order ready",
    subject: "#{{order.number}} is on the shelf",
    preheader: "On the shelf now · {{order.to_pay.money}} to pay",
    heading: "#{{order.number}} is ready.",
    paras: ["Come on in — it's waiting for you, filed by number.", "{{practice.directions}}", "You'll pay {{order.to_pay.money}} at the counter."],
  },
  "order-cancelled-ran-out": {
    name: "Cancelled: something ran out",
    subject: "We had to cancel #{{order.number}}",
    preheader: "Nothing was charged",
    heading: "Sorry, {{recipient.first_name}}.",
    paras: ["Something ran out: {{order.cancel_dish}}.", NOTHING_CHARGED, CALL_US],
  },
  "order-cancelled-too-busy": {
    name: "Cancelled: the kitchen was too busy",
    subject: "We had to cancel #{{order.number}}",
    preheader: "Nothing was charged",
    heading: "Sorry, {{recipient.first_name}}.",
    paras: ["The kitchen is too busy to make it in time.", NOTHING_CHARGED, CALL_US],
  },
  "order-cancelled-customer-asked": {
    name: "Cancelled: as the customer asked",
    subject: "We've cancelled #{{order.number}}",
    preheader: "Nothing was charged",
    paras: ["As you asked, we've cancelled #{{order.number}}.", NOTHING_CHARGED, CALL_US],
  },
  "order-cancelled-closed": {
    name: "Cancelled: not ready by closing",
    subject: "We had to cancel #{{order.number}}",
    preheader: "Nothing was charged",
    heading: "Sorry, {{recipient.first_name}}.",
    paras: ["We closed before your order was ready, so we've cancelled it.", NOTHING_CHARGED, CALL_US],
  },
  "order-cancelled-other": {
    name: "Cancelled: another reason",
    subject: "We had to cancel #{{order.number}}",
    preheader: "Nothing was charged",
    heading: "Sorry, {{recipient.first_name}}.",
    paras: ["{{order.cancel_note}}", NOTHING_CHARGED, CALL_US],
  },
  "order-cancelled-by-you": {
    name: "Cancelled by the customer",
    subject: "You cancelled #{{order.number}}",
    preheader: "Nothing was charged",
    paras: [
      "You cancelled #{{order.number}} at {{order.cancelled_at.time}}. Nothing was charged.",
      "If you didn't cancel it, call us on {{practice.phone}}.",
    ],
  },
  "order-receipt": {
    name: "Receipt",
    subject: "Your receipt from {{appName}}",
    preheader: "#{{order.number}} · {{order.charged.money}}",
    heading: "Thanks for picking up #{{order.number}}.",
    paras: ["Your receipt is attached: {{order.charged.money}}.", "Paid by: {{order.paid_method.label}}"],
  },
  "order-confirmation-prepaid": {
    name: "Order confirmation (paid by gift card)",
    subject: "Your order #{{order.number}} is in",
    preheader: "Pickup {{order.pickup_at.relative_day}} at {{order.pickup_at.time}} · paid by gift card",
    heading: "Thanks, {{recipient.first_name}}.",
    paras: ["We've got your order #{{order.number}} for {{order.pickup_at.relative_day}}, {{order.pickup_at.day_month}} at {{order.pickup_at.time}}."],
    button: "Follow your order",
  },
  "order-ready-prepaid": {
    name: "Order ready (paid by gift card)",
    subject: "#{{order.number}} is on the shelf",
    preheader: "On the shelf now · nothing to pay",
    heading: "#{{order.number}} is ready.",
    paras: ["Come on in — it's waiting for you, filed by number.", "{{practice.directions}}", "It's paid by gift card: nothing to pay at the counter."],
  },
  "card-money-returned": {
    name: "Gift card money returned",
    subject: "Your gift card got its money back",
    preheader: "#{{order.number}} · {{order.card_paid.money}} back on your gift card",
    paras: ["{{order.card_paid.money}} went back to your gift card for order #{{order.number}}."],
  },
  "card-money-kept": {
    name: "Gift card money kept",
    subject: "About your order #{{order.number}}",
    preheader: "#{{order.number}} was not collected",
    paras: ["Your gift card paid {{order.card_paid.money}} for order #{{order.number}}, which was not collected.", "Ask at the counter, or call us on {{practice.phone}}."],
  },
  "order-confirmation-paid": {
    name: "Order confirmation (paid online)",
    subject: "Your order #{{order.number}} is in",
    preheader: "Pickup {{order.pickup_at.relative_day}} at {{order.pickup_at.time}} · paid online",
    heading: "Thanks, {{recipient.first_name}}.",
    paras: ["We've got your order #{{order.number}} for {{order.pickup_at.relative_day}}, {{order.pickup_at.day_month}} at {{order.pickup_at.time}}."],
    button: "Follow your order",
  },
  "order-ready-paid": {
    name: "Order ready (paid online)",
    subject: "#{{order.number}} is on the shelf",
    preheader: "On the shelf now · nothing to pay",
    heading: "#{{order.number}} is ready.",
    paras: ["Come on in — it's waiting for you, filed by number.", "{{practice.directions}}", "Paid online · Nothing to pay at the counter."],
  },
  "order-cancelled-paid": {
    name: "Cancelled after paying online",
    subject: "We had to cancel #{{order.number}}",
    preheader: "{{order.online_taken.money}} goes back to you",
    heading: "Sorry, {{recipient.first_name}}.",
    paras: ["Why: {{order.cancel_code.label}}.", MONEY_BACK, CALL_US],
  },
  "order-cancelled-paid-by-you": {
    name: "Cancelled by the customer after paying online",
    subject: "You cancelled #{{order.number}}",
    preheader: "{{order.online_taken.money}} goes back to you",
    paras: ["You cancelled #{{order.number}} at {{order.cancelled_at.time}}.", MONEY_BACK, "If you didn't cancel it, call us on {{practice.phone}}."],
  },
  "order-refunded": {
    name: "Money paid online refunded",
    subject: "A refund for #{{order.number}}",
    preheader: "{{order.online_refunded.money}} on its way back",
    paras: [
      "{{order.online_refunded.money}} of order #{{order.number}} is on its way back to the card or PayPal account you paid with.",
      "It can take a few days to show.",
    ],
  },
  "review-request": {
    name: "Review request",
    subject: "How was your order from {{appName}}?",
    preheader: "Tap a star and tell us how it was.",
    heading: "How was it, {{recipient.first_name}}?",
    paras: ["You had order #{{order.number}} on {{order.picked_up_at.day_month}}. Tell other diners how it was: it takes a minute."],
  },
  "review-reminder": {
    name: "Review reminder",
    subject: "One last question about your order from {{appName}}",
    preheader: "Just this once more, then we won't ask about this order again.",
    heading: "How was it, {{recipient.first_name}}?",
    paras: ["Just this once more, then we won't ask about this order again."],
  },
  "enquiry-received": {
    name: "Large order enquiry received",
    subject: "We got your enquiry, {{enquiry.ref}}",
    preheader: "{{enquiry.ref}} · {{enquiry.heads.number}} people",
    heading: "{{enquiry.heads.number}} people on {{enquiry.wanted_on}}.",
    paras: [
      "Your reference is {{enquiry.ref}}.",
      "Someone from the kitchen will call you to talk it through — the same day if we're open, or soon after we open.",
    ],
  },
};

type Block = { block: string; id: string; data: Record<string, unknown>; showWhen?: { var: string }; otherwise?: string };
const para = (id: string, ...paras: string[]): Block => ({ block: "email.text", id, data: { paras } });

/** An order's lines, each with its options gathered into one line. */
const LINES: Block = {
  block: "email.rows",
  id: "lines",
  data: {
    from: { link: "order", table: "order_items", via: "order_id", orderBy: "position", limit: 50 },
    joins: { options: { table: "order_item_modifiers", via: "order_item_id", column: "name", orderBy: "id", separator: ", " } },
    row: { title: "{{row.name}} × {{row.qty}}", meta: "{{row.options}}", amount: "{{row.line_total}}", note: "{{row.note}}" },
  },
};

/**
 * What codes and offers took off, one line each, as Offers & gift cards
 * recorded them for this order. With the add-on away, or nothing taken off,
 * the list is empty and the block is left out.
 */
const REDUCTIONS: Block = {
  block: "email.rows",
  id: "reductions",
  data: {
    from: { link: "order", addOn: "offers", table: "applied", match: { table: "source_table", row: "source_row" }, orderBy: "id", limit: 20 },
    row: { title: "{{row.name}}", amount: "−{{row.amount}}" },
  },
};

/** What each gift card paid, by the last four of its code. */
const cardPayments = (all: EmailWords): Block => ({
  block: "email.rows",
  id: "card-payments",
  data: {
    from: { link: "order", table: "payments", via: "order_id", orderBy: "made_at", limit: 10, where: { column: "method", in: ["gift_card"] } },
    row: { title: all.giftCardRow, amount: "−{{row.kept.money}}" },
  },
});

/** What was paid online, as it still stands. */
const onlinePayments = (all: EmailWords): Block => ({
  block: "email.rows",
  id: "online-payments",
  data: {
    from: { link: "order", table: "payments", via: "order_id", orderBy: "made_at", limit: 10, where: { column: "method", in: ["online"] } },
    row: { title: all.onlineRow, amount: "−{{row.kept.money}}" },
  },
});

/** The emails that list what was ordered and what it costs. */
const WITH_LINES: ReadonlySet<Kind> = new Set(["order-confirmation", "order-confirmation-phone", "order-confirmation-prepaid", "order-confirmation-paid", "delivery-confirmation", "delivery-confirmation-phone"]);
/** The confirmations of an online order: they carry the order's own link. */
const WITH_LINK: ReadonlySet<Kind> = new Set(["order-confirmation", "order-confirmation-prepaid", "order-confirmation-paid", "delivery-confirmation"]);
/** The confirmations of an order that is brought: what the way costs, what is left for the door, and where it goes. */
const TO_THE_DOOR: ReadonlySet<Kind> = new Set(["delivery-confirmation", "delivery-confirmation-phone"]);
/** The receipts: the document attached, drawn by Invoices & Receipts. */
const RECEIPTS: ReadonlySet<Kind> = new Set(["order-receipt", "delivery-receipt"]);

/** Where a confirmation reads the texts its order was placed under: that version's, never one published since. */
const ORDER_TEXTS = versionSource("order.legal");

/**
 * The version of the kitchen's legal texts an order was placed under, and when the diner accepted it: the kitchen's own
 * lines, each sent only while the order holds it (a phone order holds a version, never an acceptance; an order from
 * before the kitchen kept its texts with Adminium holds neither).
 */
interface VersionWords {
  version: string;
  accepted: string;
}
const V = "{{order.legal.version}}";
const A = "{{order.legal.accepted_at}}";
export const VERSION_WORDS: Record<Tag, VersionWords> = {
  "en-US": { version: `The legal texts that apply are version ${V}.`, accepted: `You accepted them on ${A}.` },
  "de-DE": { version: `Es gilt Version ${V} unserer Rechtstexte.`, accepted: `Du hast sie am ${A} angenommen.` },
  "fr-FR": { version: `La version ${V} de nos textes juridiques s'applique.`, accepted: `Vous les avez acceptés le ${A}.` },
  "da-DK": { version: `Version ${V} af vores juridiske tekster gælder.`, accepted: `Du accepterede dem den ${A}.` },
  "cs-CZ": { version: `Platí verze ${V} našich právních textů.`, accepted: `Přijali jste je dne ${A}.` },
  "ar-EG": { version: `يسري الإصدار ${V} من نصوصنا القانونية.`, accepted: `قبلتها في ${A}.` },
  "zh-CN": { version: `适用我们法律文本的第 ${V} 版。`, accepted: `你于 ${A} 接受了这些文本。` },
  "zh-TW": { version: `適用我們法律文本的第 ${V} 版。`, accepted: `你於 ${A} 接受了這些文本。` },
};

/**
 * The legal blocks every edited copy of a confirmation must keep (`mustCarry`): Adminium adds the app's own back to a
 * copy that dropped one. Keep this e-mail, the kitchen's terms, the no-withdrawal line, the legal guarantee, the
 * version and its acceptance.
 */
export const MUST_CARRY = ["keep-it", "terms-title", "terms", "no-withdrawal", "guarantee-title", "guarantee", "legal-version", "legal-accepted"] as const;

/**
 * What a confirmation carries under the order (product research, not legal advice), in the e-mail's language: the
 * kitchen's terms of the version the order was placed under (left out while there are none), and while the kitchen's
 * EU parts are on (`practice.eu_on`) the legal kit's locked line that food prepared for a set time carries no right of
 * withdrawal and the legal-guarantee box (`../legal/texts.ts`, the order page's own words); then the version and when
 * the diner accepted it. Kept in an edited copy by `mustCarry`.
 */
function legalParts(tag: Tag): Block[] {
  const box = GUARANTEE[tag];
  const only = (block: Block): Block => ({ ...block, data: { ...block.data, onlyWith: "practice.eu_on" } });
  const words = VERSION_WORDS[tag];
  return [
    ...(legalEmailParts(ORDER_TEXTS, tag, { noWithdrawal: "foodForSetTime" }) as Block[]),
    only({ block: "email.heading", id: "guarantee-title", data: { text: box.translation === null ? box.title : `${box.title} (${box.translation})`, level: 2 } }),
    only(para("guarantee", ...box.paras)),
    { block: "email.text", id: "legal-version", data: { paras: [words.version], onlyWith: "order.legal.version" } },
    { block: "email.text", id: "legal-accepted", data: { paras: [words.accepted], onlyWith: "order.legal.accepted_at" } },
  ];
}

/**
 * The order's money: its subtotal, the tax at the order's own rate added on top, and the total, as every order before
 * 0.3.4; or, where its prices include VAT (`order.vat_inside`), its subtotal, the total, and the VAT inside the total
 * under it, never added on top.
 */
function money(all: EmailWords, fee: string | null): Block[] {
  const way = fee === null ? [] : [{ label: fee, amount: "{{order.delivery_fee.money}}" }];
  return [
    {
      block: "email.tax-breakdown",
      id: "totals",
      data: {
        lines: [
          { label: all.subtotal, amount: "{{order.subtotal}}" },
          ...way,
          // "Tax 8.25%": the order's own rate, written the diner's way.
          { label: `${all.tax} {{order.tax_rate.percent}}`, amount: "{{order.tax.money}}" },
          { label: all.total, amount: "{{order.total}}" },
        ],
        onlyWithout: "order.vat_inside",
      },
    },
    {
      block: "email.tax-breakdown",
      id: "totals-vat",
      data: {
        lines: [
          { label: all.subtotal, amount: "{{order.subtotal}}" },
          ...way,
          { label: all.total, amount: "{{order.total}}" },
          // "Incl. VAT 7%": the VAT the total holds, at the order's own rate.
          { label: `${all.vatIncluded} {{order.tax_rate.percent}}`, amount: "{{order.tax.money}}" },
        ],
        onlyWith: "order.vat_inside",
      },
    },
  ];
}

/** The review e-mails, from their kinds. */
const REVIEW_MAILS: ReadonlySet<Kind> = new Set(["review-request", "review-reminder"]);

/**
 * "How was it?": the stars, each opening the review page with it chosen (nothing is saved until the diner sends it: mail
 * scanners follow links), the button, the line that good and bad reviews are published alike (only while the order page
 * shows reviews), and the way to say no: Adminium's stop link where it could make one, else the kitchen's address.
 */
function reviewLayout(kind: Kind, all: EveryMail, tag: Tag) {
  const w = all[kind];
  const r = all.review;
  // "★★ 2/5" in the reader's own digits: Arabic-Indic in ar-EG, as the kitchen's other counts are.
  const digits = new Intl.NumberFormat(tag, { useGrouping: false });
  const blocks: Block[] = [
    { block: "email.heading", id: "heading", data: { text: w.heading } },
    para("body", ...w.paras),
    { block: "email.social", id: "stars", data: { links: [1, 2, 3, 4, 5].map((n) => ({ label: `${"★".repeat(n)} ${digits.format(n)}/${digits.format(5)}`, url: `{{reviewLink}}&star=${String(n)}` })) } },
    para("hint", r.starsHint),
    { block: "email.button", id: "write", data: { label: r.button, url: "{{reviewLink}}" } },
    { block: "email.text", id: "alike", data: { paras: [r.alike], onlyWith: "practice.reviews_shown" } },
    { block: "email.social", id: "stop", showWhen: { var: "stopLink" }, data: { links: [{ label: r.stop, url: "{{stopLink}}" }] } },
    { block: "email.text", id: "stop-note", showWhen: { var: "stopLink" }, otherwise: r.noStop, data: { paras: [r.stopNote] } },
  ];
  return { subject: w.subject, preheader: w.preheader, blocks, footer: r.foot };
}

function layout(kind: Kind, all: EveryMail, tag: Tag) {
  if (REVIEW_MAILS.has(kind)) return reviewLayout(kind, all, tag);
  const w = all[kind];
  const blocks: Block[] = [];
  if (w.heading !== undefined) blocks.push({ block: "email.heading", id: "heading", data: { text: w.heading } });
  // Under a confirmation's heading, while the EU parts show: keep this e-mail, it holds what was agreed and the terms.
  if (WITH_LINES.has(kind)) blocks.push(legalEmailIntro(ORDER_TEXTS, tag, { noWithdrawal: "foodForSetTime" }) as Block);
  blocks.push(para("body", ...w.paras));
  if (kind === "delivery-cancelled") blocks.push({ block: "email.text", id: "note", data: { paras: ["{{order.cancel_note}}"], onlyWith: "order.cancel_note" } });
  // Already with the driver: nothing goes back by itself, so it says who to call about money.
  if (kind === "delivery-cancelled") blocks.push({ block: "email.text", id: "money", data: { paras: [DELIVERY_WORDS[tag].notMoney], onlyWith: "order.on_way_at" } });
  if (WITH_LINES.has(kind)) {
    blocks.push(LINES);
    blocks.push(REDUCTIONS);
    blocks.push(...money(all, TO_THE_DOOR.has(kind) ? DELIVERY_WORDS[tag].fee : null));
    blocks.push(cardPayments(all));
    if (TO_THE_DOOR.has(kind)) {
      // One confirmation however it is paid: what was paid online beside a gift card's, and what is left for the door (0.00 when nothing is).
      blocks.push(onlinePayments(all));
      blocks.push({ block: "email.tax-breakdown", id: "to-pay", data: { lines: [{ label: DELIVERY_WORDS[tag].toPay, amount: "{{order.to_pay.money}}" }] } });
    } else if (kind === "order-confirmation-paid") {
      // Paid online: the receipt of that payment, beside what a gift card paid. Nothing is left to pay at the counter.
      blocks.push(onlinePayments(all));
      blocks.push({ block: "email.box", id: "pay", data: { label: all.paidBox } });
    } else {
      // Always there: with no gift card it repeats the total (a block can be left out for an empty value, and "paid" is 0, never empty).
      blocks.push({ block: "email.tax-breakdown", id: "to-pay", data: { lines: [{ label: all.toPay, amount: "{{order.to_pay.money}}" }] } });
      blocks.push({ block: "email.box", id: "pay", data: { label: kind === "order-confirmation-prepaid" ? all.prepaidBox : all.payAtPickup } });
    }
    if (TO_THE_DOOR.has(kind)) {
      blocks.push(para("to", DELIVERY_WORDS[tag].to));
      for (const part of ["address_line2", "postcode", "town"]) blocks.push({ block: "email.text", id: `to-${part.replace("_", "-")}`, data: { paras: [`{{order.${part}}}`], onlyWith: `order.${part}` } });
    } else {
      blocks.push({ block: "email.contact", id: "where", data: { name: "{{practice.address}}" } });
      blocks.push(para("directions", "{{practice.directions}}"));
    }
    // Every confirmation is the durable record of the contract: the terms it was placed under and the EU's lines go with it.
    blocks.push(...legalParts(tag));
  }
  if (WITH_LINK.has(kind) && w.button !== undefined) {
    blocks.push({ block: "email.button", id: "follow", data: { label: w.button, url: "{{manage_url}}#{{order.link_token}}" } });
  }
  return {
    subject: w.subject,
    preheader: w.preheader,
    blocks,
    footer: kind === "enquiry-received" ? all.enquiryFoot : all.orderFoot,
  };
}

/** Every kind's words, in one language. */
export type EveryMail = EmailWords & Record<DeliveryKind, Words>;

/** The mails of an order that is brought, beside the others: where a sentence is the same for both, it is the same one. */
function everyMail(all: EmailWords, tag: Tag): EveryMail {
  const d = DELIVERY_WORDS[tag];
  const confirmation = all["order-confirmation"];
  const callAgain = all["order-cancelled-too-busy"].paras[2]!;
  const [why] = all["order-cancelled-paid"].paras;
  return {
    ...all,
    "delivery-confirmation": { ...confirmation, name: d.confirmName, preheader: d.confirmPreheader, paras: [d.confirmBody] },
    "delivery-confirmation-phone": { name: d.confirmPhoneName, subject: confirmation.subject, preheader: d.confirmPreheader, ...(confirmation.heading === undefined ? {} : { heading: confirmation.heading }), paras: [d.phoneBody, all["order-confirmation-phone"].paras[1]!] },
    // One for every reason: the reason's own words, and what the kitchen wrote beside it.
    "delivery-cancelled": { ...all["order-cancelled-paid"], name: d.cancelledName, preheader: "{{order.cancel_code.label}}", paras: [why!, callAgain] },
    "delivery-not-delivered": { name: d.notName, subject: d.notSubject, preheader: d.notPreheader, paras: [d.notBody, d.notMoney] },
    "delivery-receipt": { ...all["order-receipt"], name: d.receiptName, heading: d.receiptHeading },
  };
}

/** Every language's words: English here, the others in `emails-i18n.ts` and `emails-delivery.ts`. */
export function emailWords(): Record<Tag, EveryMail> {
  const words: Record<Tag, EmailWords> = { "en-US": EMAIL_EN, ...EMAIL_TRANSLATIONS };
  return Object.fromEntries(Object.entries(words).map(([tag, all]) => [tag, everyMail(all, tag as Tag)])) as Record<Tag, EveryMail>;
}

/** The links Adminium makes for a mail as it sends it: `{{reviewLink}}` and `{{stopLink}}`. */
const ENGINE_LINKS: ReadonlySet<string> = new Set(["reviewLink", "stopLink"]);

/** The variables each template reads, for the template editor's list. */
function varsOf(kind: Kind): string[] {
  const text = JSON.stringify(layout(kind, emailWords()["en-US"], "en-US"));
  const found = new Set<string>();
  for (const [, name] of text.matchAll(/\{\{([A-Za-z_.]+)\}\}/g)) found.add(name!);
  // The review link and the stop link are Adminium's own, made as it sends: never a variable to list.
  return [...found].filter((name) => /^[a-z_]+(\.[a-z_]+)*$/.test(name) && !name.startsWith("row.") && !ENGINE_LINKS.has(name)).sort();
}

/** The manifest's `emailTemplates`: one per kind, in every language the words are in. */
export function emailTemplates(kinds: readonly Kind[]): unknown[] {
  const words = emailWords();
  return kinds.map((kind) => ({
    key: `ordering-${kind}`,
    name: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, w[kind].name])),
    vars: varsOf(kind),
    ...(RECEIPTS.has(kind) ? { attach: { kind: "receipt", link: "order" } } : {}),
    ...(WITH_LINES.has(kind) ? { mustCarry: [...MUST_CARRY] } : {}),
    locales: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, layout(kind, w, tag as Tag)])),
  }));
}
