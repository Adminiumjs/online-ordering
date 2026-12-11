/**
 * The kitchen's legal parts on the order page, drawn by the page and never in a slot: a legal page (a rules screen),
 * the band after the footer, "How your contract is made" (folded above the total before the order button, open on the
 * terms page), the line naming the pages to read before ordering, and what the page says when the texts changed while
 * the diner ordered (`state/legal.ts`).
 *
 * A text is the kitchen's own small Markdown (legal-kit's `parse`): headings under the page's own title, paragraphs,
 * lists, and links to web, e-mail and phone addresses only. Every part is a text node: nothing of it is ever read as
 * markup. Styles are the page's classes (`diner.css`, `.jn-legal-*`, `.jn-band*`, `.jn-steps*`), on tokens.
 */
import type { Block, ContractSteps, Inline } from "@adminiumjs/legal-kit";
import { Fragment, useId, type MouseEvent, type ReactNode } from "react";

import { Icon } from "../components/Icon.tsx";
import { useI18n } from "../i18n/index.tsx";
import { Rich } from "../i18n/rich.tsx";
import { useVenue } from "../app/venue.ts";
import { ORDER_BUTTON } from "../legal/texts.ts";
import type { Tag } from "../manifest/labels.ts";
import { blocksOf, isLegalPage, openLegal, orderSteps, pageName, useLegal, written, writtenPages, type LegalPage as Page } from "../state/legal.ts";
import { goDiner, useUi } from "../state/ui.ts";
import { surfaceBase } from "../urlSync.ts";
import { pathOfRoute } from "./skin/kit.tsx";
import { NotFound } from "./Track.tsx";
import { DinerVisitLink } from "./Visits.tsx";

