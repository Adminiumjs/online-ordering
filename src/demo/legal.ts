/**
 * The demo kitchen's legal texts, as Adminium would keep them for its install: sample texts in English (each says it
 * is a sample: a real kitchen writes its own in Studio › Legal texts), published as version 1 a week before the demo's
 * morning. A preset publishes the next version, so the order page meets "the texts changed while you were ordering"
 * as a real one would: Adminium takes the newest version, or the one before it for two hours after a publish.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { LegalNeedsFacts } from "@adminiumjs/legal-kit";

import { ApiError, type LegalKind, type LegalTexts } from "../data/wire.ts";

const DAY = 24 * 60 * 60_000;
/** A version shown stays acceptable this long after the next one is published (a tab left open). */
const GRACE = 2 * 60 * 60_000;

export const DEMO_LEGAL_TEXTS: Record<LegalKind, string> = {
  legal_notice: [
    "## Who runs this kitchen",
    "Juniper Kitchen, 112 Junction Ave, Riverside.",
    "",
    "This is a sample legal notice for the demo. A real kitchen writes its own in Adminium: Studio › Legal texts.",
  ].join("\n"),
  terms: [
    "## Sample terms",
    "These are sample terms for the demo kitchen, not real ones. A real kitchen writes its own in Adminium: Studio › Legal texts.",
    "",
    "### Your order",
    "- Your order is made when you press the order button, and we confirm it by e-mail.",
    "- We prepare it for the pickup time you chose.",
    "- You pay online as you order, or at the counter when you pick up.",
    "",
    "### Food for a set time",
    "Your food is prepared for the time you chose, so there is no right of withdrawal once it is ordered.",
  ].join("\n"),
  privacy: [
    "## Sample privacy notice",
    "This is a sample privacy notice for the demo kitchen. A real kitchen writes its own in Adminium: Studio › Legal texts.",
    "",
    "- We keep your name, e-mail and phone to prepare your order and to tell you when it is ready.",
    "- We e-mail you news only if you ticked the box for it.",
    "- After you pick up an order we may e-mail you to ask for a review, with one reminder (our legitimate interest). You can say no at checkout, with the link in that e-mail, or by writing to us. A review you send shows your first name and initial if we publish it.",
  ].join("\n"),
};

interface Version {
  number: number;
  at: number;
  texts: Partial<Record<LegalKind, string>>;
}

export class DemoLegal {
  private versions: Version[];
  private readonly now: () => number;

  constructor(now: () => number) {
    this.now = now;
    this.versions = [{ number: 1, at: now() - 7 * DAY, texts: { ...DEMO_LEGAL_TEXTS } }];
  }

  private get newest(): Version | null {
    return this.versions.at(-1) ?? null;
  }

  /** What the order page reads (`GET /public/legal`): the newest version, its texts, the business. */
  read(): LegalTexts {
    const v = this.newest;
    if (v === null) return { version: null, texts: {}, business: null };
    return { version: v.number, texts: { ...v.texts }, business: { name: "Juniper Kitchen", address: "112 Junction Ave, Riverside" } };
  }

  /** The owner publishes again, `ago` before now: the next number, these texts (the same as before, by default). */
  publish(texts: Partial<Record<LegalKind, string>> = this.newest?.texts ?? {}, ago = 0): void {
    this.versions.push({ number: (this.newest?.number ?? 0) + 1, at: this.now() - ago, texts: { ...texts } });
  }

  /** Nothing published (a kitchen that has not written its texts yet). */
  clear(): void {
    this.versions = [];
  }

  /**
   * Adminium's judgement of the version an order names: the newest, or the one before it while the newest is under two
   * hours old; anything else is refused with the newest number.
   */
  check(shown: number | undefined): void {
    const newest = this.newest;
    if (shown === undefined || newest === null || shown === newest.number) return;
    if (shown === newest.number - 1 && this.now() - newest.at < GRACE) return;
    throw new ApiError(409, "LEGAL_VERSION_MOVED", "The legal texts changed. Read them again.", { latest: newest.number });
  }

  /** What Studio says the install still needs: the texts needed with none written (the terms only in EU mode). */
  needs(euOn: boolean): LegalNeedsFacts {
    const texts = this.newest?.texts ?? {};
    const needed: LegalKind[] = euOn ? ["legal_notice", "privacy", "terms"] : ["legal_notice", "privacy"];
    return { missing: needed.filter((kind) => (texts[kind] ?? "").trim() === ""), identityMissing: false, importFailed: false };
  }
}
