/**
 * `manifest.json`, assembled from the modules beside this file.
 *
 * The manifest is what Adminium installs: the tables and their rules, the
 * pages, the roles, the diners' doors, the emails, and the add-ons the app
 * works better with. It is written from typed modules rather than by hand
 * because it is long and mostly the same eight languages over and over; the
 * modules say each thing once. The file itself is still the product's input,
 * checked in, and `manifest-drift.test.ts` fails when it and the modules
 * disagree (`npm run manifest` re-writes it).
 */
import { ADD_ONS } from "./add-ons.ts";
import { AUTOMATIONS } from "./automations.ts";
import { BOOKS } from "./books.ts";
import { DOCUMENTS } from "./documents.ts";
import { emailTemplates } from "./emails.ts";
import { KINDS, OUTBOX, TEXT_KINDS } from "./outbox.ts";
import { NAV_GROUPS, pages } from "./pages.ts";
import { PAYMENTS } from "./payments.ts";
import { PEOPLE } from "./people.ts";
import { POINTS } from "./points.ts";
import { RECORD_CLASSES } from "./record-classes.ts";
import { PUBLIC_ACCESS, PUBLIC_KEYS } from "./public.ts";
import { ROLES } from "./roles.ts";
import { TABLES } from "./tables.ts";
import { textTemplates } from "./texts.ts";

/**
 * This release: the kitchen's diners, its emails' class and the tick at checkout kept in the consent log, on 0.3.0's tables (0.3.1);
 * and one install per database, each install's screens saying which they are (0.3.2); and orders paid for online at
 * checkout, with an order waiting for its payment, refunds sent back online, and the emails saying what was paid; and
 * the ready text a diner may ask for at checkout, held through the kitchen's Undo (0.3.3); and the law in force: the
 * order button's words, the line that a takeaway order has no right of withdrawal, the legal guarantee, the kitchen's
 * country and prices with VAT inside (0.3.4); and the kitchen's legal texts kept in Adminium, a version on each order
 * and printed in its confirmation, "How your contract is made" before the order button, and an order page the kitchen
 * dresses: three built-in skins, its own skin package, the owner's theme over either, the home page's sections, an
 * announcement, a dish marked popular, its Landing pages at /pages/ and its customer surfaces (0.3.5); and its Landing
 * pages read in the site page format, version 1 still drawn (0.3.7); and what diners look at counted for the owner's
 * Visitors tab: a dish opened, the order page's screens by name, and the visit banner (0.3.8); and its words read from
 * its `translations/` folder, with the words changed in Adminium over them and the server's own languages offered
 * (0.3.9); and a review asked of a diner by e-mail the morning after a pickup, with one reminder, kept by Forms &
 * surveys, read and published in the kitchen's Reviews tab and shown on the order page (0.3.10); and how new reviews
 * go out (checked first, published at once with flagged ones held, or published at once), what Adminium's filter
 * found under a review that waits, and a review deleted for good with a reason (0.3.11); and the first version
 * licensed under MIT, built on Adminium's MIT packages 0.4.4 (0.3.12); and points: a picked-up order brings them, a
 * refund takes its part back, and a signed-in diner sees them, swaps them for a reward, joins and leaves, all kept by
 * Offers & gift cards for every app on the server (0.3.13); and money given back at the counter (0.3.14);
 * and never more given back than was paid, the kitchen's days for the books, the order named on a stock movement, and
 * the points a kitchen should have checked in its own country (0.3.15); and orders brought to the door by the kitchen's
 * own drivers, with areas, a fee and what Deliveries says of each stop (0.3.16).
 */
export const VERSION = "0.3.16";