/** A line's words, its links as real links (a web address in a new tab). */
function Words({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((part, i) =>
        part.kind === "link" ? (
          <a key={i} href={part.href} className="jn-legal-a" {...(/^https?:/.test(part.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {part.text}
          </a>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

/** Blocks of the small Markdown, as text. `top` is the level of the page's own heading the text's headings sit under. */
export function LegalBlocks({ blocks, top = 1 }: { blocks: readonly Block[]; top?: 1 | 2 }) {
  return (
    <div className="jn-legal-text" dir="auto">
      {blocks.map((block, i) => {
        switch (block.kind) {
          case "heading": {
            // "#" and "##" are the text's own parts, one under the page's heading; "###" a part of a part.
            const level = Math.min(6, top + Math.max(1, block.level - 1));
            const H = `h${String(level)}` as "h2" | "h3" | "h4" | "h5";
            return (
              <H key={i} className="jn-legal-h">
                {block.text}
              </H>
            );
          }
          case "para":
            return (
              <p key={i}>
                <Words parts={block.text} />
              </p>
            );
          case "list": {
            const L = block.ordered ? "ol" : "ul";
            return (
              <L key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Words parts={item} />
                  </li>
                ))}
              </L>
            );
          }
        }
      })}
    </div>
  );
}

/** "How your contract is made", as legal-kit words it from the kitchen's facts: its title, then its list and lines. */
export function StepsSection({ steps }: { steps: ContractSteps }) {
  const id = useId();
  return (
    <section className="jn-steps" data-legal="contract-steps" aria-labelledby={id}>
      <h2 id={id} className="jn-steps-title">
        {steps.title}
      </h2>
      <LegalBlocks blocks={steps.blocks} top={2} />
    </section>
  );
}

/** The same above the total before the order button, folded to its title until the diner opens it. */
export function StepsFold() {
  const { locale } = useI18n();
  const steps = orderSteps(locale);
  return (
    <details className="jn-steps jn-steps--fold" data-legal="contract-steps">
      <summary className="jn-steps-sum">{steps.title}</summary>
      <LegalBlocks blocks={steps.blocks} top={2} />
    </details>
  );
}

/** A legal page's address under the order page's mount, for a new tab or a copied link. */
export function legalHrefOf(page: Page): string | undefined {
  const path = pathOfRoute(page);
  return typeof window === "undefined" || path === null ? undefined : `${surfaceBase(window.location.pathname, import.meta.env.BASE_URL)}${path}`;
}

/** A link to a legal page: its own address (a new tab, a copied link), and the page's own navigation on a plain click. */
export function LegalLink({ page, from = null, className = "jn-legal-a", current = false }: { page: Page; from?: "checkout" | null; className?: string; current?: boolean }) {
  const { locale } = useI18n();
  const onClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    openLegal(page, from);
  };
  return (
    <a href={legalHrefOf(page) ?? "#"} onClick={onClick} className={className} {...(current ? { "aria-current": "page" as const } : {})}>
      {pageName(page, locale)}
    </a>
  );
}

/** The written pages as links, one after another. */
function PageLinks({ pages, from }: { pages: readonly Page[]; from: "checkout" | null }): ReactNode {
  return pages.map((page, i) => (
    <Fragment key={page}>
      {i > 0 && " · "}
      <LegalLink page={page} from={from} />
    </Fragment>
  ));
}

/**
 * After the footer on every screen, outside every slot (`data-kit-band`, guarded by the skin contract): the kitchen's
 * legal pages, only those it has written, and "Visit counting" wherever the server counts something here (Adminium
 * 0.3.98). Nothing written: no band at all (the kit then draws "Visit counting" under the page itself).
 */
export function LegalBand() {
  const { t } = useI18n();
  const legal = useLegal((s) => s.legal);
  const view = useUi((s) => s.dinerView);
  const at = useUi((s) => s.page);
  const pages = writtenPages(legal);
  if (pages.length === 0) return null;
  return (
    <nav className="jn-band" data-kit-band="" data-legal-band="" aria-label={t("legal.band")}>
      <div className="jk-shell jn-band-in">
        {pages.map((page) => (
          <LegalLink key={page} page={page} className="jn-band-link" current={view === "legal" && at === page} />
        ))}
        <DinerVisitLink className="jn-band-link" />
      </div>
    </nav>
  );
}

/** Above the order button: the terms and the privacy notice to read first, those the kitchen has written. */
export function ReadFirst() {
  const { t } = useI18n();
  const legal = useLegal((s) => s.legal);
  const pages = writtenPages(legal).filter((page) => page !== "legal-notice");
  if (pages.length === 0) return null;
  return (
    <p className="jn-legal-read" data-legal="read-first">
      <Rich text={t("legal.read")} parts={{ pages: <PageLinks pages={pages} from="checkout" /> }} />
    </p>
  );
}

/**
 * The texts changed while the diner ordered: nothing is ordered, the page read them again, and says so with the pages
 * to read; the next press sends the version shown now.
 */
export function TermsMoved() {
  const { t, locale } = useI18n();
  const moved = useLegal((s) => s.moved);
  const legal = useLegal((s) => s.legal);
  if (!moved) return null;
  const pages = writtenPages(legal);
  return (
    <div id="jn-terms-moved" role="alert" className="jn-terms-moved" data-legal="terms-moved">
      <Icon name="info" size={15} className="jn-terms-moved-icon" />
      <span className="jn-terms-moved-words">
        <span>{t("legal.moved", { button: ORDER_BUTTON[locale as Tag] })}</span>
        {pages.length > 0 && (
          <span>
            <PageLinks pages={pages} from="checkout" />
          </span>
        )}
      </span>
    </div>
  );
}

/** A legal page (`legal/<page>`): a rules screen in the page's own faces, the text the kitchen wrote, and on the terms page how the contract is made. */
export function LegalPage() {
  const { t, locale } = useI18n();
  const venue = useVenue();
  const page = useUi((s) => s.page);
  const legal = useLegal((s) => s.legal);
  const from = useLegal((s) => s.from);
  if (!isLegalPage(page)) return <NotFound />;
  return (
    <div className="jn-view jk-shell">
      <div className="jn-legal-page" data-legal-page={page}>
        {from === "checkout" && (
          <button className="jn-nav jn-legal-back" onClick={() => goDiner("checkout")}>
            <Icon name="arrow-left" size={15} className="jk-flip" />
            {t("legal.back")}
          </button>
        )}
        <h1 className="jn-legal-title">{pageName(page, locale)}</h1>
        {written(legal, page) ? <LegalBlocks blocks={blocksOf(legal, page)} /> : <p className="jn-legal-none">{t("legal.missing", { kitchen: venue.name })}</p>}
        {page === "terms" && <StepsSection steps={orderSteps(locale)} />}
      </div>
    </div>
  );
}
