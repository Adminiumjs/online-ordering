/**
 * The law in force, on the kitchen screen (product research, not legal advice). A manager's card under the header, on every tab, while
 * something needs their word; never a pause, and nothing for the kitchen role:
 *
 *   - No country set (and no word on selling in the EU): the order page shows
 *     the EU's lines for consumers until the manager says where the kitchen
 *     is. Saved straight into the kitchen's own country field (`home_country`).
 *   - The EU parts on and no word yet on how prices are typed:
 *       a kitchen from before 0.3.4 still adds tax on top (the update kept its
 *       figures as they were): "My prices already include VAT", or "Convert my
 *       prices" (a preview of every price at the rate the kitchen already adds,
 *       no rate to pick, then the conversion);
 *       a kitchen set up since is asked once, wherever it is ("Do your prices
 *       include VAT?" in the EU, "…include tax?" outside it), so a change of
 *       country never turns its prices' reading unseen;
 *       a menu shared with Point of Sale (which adds tax on top at the till), or
 *       converted once already, is never converted here.
 *   - A conversion stopped part way: finish it.
 *
 * An install still on 0.3.3 served this screen has none of these columns, and
 * shows no card.
 */
import { legalNeedLines } from "@adminiumjs/legal-kit";
import { useId, useState } from "react";

import { Icon } from "../components/Icon.tsx";
import { Modal } from "../components/Modal.tsx";
import { useI18n } from "../i18n/index.tsx";
import type { PlanLine } from "../lib/convert.ts";
import { canConvert, lawAsks } from "../lib/vat.ts";
import { answerVat, closeLawSheet, isManager, openResume, previewConversion, runConversion, saveCountry, useKitchen } from "../state/kitchen.ts";
import { toast } from "../state/ui.ts";
import { useKFmt } from "./fmt.ts";

const card = { flex: "none", display: "flex", alignItems: "flex-start", gap: 12, padding: "12px clamp(14px,2.2vw,24px)", background: "var(--info-soft, var(--surface-2))", borderBlockEnd: "1px solid var(--border)" } as const;
const titleStyle = { margin: 0, fontSize: 14, fontWeight: 800, letterSpacing: "-.01em", color: "var(--fg)" } as const;
const bodyStyle = { margin: "4px 0 0", maxWidth: "75ch", fontSize: 13, lineHeight: 1.55, color: "var(--fg-muted)" } as const;
const button = { display: "inline-flex", alignItems: "center", gap: 7, minHeight: 36, paddingInline: 13, borderRadius: 10, fontSize: 13, fontWeight: 800, cursor: "pointer" } as const;
const primary = { ...button, border: "none", background: "var(--accent)", color: "var(--accent-fg)" } as const;
const secondary = { ...button, border: "1px solid var(--border-strong)", background: "var(--surface)", color: "var(--fg)" } as const;

/** The country, typed as its two-letter code, its name read back in the screen's language. */
function CountryCard() {
  const { t, locale } = useI18n();
  const [code, setCode] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const upper = code.trim().toUpperCase();
  let name = "";
  try {
    name = /^[A-Z]{2}$/.test(upper) ? (new Intl.DisplayNames([locale], { type: "region" }).of(upper) ?? "") : "";
  } catch {
    name = "";
  }
  const known = name !== "" && name !== upper;
  const save = async () => {
    if (!known) {
      setBad(true);
      return;
    }
    setBusy(true);
    const ok = await saveCountry(upper);
    setBusy(false);
    toast(ok ? t("klaw.country.saved") : t("kitchen.hours.saveFailed"), ok ? "ok" : "warn");
  };
  return (
    <section aria-labelledby={`${id}-t`} data-law="country" style={card}>
      <Icon name="map-pin" size={16} style={{ flex: "none", marginBlockStart: 2, color: "var(--accent-ink)" }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 id={`${id}-t`} style={titleStyle}>
          {t("klaw.country.title")}
        </h2>
        <p style={bodyStyle}>{t("klaw.country.body")}</p>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, flexWrap: "wrap", marginBlockStart: 10 }}>
          <label htmlFor={`${id}-c`} style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 12, fontWeight: 700, color: "var(--fg-muted)" }}>
            {t("klaw.country.label")}
            <input
              id={`${id}-c`}
              className="jn-fld"
              value={code}
              maxLength={2}
              autoComplete="country"
              dir="ltr"
              onChange={(e) => {
                setCode(e.target.value.replace(/[^A-Za-z]/g, "").toUpperCase());
                setBad(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") void save();
              }}
              aria-invalid={bad}
              aria-describedby={`${id}-m`}
              style={{ width: 80, height: 36, paddingInline: 10, borderRadius: 9, border: `1px solid ${bad ? "var(--danger)" : "var(--border-strong)"}`, background: "var(--surface)", color: "var(--fg)", fontFamily: "var(--mono)", fontSize: 14, fontWeight: 600, textTransform: "uppercase" }}
            />
          </label>
          <button className="jn-btn" onClick={() => void save()} disabled={busy} style={primary}>
            {t("klaw.country.save")}
          </button>
        </div>
        <span id={`${id}-m`} aria-live="polite" style={{ display: "block", marginBlockStart: 6, fontSize: 12, fontWeight: 600, color: bad ? "var(--danger)" : "var(--fg-subtle)" }}>
          {bad ? t("klaw.country.bad") : known ? name : t("klaw.country.hint")}
        </span>
      </div>
    </section>
  );
}

