/**
 * THE VISIT BANNER AND "VISIT COUNTING" (Adminium 0.3.97), as the skin kit draws them.
 *
 * The banner is mounted once in the order page's layout, outside every slot; "Visit counting" sits in the legal band
 * beside the legal pages. Every word is the server's, in the page's language; what is asked, and whether anything is
 * drawn at all, is the server's to say. Off a customer surface, on an older Adminium, or in the demo (no client),
 * nothing is drawn, and the kit loads the parts that draw only when there is something to draw. The page keeps no
 * consent of its own.
 */
import { VisitBanner, VisitCountingLink } from "@adminiumjs/skin-kit/visits";

import { sources } from "../data/sources.ts";
import { useI18n } from "../i18n/index.tsx";
import { useLegal, writtenPages } from "../state/legal.ts";
import { legalHrefOf } from "./Legal.tsx";

/** The banner's client and words: the page's language, and the kitchen's own privacy page (once written) where the server names none. */
function useVisitProps() {
  const { locale } = useI18n();
  const privacy = useLegal((s) => (writtenPages(s.legal).includes("privacy") ? legalHrefOf("privacy") : undefined));
  const client = sources().diner.visits?.() ?? null;
  return { client, language: locale, ...(privacy === undefined ? {} : { privacyNotice: privacy }) };
}

/** The visit banner: once, in the order page's layout. */
export function DinerVisitBanner() {
  return <VisitBanner {...useVisitProps()} />;
}

/** "Visit counting", in the legal band: opens what this browser said, to change it, stop it or delete its history. */
export function DinerVisitLink({ className }: { className: string }) {
  return <VisitCountingLink {...useVisitProps()} className={className} />;
}
