/**
 * The kitchen's legal texts on the order page (product research, not legal advice).
 *
 *   - THE TEXTS are the kitchen's own, kept by Adminium for this install (0.3.86+): a legal notice, a privacy notice
 *     and the kitchen's terms, each drawn through legal-kit's small Markdown as text, never as HTML. Food prepared for
 *     a set time carries no right of withdrawal, so there is no withdrawal text and no "Cancel a contract".
 *   - THE BAND, after the footer on every screen and never in a slot, links only the pages the kitchen has written (an
 *     empty page is never linked; Studio and the kitchen screen tell the owner what is missing). Nothing written: no
 *     band at all.
 *   - HOW THE CONTRACT IS MADE (legal-kit's `contractSteps`, kind `order`): folded above the total before the order
 *     button, and open on the terms page, from the kitchen's own facts only: it keeps every order, its confirmation
 *     e-mail carries the terms, the page's languages, and no code of conduct.
 *   - THE VERSION a diner was shown goes with their order (`state/diner.ts`), only where the install takes one; when the
 *     texts moved while they ordered, nothing is ordered, the texts are read again and the diner is told.
 */
import { contractSteps, isLocale, parse, type Block, type ContractSteps, type Locale } from "@adminiumjs/legal-kit";
import { labels } from "@adminiumjs/legal-kit/manifest";
import { create } from "zustand";

import { sources } from "../data/sources.ts";
import { NO_LEGAL, type LegalKind, type LegalTexts } from "../data/wire.ts";
import { LOCALE_TAGS } from "../i18n/locales.ts";
import { goDiner, type DinerView } from "./ui.ts";

/** A legal page's address after `legal/`, and the route id a skin's link names it by. */
export const LEGAL_PAGES = ["legal-notice", "terms", "privacy"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];

/** The kind of text each page shows. */
export const KIND_OF: Record<LegalPage, LegalKind> = { "legal-notice": "legal_notice", terms: "terms", privacy: "privacy" };

export const isLegalPage = (page: string | null | undefined): page is LegalPage => page !== null && page !== undefined && (LEGAL_PAGES as readonly string[]).includes(page);

/** A page's name in the reader's language: the legal kit's (Studio's own names for the texts). */
const NAMES = { "legal-notice": labels("legalNotice"), terms: labels("terms"), privacy: labels("privacy") } as const;
export function pageName(page: LegalPage, locale: string): string {
  const names = NAMES[page] as Record<string, string>;
  return names[locale] ?? names["en-US"]!;
}

/** Whether the kitchen has written the text a page shows. */
export const written = (legal: LegalTexts, page: LegalPage): boolean => (legal.texts[KIND_OF[page]] ?? "").trim() !== "";

/** The pages the kitchen has written, in the band's order (an empty page is never linked). */
export const writtenPages = (legal: LegalTexts): LegalPage[] => LEGAL_PAGES.filter((page) => written(legal, page));

/** A text the kitchen wrote, as blocks; empty for none. */
export const blocksOf = (legal: LegalTexts, page: LegalPage): Block[] => parse(legal.texts[KIND_OF[page]] ?? "");

/**
 * "How your contract is made" for an order, in the page's language: the kit's steps for an order and the press of
 * "Order and pay", then the confirmation e-mail (the kitchen e-mails every order it takes online, with the terms the
 * order was placed under); the kitchen keeps every order; the page's languages; no code of conduct.
 */
export function orderSteps(locale: string): ContractSteps {
  // The kit builds the steps in its own eight languages; in a language the server added they are its English.
  return contractSteps("order", isLocale(locale) ? locale : "en-US", { stored: true, email: true, languages: LOCALE_TAGS as readonly Locale[], codes: [] });
}

interface LegalState {
  legal: LegalTexts;
  /** Placing met a moved version: nothing was ordered, the texts were read again, and the diner is told above the button. */
  moved: boolean;
  /** The screen a legal page was opened from: checkout's page offers the way back to it. */
  from: DinerView | null;
}

export const useLegal = create<LegalState>(() => ({ legal: NO_LEGAL, moved: false, from: null }));

/** Reads the texts as Adminium keeps them now (never cached): a door that cannot read them keeps none. Never throws. */
export async function readLegal(): Promise<LegalTexts> {
  const port = sources().diner;
  const legal = port.legal === undefined ? NO_LEGAL : await port.legal().catch(() => NO_LEGAL);
  useLegal.setState({ legal });
  return legal;
}

/** The version the page shows the texts in: what an order sends; none while nothing is published. */
export const shownVersion = (): number | null => useLegal.getState().legal.version;

/** Opens a legal page (`legal/<page>`), saying where from. */
export function openLegal(page: LegalPage, from: DinerView | null = null): void {
  goDiner("legal", { page });
  useLegal.setState({ from });
}