/** How the menu's prices are typed: asked of a kitchen from before 0.3.4 (convert, or "already"), and once of one set up since. */
function VatCard({ kind }: { kind: "old" | "new" }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  const settings = useKitchen((s) => s.settings);
  const shared = useKitchen((s) => s.menuShared);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const rate = fmt.percent(settings?.["tax_rate"] ?? 0);
  // A menu shared with Point of Sale, which adds tax on top at the till, is never converted here; nor a menu converted once.
  const convertible = canConvert(settings, shared);
  // A kitchen set up since 0.3.4 is asked as its prices are read now: with VAT inside (in the EU), or tax on top.
  const readInside = Number(settings?.["vat_in_prices"]) === 1;
  const answer = async (mode: "included" | "added") => {
    setBusy(true);
    const ok = await answerVat(mode);
    setBusy(false);
    toast(ok ? (mode === "included" ? t("klaw.vat.savedIn") : t("klaw.vat.savedAdded")) : t("kitchen.hours.saveFailed"), ok ? "ok" : "warn");
  };
  const convert = async () => {
    setBusy(true);
    const ok = await previewConversion();
    setBusy(false);
    if (!ok) toast(t("kitchen.hours.saveFailed"), "warn");
  };
  return (
    <section aria-labelledby={`${id}-t`} data-law={`vat-${kind}`} style={card}>
      <Icon name="receipt" size={16} style={{ flex: "none", marginBlockStart: 2, color: "var(--accent-ink)" }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 id={`${id}-t`} style={titleStyle}>
          {kind === "old" ? t("klaw.vat.old.title") : readInside ? t("klaw.vat.new.title") : t("klaw.tax.new.title")}
        </h2>
        <p style={bodyStyle}>{kind === "old" ? t("klaw.vat.old.body", { rate }) : readInside ? t("klaw.vat.new.body", { rate }) : t("klaw.tax.new.body", { rate })}</p>
        {kind === "old" && shared && <p style={{ ...bodyStyle, fontWeight: 700, color: "var(--warn)" }}>{t("klaw.vat.shared")}</p>}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBlockStart: 10 }}>
          {kind === "old" ? (
            <>
              {convertible && (
                <button className="jn-btn" onClick={() => void convert()} disabled={busy} style={primary}>
                  {t("klaw.vat.convert")}
                </button>
              )}
              <button className="jn-gi" onClick={() => void answer("included")} disabled={busy} style={convertible ? secondary : primary}>
                {t("klaw.vat.already")}
              </button>
            </>
          ) : (
            <>
              <button className="jn-btn" onClick={() => void answer("included")} disabled={busy} style={primary}>
                {readInside ? t("klaw.vat.yes") : t("klaw.tax.yes")}
              </button>
              <button className="jn-gi" onClick={() => void answer("added")} disabled={busy} style={secondary}>
                {t("klaw.vat.no")}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function ResumeCard() {
  const { t } = useI18n();
  const id = useId();
  return (
    <section aria-labelledby={`${id}-t`} data-law="resume" style={{ ...card, background: "var(--warn-soft)" }}>
      <Icon name="triangle-alert" size={16} style={{ flex: "none", marginBlockStart: 2, color: "var(--warn)" }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 id={`${id}-t`} style={titleStyle}>
          {t("klaw.resume.title")}
        </h2>
        <p style={bodyStyle}>{t("klaw.resume.body")}</p>
        <button className="jn-btn" onClick={openResume} style={{ ...primary, marginBlockStart: 10 }}>
          {t("klaw.resume.go")}
        </button>
      </div>
    </section>
  );
}

/**
 * The legal texts the order page still needs, as Adminium says them for this install (the texts needed with none
 * published, a business not named), in the legal kit's words (the same as Studio's card, every language), then where
 * they are written. Never a pause: orders are taken all the same.
 */
function LegalNeedsCard() {
  const { locale } = useI18n();
  const needs = useKitchen((s) => s.legalNeeds);
  const id = useId();
  const words = legalNeedLines(needs, locale);
  if (words === null) return null;
  return (
    <section aria-labelledby={`${id}-t`} data-law="legal-needs" style={card}>
      <Icon name="shield-alert" size={16} style={{ flex: "none", marginBlockStart: 2, color: "var(--accent-ink)" }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 id={`${id}-t`} style={titleStyle}>
          {words.title}
        </h2>
        <ul style={{ ...bodyStyle, paddingInlineStart: 18 }}>
          {words.lines.map((line) => (
            <li key={line.key} data-need={line.key}>
              {line.text}
            </li>
          ))}
        </ul>
        <p style={bodyStyle}>{words.where}</p>
      </div>
    </section>
  );
}

/** The cards a manager is asked by, under the kitchen's header. Nothing for the kitchen role, nor on an install not updated. */
export function LawCards() {
  const settings = useKitchen((s) => s.settings);
  if (!isManager()) return null;
  const asks = lawAsks(settings);
  return (
    <>
      <LegalNeedsCard />
      {asks.resume && <ResumeCard />}
      {asks.country && <CountryCard />}
      {asks.vat !== null && <VatCard kind={asks.vat} />}
      <ConvertSheet />
    </>
  );
}

const cell = { padding: "8px 10px", borderBlockEnd: "1px solid var(--border)", textAlign: "start" } as const;
const figure = { ...cell, textAlign: "end", fontFamily: "var(--mono)", fontWeight: 600, whiteSpace: "nowrap" } as const;

/** The preview of every price, the rate per row and the new price; then the run, and how it ended. */
function ConvertSheet() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const sheet = useKitchen((s) => s.lawSheet);
  const titleId = useId();
  if (sheet === null) return null;
  const name = (line: PlanLine) => (line.option === undefined ? line.name : t("klaw.convert.option", { dish: line.name, option: line.option }));
  const go = async () => {
    const ok = await runConversion();
    if (ok) toast(t("klaw.vat.savedIn"), "ok");
  };
  return (
    <Modal labelledBy={titleId} width={640} z={700} tall onClose={closeLawSheet}>
      <div className="jn-scroll" role="region" aria-labelledby={titleId} tabIndex={0} style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 22 }}>
        <h2 id={titleId} style={{ margin: 0, fontSize: 20, fontWeight: 800, letterSpacing: "-.03em" }}>
          {sheet.done ? t("klaw.vat.savedIn") : sheet.resume ? t("klaw.resume.title") : t("klaw.convert.title")}
        </h2>
        {!sheet.done && <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.55, color: "var(--fg-muted)" }}>{sheet.resume ? t("klaw.resume.body") : t("klaw.convert.body")}</p>}
        {sheet.failed && (
          <p role="alert" style={{ margin: "12px 0 0", padding: "10px 12px", borderRadius: 10, background: "var(--danger-soft)", color: "var(--danger)", fontSize: 13, fontWeight: 700, lineHeight: 1.5 }}>
            {t("klaw.convert.failed")}
          </p>
        )}
        {sheet.kept.map((k) => (
          <p key={k} style={{ margin: "8px 0 0", fontSize: 12.5, fontWeight: 600, color: "var(--warn)" }}>
            {t("klaw.convert.kept", { name: k })}
          </p>
        ))}
        {sheet.done ? null : sheet.plan.lines.length === 0 ? (
          <p style={{ margin: "16px 0 0", fontSize: 13.5, color: "var(--fg-muted)" }}>{t("klaw.convert.none")}</p>
        ) : (
          <table style={{ width: "100%", marginBlockStart: 14, borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ color: "var(--fg-muted)", fontSize: 12 }}>
                <th scope="col" style={cell}>
                  {t("klaw.convert.item")}
                </th>
                <th scope="col" style={{ ...cell, textAlign: "end" }}>
                  {t("klaw.convert.now")}
                </th>
                <th scope="col" style={{ ...cell, textAlign: "end" }}>
                  {t("klaw.convert.rate")}
                </th>
                <th scope="col" style={{ ...cell, textAlign: "end" }}>
                  {t("klaw.convert.new")}
                </th>
              </tr>
            </thead>
            <tbody>
              {sheet.plan.lines.map((line) => (
                <tr key={`${line.table}-${String(line.id)}`}>
                  <th scope="row" style={{ ...cell, fontWeight: 700 }}>
                    <bdi>{name(line)}</bdi>
                  </th>
                  <td style={figure}>{fmt.money(line.from)}</td>
                  <td style={figure}>{fmt.percent(sheet.plan.rate)}</td>
                  <td style={{ ...figure, color: "var(--fg)" }}>{fmt.money(line.to)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10, flexWrap: "wrap", padding: "14px 22px 18px", borderBlockStart: "1px solid var(--border)", background: "var(--surface-2)" }}>
        <button className="jn-gi" onClick={closeLawSheet} disabled={sheet.busy} style={secondary}>
          {sheet.done ? t("shell.close") : t("kpay.cancel")}
        </button>
        {sheet.done ? null : Number(sheet.plan.rate) === 0 && !sheet.resume ? (
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--fg-muted)" }}>{t("klaw.rateZero")}</span>
        ) : (
          <button className="jn-btn" onClick={() => void go()} disabled={sheet.busy || sheet.plan.lines.length === 0} style={primary}>
            {sheet.busy ? t("klaw.convert.busy") : sheet.resume ? t("klaw.resume.go") : t("klaw.convert.go")}
          </button>
        )}
      </div>
    </Modal>
  );
}
