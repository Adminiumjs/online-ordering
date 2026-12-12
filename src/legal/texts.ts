/**
 * The legal lines the order page and the kitchen's e-mails carry, in the eight languages it ships, taken from
 * `@adminiumjs/legal-kit` (the same words 0.3.4 held as its own copy, word for word): the order button's words, the
 * line that a takeaway order has no right of withdrawal, the legal-guarantee box above the button, and the rule that
 * says whether the kitchen's EU consumer parts show. An app places these lines; it never words them, so no skin, no
 * owner text and no translation pass can soften one. Product research, not legal advice.
 *
 *   - The button (BGB 312j(3)): every press that makes a diner owe money,
 *     paid now, at pickup or by a gift card, reads these words, never the
 *     amount (the amount stands above the button). The words never switch off.
 *   - No right of withdrawal (BGB 312g(2) nos. 2 and 9): food is prepared
 *     for the pickup time the diner chose, and spoils (the kit's
 *     `foodForSetTime` line). The line says there is no right of withdrawal,
 *     never that an order "can't be returned". So there is no withdrawal
 *     information to write and no "Cancel a contract".
 *   - The legal guarantee (EGBGB Art. 246a s. 1(1) no. 11): a takeaway meal is
 *     goods, so the box is shown above the button while the EU parts are on
 *     (whether a meal needs it is unsure; it is cheap to show). Since 27
 *     September 2026 the EU's harmonised notice (Implementing Regulation (EU)
 *     2025/1960, Annex I) is a fixed graphic per language; these words stand
 *     in its place until a person checks them against it.
 *
 * Shared by the order page and the confirmation e-mails, so the two never disagree.
 *
 * Every line is read through the kit's resolver (`kitSetIn`, handed each set by name, so the bundle carries only
 * these three): in the kit's eight languages its own words, which are locked there whatever anyone wrote; in a language the server added (Adminium 0.3.99), the kit's English with
 * the words a person wrote on the server for every app laid over it, by the kit's ids (`buttons.order`,
 * `noWithdrawal.foodForSetTime`, `guarantee.title`), which the page reads from its config's `_words/legal`
 * (`useI18n().legal`). A line nobody wrote stays English, so none is ever missing.
 */
import {
  BUTTON_WORDS,
  EU_COUNTRIES as KIT_EU_COUNTRIES,
  euOn as kitEuOn,
  euOnFormula as kitEuOnFormula,
  GUARANTEE as KIT_GUARANTEE,
  kitSetIn,
  NO_WITHDRAWAL as KIT_NO_WITHDRAWAL,
  type Guarantee,
} from "@adminiumjs/legal-kit";

import { LOCALES, type Tag } from "../manifest/labels.ts";

/** The kit's words a person wrote on the server, by the kit's ids. */
export type WrittenKitWords = Readonly<Record<string, string>>;

const each = <T,>(pick: (tag: Tag) => T): Record<Tag, T> => Object.fromEntries(LOCALES.map((tag) => [tag, pick(tag)])) as Record<Tag, T>;

/** The order button's words in a language: "Order and pay", "Zahlungspflichtig bestellen". Never with the amount in them. */
export const orderButton = (tag: string, written: WrittenKitWords = {}): string => kitSetIn(BUTTON_WORDS, "buttons", tag, written).order;

/**
 * The locked line for food prepared for a set time (BGB 312g(2) nos. 2 and 9; Directive 2011/83/EU Art. 16(d) and
 * (l)), in a language. Shown while the EU parts are on: above the order button and in the order confirmations.
 */
export const noWithdrawal = (tag: string, written: WrittenKitWords = {}): string => kitSetIn(KIT_NO_WITHDRAWAL, "noWithdrawal", tag, written).foodForSetTime;

/** The legal-guarantee box above the order button (EU only), in a language. */
export const guarantee = (tag: string, written: WrittenKitWords = {}): Guarantee => kitSetIn(KIT_GUARANTEE, "guarantee", tag, written);

/** The three lines in the eight languages the app ships, for its e-mails (written at build) and its tests. */
export const ORDER_BUTTON: Record<Tag, string> = each((tag) => orderButton(tag));
export const NO_WITHDRAWAL: Record<Tag, string> = each((tag) => noWithdrawal(tag));
export type { Guarantee };
export const GUARANTEE: Record<Tag, Guarantee> = each((tag) => guarantee(tag));

/** The EU's member states (ISO 3166-1 alpha-2): a kitchen in one of them shows its EU parts unless it says not. */
export const EU_COUNTRIES = KIT_EU_COUNTRIES;

/**
 * The `eu_on` formula: 1 while the EU parts show, empty (`div` by zero is empty) while they do not. On while the owner
 * says yes ("Sells to consumers in the EU", `sells_eu`), or said nothing and the kitchen's country (`home_country`, kept
 * as an upper-case code) is in the EU or not set yet: a kitchen that has not said where it is gets the EU parts, and
 * the kitchen screen asks for the country. The kit's own, byte for byte what 0.3.4 wrote.
 */
export const euOnFormula = (): Record<string, unknown> => kitEuOnFormula() as Record<string, unknown>;

/** The same rule as `euOnFormula`, for a test and the page: whether the EU parts show (the code read as 0.3.4 read it). */
export function euOn(sellsEu: boolean | null | undefined, country: string | null | undefined): boolean {
  return kitEuOn(sellsEu ?? null, country === null || country === undefined ? null : country.trim().toUpperCase());
}
