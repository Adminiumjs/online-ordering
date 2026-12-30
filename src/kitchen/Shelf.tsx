/**
 * The pickup shelf: every ready bag by number, how long it has waited, what
 * to collect, and the hand-off. Below it, for someone who may give money back,
 * what was handed over today and any earlier order by its number.
 */
import { useId, useState } from "react";

import { Icon } from "../components/Icon.tsx";
import { useNow } from "../data/sources.ts";
import { useI18n } from "../i18n/index.tsx";
import { costs, dayOf, kToday, num, openNumbered, useKitchen, NO_CARD, owed } from "../state/kitchen.ts";
import { useUi } from "../state/ui.ts";
import { paidOnline, useBoard } from "./Board.tsx";
import { isDelivery } from "../lib/delivery.ts";
import { DeliveryTag, stopWord } from "./Delivery.tsx";
import { useKFmt } from "./fmt.ts";
import { advance } from "./moves.ts";

export function Shelf() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const now = useNow();
  const dark = useUi((s) => s.theme) === "dark";
  const ready = useBoard().filter((o) => o.order["status"] === "ready");
  return (
    <div style={{ maxWidth: 900 }}>
      <h2 style={{ margin: 0, fontSize: "clamp(19px,2.4vw,24px)", fontWeight: 800, letterSpacing: "-.03em" }}>{t("kitchen.shelf.title")}</h2>
      <p style={{ margin: "9px 0 0", maxWidth: "60ch", fontSize: 13.5, lineHeight: 1.6, color: "var(--fg-muted)", textWrap: "pretty" }}>{t("kitchen.shelf.intro")}</p>
      {ready.length === 0 && <div style={{ marginBlockStart: 20, padding: "44px 24px", border: "1px dashed var(--border-strong)", borderRadius: 18, textAlign: "center", fontSize: 13.5, fontWeight: 600, color: "var(--fg-subtle)" }}>{t("kitchen.shelf.empty")}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 14, marginBlockStart: 20 }}>
        {ready.map((order) => {
          const o = order.order;
          const past = Math.floor((now - Date.parse(String(o["pickup_at"]))) / 60_000);
          const brought = isDelivery(o);
          const late = past >= 30;
          const stop = brought ? stopWord(t, fmt, o) : null;
          const onShelf = Math.max(0, Math.floor((now - Date.parse(String(o["ready_at"] ?? o["pickup_at"]))) / 60_000));
          const items = num(o["item_count"], order.lines.reduce((n, l) => n + num(l["qty"], 1), 0));
          return (
            <div key={o.id} style={{ display: "flex", flexDirection: "column", gap: 12, padding: 18, borderRadius: 17, background: "var(--surface)", border: `1px solid ${late ? "var(--warn)" : "var(--pos-soft)"}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <span className="jk-mono" style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-.02em" }}>
                  {t("confirm.number", { number: String(o["number"]) })}
                </span>
                {brought && <DeliveryTag />}
                <span style={{ marginInlineStart: "auto", padding: late ? "4px 9px" : 0, borderRadius: 999, background: late ? "var(--warn-soft)" : "transparent", color: late ? "var(--warn)" : "var(--fg-subtle)", fontSize: 11.5, fontWeight: late ? 800 : 600 }}>
                  {late ? t("kitchen.shelf.late", { minutes: fmt.number(past) }) : t("kitchen.shelf.waiting", { minutes: fmt.number(onShelf) })}
                </span>
              </div>
              <div>
                <bdi style={{ display: "block", fontSize: 15, fontWeight: 800, letterSpacing: "-.022em" }}>{String(o["name"] ?? "")}</bdi>
                <span style={{ display: "block", marginBlockStart: 3, fontSize: 12.5, color: "var(--fg-muted)" }}>
                  {t("kitchen.shelf.items", { count: fmt.number(items) }, items)} · {t(brought ? "kdoor.readyBy" : "kitchen.pickup").toLocaleLowerCase()}{" "}
                  <span className="jk-mono" style={{ fontWeight: 600 }}>
                    {fmt.time(String(o["pickup_at"]))}
                  </span>
                </span>
                {brought && (
                  <span style={{ display: "block", marginBlockStart: 3, fontSize: 12.5, color: "var(--fg-muted)" }}>
                    <bdi>{String(o["area_name"] ?? "")}</bdi>
                    {stop !== null && <> · {stop}</>}
                  </span>
                )}
              </div>
              {paidOnline(o) ? (
                // Paid online: nothing to collect, and the shelf says so.
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 11, background: "var(--pos-soft)", color: "var(--pos)" }}>
                  <Icon name="check-circle-2" size={14} />
                  <span style={{ fontSize: 12.5, fontWeight: 700 }}>{t("pay.paid")}</span>
                  <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 17, fontWeight: 600 }}>
                    {fmt.money(costs(o))}
                  </span>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "10px 12px", borderRadius: 11, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--fg-muted)" }}>{t("kitchen.collect")}</span>
                  <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 17, fontWeight: 600 }}>
                    {fmt.money(owed(o))}
                  </span>
                </div>
              )}
              <div style={{ display: "flex", gap: 9 }}>
                <button className="jn-btn" onClick={() => (brought ? void advance(t, fmt, o.id, "ready", "on_way") : useKitchen.setState({ handoff: { id: o.id, paid: null, busy: false, card: NO_CARD } }))} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 12, border: "none", background: "var(--pos)", color: dark ? "#0f0f14" : "#ffffff", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
                  <Icon name={brought ? "truck" : "scan-line"} size={16} />
                  {t(brought ? "kdoor.btn.give" : "kitchen.btn.handOff")}
                </button>
                <button className="jn-gi jk-iconbtn" onClick={() => useKitchen.setState({ ticket: o.id })} aria-label={t("kitchen.openTicketShort", { number: String(o["number"]) })} title={t("kitchen.openTicketShort", { number: String(o["number"]) })} style={{ width: 46, height: 46, borderRadius: 12, borderColor: "var(--border-strong)" }}>
                  <Icon name="receipt-text" size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <HandedOver />
    </div>
  );
}

/** The orders picked up today, the last first, and a field that opens any other by its number: only for whoever may give money back. */
function HandedOver() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const now = useNow();
  const payments = useKitchen((s) => s.payments);
  const orders = useKitchen((s) => s.orders);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<"none" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useId();
  if (payments.counter !== true && !payments.refund) return null;
  const today = kToday(now);
  const done = orders.filter((o) => (o.order["status"] === "picked_up" || o.order["status"] === "delivered") && dayOf(o) === today).sort((a, b) => Date.parse(String(b.order["picked_up_at"] ?? 0)) - Date.parse(String(a.order["picked_up_at"] ?? 0)));
  const open = async () => {
    setBusy(true);
    const said = await openNumbered(typed);
    setBusy(false);
    setError(said === "open" ? null : said);
    if (said === "open") setTyped("");
  };
  return (
    <section style={{ marginBlockStart: 34 }}>
      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, letterSpacing: "-.02em" }}>{t("kitchen.done.title")}</h3>
      <p style={{ margin: "7px 0 0", maxWidth: "60ch", fontSize: 13, lineHeight: 1.6, color: "var(--fg-muted)", textWrap: "pretty" }}>{t("kitchen.done.intro")}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void open();
        }}
        style={{ display: "flex", alignItems: "flex-end", gap: 10, flexWrap: "wrap", marginBlockStart: 14 }}
      >
        <div>
          <label htmlFor={field} style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBlockEnd: 7 }}>
            {t("kitchen.done.number")}
          </label>
          <input
            id={field}
            className="jn-fld jk-mono"
            dir="ltr"
            autoComplete="off"
            maxLength={20}
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setError(null);
            }}
            aria-invalid={error === "none"}
            aria-describedby={error === null ? undefined : `${field}-msg`}
            style={{ width: 160, height: 38, paddingInline: 11, borderRadius: 10, border: `1px solid ${error === "none" ? "var(--danger)" : "var(--border-strong)"}`, background: "var(--surface)", color: "var(--fg)", fontSize: 14 }}
          />
        </div>
        <button type="submit" className="jn-gi jk-btn-ghost" disabled={busy || typed.trim() === ""} aria-busy={busy} style={{ height: 38, padding: "0 16px", borderRadius: 10, fontSize: 13 }}>
          {t("kpay.openOrder")}
        </button>
        {error !== null && (
          <span id={`${field}-msg`} role="alert" style={{ flexBasis: "100%", fontSize: 12, fontWeight: 600, color: "var(--danger)" }}>
            {t(error === "none" ? "kitchen.done.none" : "kitchen.done.failed")}
          </span>
        )}
      </form>
      {done.length > 0 && (
        <ul style={{ listStyle: "none", margin: "14px 0 0", padding: 0 }}>
          {done.map((order) => {
            const o = order.order;
            const number = String(o["number"]);
            return (
              <li key={o.id} style={{ display: "flex", alignItems: "center", gap: 12, paddingBlock: 9, borderBlockEnd: "1px solid var(--border)", fontSize: 13.5 }}>
                <span className="jk-mono" style={{ fontWeight: 600 }}>
                  {t("confirm.number", { number })}
                </span>
                <bdi style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 700 }}>{String(o["name"] ?? "")}</bdi>
                {o["picked_up_at"] ? <span className="jk-mono" style={{ fontSize: 12.5, color: "var(--fg-muted)" }}>{fmt.time(String(o["picked_up_at"]))}</span> : null}
                <span className="jk-mono" style={{ fontWeight: 600 }}>{fmt.money(o["collected"] ?? o["total"])}</span>
                <button className="jn-gi jk-iconbtn" onClick={() => useKitchen.setState({ ticket: o.id })} aria-label={t("kitchen.openTicketShort", { number })} title={t("kitchen.openTicketShort", { number })} style={{ width: 38, height: 38, borderRadius: 10, borderColor: "var(--border-strong)" }}>
                  <Icon name="receipt-text" size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