/**
 * The Adminium release that first reads everything below: an add-on asked
 * what a code or an offer takes off inside the save, a gift card paying a
 * row, and ingredients held for a line; and (0.3.38) the kitchen's diners,
 * each email's class, the tables the law keeps and the checkout's tick kept
 * in the consent log; and (0.3.49) the app installed once per database, its
 * screens naming their install on every call; and (0.3.60) an order paid for
 * online — the state it waits for its payment in, its timed cancel held back
 * while a payment lands, refunds sent back for the kitchen's own refund rows,
 * and the refund right a role holds; and (0.3.61) the order page reading where
 * a payment stands after the pay page; and (0.3.62) the move to pay at
 * pickup instead refused while a payment is on its way, and the pay-now
 * door open only while the kitchen takes payments; and (0.3.76) the ready
 * text: a text template, a kind sent as a text that may go at any hour, the
 * diner's mobile, the checkout's box for texts, and who reads the replies;
 * and (0.3.89) the order page's skin contract (`frontends[].skin`, read from
 * 0.3.82; a kitchen's own skin package served beside it, a second one
 * attaching while the first is worn from 0.3.83), the skin and legal kits this
 * build bundles at their 0.3.89, and the stricter skin fallback of 0.3.86;
 * and (0.3.89) the kitchen's legal texts kept per install (`legal`, read from
 * 0.3.86), the terms needed only while the EU parts show (an empty worked-out
 * `eu_on` read as off from 0.3.87), the version a diner was shown kept on the
 * order (`legalVersion`) and printed in its confirmation, the blocks an edited
 * confirmation must keep (`mustCarry`) and the manager's `legal:@:edit`;
 * and (0.3.93) the skin kit 1.2 the order page's contract 1.3 needs (the
 * order button's pinned corner, a tint share per theme; a 0.3.92 kit refuses
 * a kit 1.2 contract), bundled at its 0.3.93, and the served skin entry's
 * `set: "server"` the Skin pane names; and (0.3.96) the skin kit 1.3 the
 * order page's contract 1.4 needs, which on a server with sites serves the
 * owner's Landing pages in the site page format to an order page that asks
 * for it (`?pages=2`; an older one refuses a kit 1.3 contract); and (0.3.98)
 * what diners look at, counted for the owner's Visitors tab: a look at one
 * dish (`publicAccess[].counted`; an older one refuses the word), the order
 * page's own screens by their route names (`pageSeen`), and the visit banner
 * the skin kit draws from the server's own words; and (0.3.99) the
 * words people changed in Adminium for this app, read by its screens over its
 * own (the config's `translations: { v, base }` and `_words/<part>/<tag>.json`),
 * the server's own languages offered on both sides (the config's `languages`),
 * and the legal kit's words written there in a language the kit does not ship
 * (`_words/legal`, read through the kit's resolver, first in the 0.3.99 kit;
 * the app's 0.4.0 kit hands it each set by name, `kitSetIn`); and (0.4.0-rc.6)
 * how reviews go out, from the kitchen's settings (the review word's
 * `publish`, read from 0.4.0-rc.5), the filter's reasons and the delete verb
 * the Reviews tab uses. 0.4.0-rc.7's Connect asks to let the order page read
 * Forms & surveys' reviews and totals, which an updated install needs to show
 * them; 0.4.0-rc.8 reads no new word: it is the floor because its holds and
 * delete routes take the reviews table's real name, as the Reviews tab sends it.
 * And 0.4.17: an add-on's own doors for a signed-in diner (Offers & gift cards' points, their rewards and what the
 * diner does with them), rows an add-on is handed for its points, and an add-on switched off for the app that lets an
 * order with nothing of it through (`add-on-off`).
 * And 0.4.25: a limit on what goes back of a payment that never stops Adminium's own record of money already sent back
 * (an older one refuses to write down a refund made at the payment service once the kitchen gave the same money back by
 * hand), and Inventory's movements that name their order. Below it lie the kitchen's days for the books (`books`, read
 * from 0.4.22; the day a refund was sent from 0.4.23; money back before the pickup, `beforeSale`, from 0.4.24) and the
 * points to check (0.4.14).
 * Written from the version that first reads each word, never guessed.
 */
export const MIN_ADMINIUM = "0.4.25";

/**
 * The skin contract the order page speaks (`public/skin-contract.json`, served
 * beside its `index.html`): a kitchen's own skin package written for it is
 * served to this install's order page. Adminium reads it from 0.3.82. 1.1
 * adds the kitchen's legal pages as routes and guards its legal band; 1.2 the
 * owner's announcement and the footer's own lines and links elsewhere; 1.3
 * (kit 1.2) pins the order button's corner and derives a package's tint per
 * theme, as the kitchen's own; 1.4 (kit 1.3) takes the owner's Landing pages
 * in the site page format; 1.5 the kitchen's reviews page (`reviews`) and the page a review e-mail's link
 * opens (`review`), both rules screens with no slot of their own. A skin written for 1.0 to 1.4 fits 1.5 unchanged.
 */
export const SKIN_CONTRACT = "1.6";

/**
 * The legal texts the order page shows (Adminium 0.3.86+, kept per install, written in Studio › Legal texts): a legal
 * notice and a privacy notice, needed wherever the kitchen is, and the kitchen's terms, needed only while the order page
 * shows the EU's consumer parts (`eu_on`, the legal kit's formula; owner 2026-12-04, as Print Shop and Hotel). Food
 * prepared for a set time carries no right of withdrawal, so there is no withdrawal information to write and no
 * "Cancel a contract". The business is the kitchen's own settings while the owner has named none in Studio, never
 * another install's: its name, its address line (`area` is a landmark, not part of the address) and its phone; the
 * settings keep no e-mail. 0.3.4 kept no legal text of its own (the order button's words and the locked lines are the
 * kit's, never the owner's), so there is nothing to import: an updated kitchen starts with no version, and Studio and
 * the kitchen screen say what it still needs.
 */
