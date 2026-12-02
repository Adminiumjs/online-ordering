/**
 * Reading the law's marks off Adminium's rows: whether the
 * kitchen's EU parts show (`eu_on`), whether the menu's prices include VAT,
 * and whether an order's own figures hold the VAT inside the total. The
 * server works every figure out; the screens only label by these. A row from
 * an install still on 0.3.3 has none of them, and reads as before: no EU
 * parts, tax added on top.
 */

import { euOn } from "../legal/texts.ts";
import { converted, readPlan } from "./convert.ts";

/** Whether the EU parts show, and whether the menu's prices include VAT: the kitchen's settings as Adminium worked them out. */
export interface Law {
  eu: boolean;
  vatIn: boolean;
}

export function lawOf(settings: Readonly<Record<string, unknown>> | null | undefined): Law {
  return { eu: Number(settings?.["eu_on"]) === 1, vatIn: Number(settings?.["vat_in_prices"]) === 1 };
}

/** Whether an order's (or a quote's) own figures hold the VAT inside the total: its `vat_in_prices`, as Adminium kept it. */
export const vatInside = (row: Readonly<Record<string, unknown>> | null | undefined): boolean => Number(row?.["vat_in_prices"]) === 1;

/**
 * What Adminium works out of the kitchen's law settings (`eu_on`, `vat_in_prices`), for the demo's world, which works
 * no formula out by itself: the manifest's own rule, in a browser.
 */
export function lawFigures(settings: Readonly<Record<string, unknown>>): { eu_on: number | null; vat_in_prices: number } {
  const eu = euOn(settings["sells_eu"] as boolean | null | undefined, settings["home_country"] as string | null | undefined);
  const mode = settings["tax_mode"];
  const vatIn = mode === "included" ? 1 : mode === "added" ? 0 : settings["set_up_at"] === null || settings["set_up_at"] === undefined ? 0 : eu ? 1 : 0;
  return { eu_on: eu ? 1 : null, vat_in_prices: vatIn };
}

const empty = (value: unknown) => value === null || value === undefined || String(value).trim() === "";

/**
 * What the kitchen's settings ask of a manager on the kitchen screen: the country (none set, and no word on selling in
 * the EU), how the prices are typed (a kitchen from before 0.3.4, in the EU: "old"; one set up since, anywhere: "new"),
 * or the finish of a conversion stopped part way.
 */
export function lawAsks(settings: Readonly<Record<string, unknown>> | null): { country: boolean; vat: "old" | "new" | null; resume: boolean } {
  // A settings row from before 0.3.4 (an install not updated yet) carries none of these: nothing is asked.
  if (settings === null || !("eu_on" in settings)) return { country: false, vat: null, resume: false };
  const resume = readPlan(settings["vat_convert"]) !== null;
  const country = empty(settings["home_country"]) && (settings["sells_eu"] === null || settings["sells_eu"] === undefined);
  // A kitchen from before 0.3.4 keeps adding tax on top whatever its country, so it is asked only in the EU. One set up
  // since is asked once wherever it is: unanswered, its prices' reading follows the EU switch, and a change of country
  // must never turn it unseen.
  const unanswered = !resume && empty(settings["tax_mode"]);
  const vat = !unanswered ? null : empty(settings["set_up_at"]) ? (Number(settings["eu_on"]) === 1 ? "old" : null) : "new";
  return { country, vat, resume };
}


/**
 * Whether the kitchen screen may offer to convert the menu's prices: never for a menu shared with Point of Sale (the
 * till adds tax on top of the same prices, and would add it twice), and never a second time.
 */
export function canConvert(settings: Readonly<Record<string, unknown>> | null, menuShared: boolean): boolean {
  return settings !== null && !menuShared && !converted(settings["vat_convert"]);
}
