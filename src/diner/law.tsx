/**
 * The law in force on the order page (product research, not legal advice):
 *
 *   - `ContractButton`: the one button that places an order, in every way an
 *     order is placed (paid now, at pickup, by a gift card, and again at a new
 *     price). Its words are the locked "Order and pay" / "Zahlungspflichtig
 *     bestellen" (BGB 312j(3)), never the amount, in the app's own face and
 *     out of any skin's reach. They hold whatever the EU switch says.
 *   - `BeforeOrder`: above the button, while the kitchen's EU parts are on,
 *     the locked line that there is no right of withdrawal and the
 *     legal-guarantee box (the box carries the guarantee only); then, directly
 *     above the button, the amount in the app's mono figure and how it is paid.
 *   - `VatNote` and `useLaw`: "Prices include VAT." once per menu, list or
 *     sheet while the EU parts are on. The server works every figure out; the
 *     page only labels by `eu_on` and `vat_in_prices`.
 *
 * An install still on 0.3.3 that is served this page sends no `eu_on`: it
 * shows none of the EU parts and keeps its figures as they were. The button's
 * words still change: they cost nothing and send nothing new.
 */
import { ContractButton as KitContractButton } from "@adminiumjs/skin-kit/react";
import type { CSSProperties, ReactNode } from "react";

import { Icon } from "../components/Icon.tsx";
import { useI18n } from "../i18n/index.tsx";
import { guarantee, noWithdrawal, orderButton } from "../legal/texts.ts";
import { lawOf, type Law } from "../lib/vat.ts";
import { useDiner } from "../state/diner.ts";

export { vatInside } from "../lib/vat.ts";

export function useLaw(): Law {
  const settings = useDiner((s) => s.data?.settings);
  return lawOf(settings);
}

/** The page's language, and the kit's words written for it on the server: what the locked lines are read with. */
function useKitLanguage(): { tag: string; written: Readonly<Record<string, string>> } {
  const { locale, legal } = useI18n();
  return { tag: locale, written: legal };
}

/** "Prices include VAT." (or "Prices plus VAT." before the kitchen says its prices include it), once per menu or sheet, in EU mode only. */
export function VatNote({ style }: { style?: CSSProperties }) {
  const { t } = useI18n();
  const law = useLaw();
  if (!law.eu) return null;
  return (
    <p data-legal="vat-note" style={{ margin: 0, fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-semibold)", color: "var(--fg-muted)", ...style }}>
      {law.vatIn ? t("law.vat.in") : t("law.vat.plus")}
    </p>
  );
}

/**
 * The order button: every press that makes an order makes a duty to pay (paid now, at pickup, by a gift card, and
 * again at a new price), so it is the skin kit's own locked button (`ContractButton`, class `kit-contract`, mark
 * `data-kit-contract`): the law's words from `legal/texts.ts` in the page's language, never the amount (it stands in
 * mono directly above), drawn in the kitchen's own text face and its own colours (`--app-contract-*`, the accent in
 * force), which no skin, no slot and no translation file reaches. The icon says whether the money goes now (a lock)
 * or later (a tick). It is never natively disabled: blocked, it stays in the tab order, greyed out, and points at
 * the reason; busy, it keeps focus, says the order is on its way and swallows another press. Its layout and states
 * are the page's classes (`juniper.css`, `.jn-order`): `full` under the total, `again` in the prices-changed box.
 */
export function ContractButton({ onClick, disabled, busy, payNow, describedBy, size }: { onClick: () => void; disabled: boolean; busy: boolean; payNow: boolean; describedBy?: string | undefined; size: "full" | "again" }) {
  const { t } = useI18n();
  const { tag, written } = useKitLanguage();
  return (
    <KitContractButton type="button" className={`jn-btn jn-order jn-order--${size}${disabled ? " is-off" : ""}`} onClick={onClick} unavailable={disabled} busy={busy} {...(describedBy === undefined ? {} : { "aria-describedby": describedBy })} {...(busy ? {} : { icon: <Icon name={payNow ? "lock" : "check"} size={17} /> })}>
      {busy ? t("co.placing") : orderButton(tag, written)}
    </KitContractButton>
  );
}

/** The line that a takeaway order has no right of withdrawal: locked, in the page's language. */
export function NoWithdrawal() {
  const { tag, written } = useKitLanguage();
  return (
    <p data-legal="no-withdrawal" style={{ display: "flex", alignItems: "flex-start", gap: 8, margin: 0, fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-bold)", lineHeight: 1.5, color: "var(--fg)" }}>
      <Icon name="info" size={14} style={{ flex: "none", marginBlockStart: 2, color: "var(--accent-ink)" }} />
      <span>{noWithdrawal(tag, written)}</span>
    </p>
  );
}

/** The legal-guarantee box: its title (and, where the language is not an official EU one, that it is a translation) and two paragraphs. */
export function GuaranteeBox() {
  const { tag, written } = useKitLanguage();
  const box = guarantee(tag, written);
  return (
    <div data-legal="guarantee" role="note" style={{ display: "flex", flexDirection: "column", gap: 6, padding: "12px 14px", borderRadius: "var(--radius-block)", background: "var(--surface-2)", border: "1px solid var(--border-strong)", fontSize: "var(--text-xs)", lineHeight: 1.5, color: "var(--fg-muted)" }}>
      <strong style={{ fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-heavy)", color: "var(--fg)" }}>
        {box.title}
        {box.translation !== null && <span style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg-muted)" }}> · {box.translation}</span>}
      </strong>
      {box.paras.map((p) => (
        <p key={p} style={{ margin: 0 }}>
          {p}
        </p>
      ))}
    </div>
  );
}

/**
 * Directly above the order button: what the diner pays, in mono, and how; and in EU mode the locked line and the
 * guarantee box. `amount` is Adminium's figure (the total, or what a gift card leaves), `null` while it is checked.
 */
export function BeforeOrder({ label, amount, how, children }: { label: string; amount: string | null; how: string; children?: ReactNode }) {
  return (
    <div data-legal="before-order" style={{ display: "flex", flexDirection: "column", gap: 10, marginBlockStart: 16 }}>
      <EuLines />
      {children}
      {/* Last, directly above the button: the amount and how it is paid. */}
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontSize: "var(--text-md)", fontWeight: "var(--weight-heavy)", color: "var(--fg)" }}>{label}</span>
          {amount !== null && (
            <span className="jk-mono" data-legal="before-order-amount" style={{ marginInlineStart: "auto", fontSize: "var(--text-xl)", fontWeight: "var(--weight-semibold)", color: "var(--fg)", whiteSpace: "nowrap" }}>
              {amount}
            </span>
          )}
        </div>
        <span style={{ fontSize: "calc(var(--text-xs) + 0.5px)", lineHeight: 1.45, color: "var(--fg-muted)" }}>{how}</span>
      </div>
    </div>
  );
}

/** In EU mode: the locked line that there is no right of withdrawal, then the legal-guarantee box. Nothing outside it. */
export function EuLines() {
  const law = useLaw();
  if (!law.eu) return null;
  return (
    <>
      <NoWithdrawal />
      <GuaranteeBox />
    </>
  );
}