export const LEGAL = {
  kinds: ["legal_notice", "privacy", "terms"],
  whenEu: ["terms"],
  eu: { table: "settings", column: "eu_on" },
  // …and its e-mail, once the kitchen gives one (where a diner says no to review e-mails).
  identity: { table: "settings", name: "venue_name", address: ["address"], phone: "phone", email: "email" },
};

const ENV = {
  VITE_ADMINIUM_API_BASE_URL: { required: false, example: "https://admin.example.com" },
  VITE_ADMINIUM_PUBLISHABLE_KEY: { required: false, example: "adm_pub_..." },
};

/** The kitchen's screens open on one address; their tabs are its own. */
export const STAFF_ROUTES = { kitchen: "/" };

/** The diner's side. An order's own link lands on `/o`, its code in the fragment. */
export const CUSTOMER_ROUTES = {
  home: "/",
  menu: "/menu",
  cart: "/cart",
  checkout: "/checkout",
  track: "/o",
  find: "/find",
  orders: "/orders",
  large: "/large",
  // A gift card's balance: the key Offers & gift cards' own email looks for.
  giftCard: "/gift-card",
  // The screens the order page counts for the owner's Visitors tab by these names (Adminium 0.3.98), beside those
  // above: a legal page (each at `/legal/<page>`) and one of the kitchen's pages (each at `/pages/<address>`); the
  // prefix alone names none.
  legal: "/legal",
  page: "/pages",
  // every published review, and the page a review e-mail's link opens (`/review#<token>`, the outbox's
  // `reviewLinks.page`).
  reviews: "/reviews",
  review: "/review",
};

export function buildManifest(): Record<string, unknown> {
  return {
    kind: "app",
    manifestVersion: 1,
    key: "ordering",
    name: "Online Ordering",
    version: VERSION,
    publisher: { id: "adminium", name: "Adminium", url: "https://adminium.dev" },
    license: "MIT",
    description: {
      key: "mft.ordering.desc",
      fallback:
        "A kitchen's order page and its kitchen screens: diners order for pickup or delivery and pay online or in person, the kitchen confirms, cooks and hands over — every price, slot and status decided by your own database.",
    },
    categories: ["hospitality"],
    compatibility: {
      minAdminiumVersion: MIN_ADMINIUM,
      engines: ["sqlite", "postgres", "mysql"],
      requires: ["realtime"],
      // 0.1.x kept other tables in another shape: it cannot be updated in
      // place (uninstall it first — its tables are kept).
      updatesFrom: ">=0.2.0",
    },
    capabilities: ["realtime", "email-delivery"],
    frontends: [
      { side: "staff", kind: "spa", entry: "index.html", env: ENV, placement: "external", instances: true, routes: STAFF_ROUTES },
      { side: "customer", kind: "spa", entry: "index.html", env: ENV, instances: true, routes: CUSTOMER_ROUTES, skin: { contract: SKIN_CONTRACT } },
    ],
    addOns: ADD_ONS,
    documents: DOCUMENTS,
    navGroups: NAV_GROUPS,
    requiredSchema: { prefixed: true, tables: TABLES },
    pages: pages(),
    roles: ROLES,
    publicKeys: PUBLIC_KEYS,
    publicAccess: PUBLIC_ACCESS,
    outbox: OUTBOX,
    automations: AUTOMATIONS,
    people: PEOPLE,
    emailTemplates: emailTemplates(KINDS),
    textTemplates: textTemplates(TEXT_KINDS),
    // A diner may answer the ready text ("running five minutes late"): a manager reads and answers it on Adminium's
    // Texts page. The owner can switch it off.
    textReplies: "on",
    payments: PAYMENTS,
    // The day's sales and money for the business's books, where the owner connects them.
    books: BOOKS,
    // The kitchen's legal texts, kept by Adminium per install (0.3.86+): written in Studio, numbered, shown on the order
    // page, the version a diner was shown kept with their order, and printed in its confirmation.
    legal: LEGAL,
    points: POINTS,
    recordClasses: RECORD_CLASSES,
    // Over a menu shared with Point of Sale that already holds real dishes,
    // the sample's menu and every order of it are left out.
    sampleData: {
      file: "seeds/ordering.sample.json",
      skipWhenShared: {
        table: "menu_items",
        skip: ["menu_categories", "menu_items", "modifier_groups", "modifiers", "orders", "order_items", "order_item_modifiers", "order_codes", "payments", "payment_refunds", "customers", "customer_addresses", "messages"],
      },
    },
  };
}

/** The file's text: two-space JSON and a final newline. */
export function manifestText(): string {
  return `${JSON.stringify(buildManifest(), null, 2)}\n`;
}
