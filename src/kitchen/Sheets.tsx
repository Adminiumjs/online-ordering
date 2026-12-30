/**
 * What opens over the kitchen: an order's ticket (with Print), cancelling it
 * with a reason the diner reads, handing it over with how it was paid, and
 * tomorrow's pre-orders.
 *
 * An order paid online says so on its ticket ("Online · Stripe") and needs no
 * payment step at the hand-over. Someone who may refund sees Refund on it:
 * two steps (the amount and why, then one sentence), written as the kitchen's
 * own refund row, which Adminium sends back through the service the payment
 * came by. What the counter itself took is given back by hand: the same two
 * steps write down how much, how and why, and move no money. A paid order
 * cancelled whose money is still held shows "Refund owed". Nobody else sees
 * anything extra.
 */
import { useEffect, useId, useRef, useState } from "react";

import { Icon, type IconName } from "../components/Icon.tsx";
import { PointsMark } from "../components/PointsMark.tsx";
import { Modal } from "../components/Modal.tsx";
import { Switch } from "../components/Switch.tsx";
import { Bdi } from "../components/Bdi.tsx";
import type { OrderWithLines } from "../data/ports.ts";
import type { Row } from "../data/wire.ts";
import { sources, useNow } from "../data/sources.ts";
import type { GuestPoints } from "../data/points.ts";
import { useI18n, type TFunction } from "../i18n/index.tsx";
import { firstName, maskEmail, telHref, type Formatter } from "../lib/format.ts";
import { storedOptionsText, type MenuModel } from "../lib/menu.ts";
import { addDays, venueDay } from "../lib/venueTime.ts";
import {
  BOARD,
  nextOf,
  atCounter,
  cancelOrder,
  confirmRefund,
  dayOf,
  editRefund,
  handOff,
  kToday,
  markSoldOut,
  nextRefundStep,
  num,
  onlinePayment,
  refundOwed,
  costs,
  everPaid,
  startGiveBack,
  startRefund,
  useKitchen,
  type BoardState,
  type CancelDraft,
  NO_CARD,
  checkHandoffCard,
  owed,
  setHandoffCard,
  takeHandoffCard,
} from "../state/kitchen.ts";
import { mailable } from "../lib/plainText.ts";
import { toast, useUi } from "../state/ui.ts";
import { LineList, PaidTag, PhoneTag, paidOnline } from "./Board.tsx";
import { addressLine, isDelivery } from "../lib/delivery.ts";
import { Cautions, DeliveryTag, TicketAddress } from "./Delivery.tsx";
import { useKFmt } from "./fmt.ts";
import { advance, sayRefused, word } from "./moves.ts";

const TONES: Record<string, string> = { placed: "info", confirmed: "accent", preparing: "warn", ready: "pos", on_way: "accent", cancelled: "danger", not_collected: "warn" };

function StatusChip({ status, brought = false }: { status: string; brought?: boolean }) {
  const { t } = useI18n();
  const tone = TONES[status];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", padding: "6px 12px", borderRadius: 999, background: tone === undefined ? "var(--surface-3)" : `var(--${tone}-soft)`, color: tone === undefined ? "var(--fg-muted)" : tone === "accent" ? "var(--accent-ink)" : `var(--${tone})`, fontSize: 11.5, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase" }}>
      {word(t, status, brought)}
    </span>
  );
}

/** "Today, Tuesday, July 28" on the kitchen's calendar. */
function dayLine(t: TFunction, fmt: Formatter, instant: string, today: string): string {
  const d = venueDay(instant, fmt.zone);
  const w = d === today ? t("pick.today") : d === addDays(today, 1) ? t("pick.tomorrow") : null;
  return w === null ? fmt.dayLong(d) : t("track.dayWord", { word: w, date: fmt.dayLong(d) });
}

/** The ticket as paper: an 80 mm page the browser prints, in the page's language. */
function printTicket(t: TFunction, fmt: Formatter, order: OrderWithLines, venue: string, menu: MenuModel | null, today: string): void {
  const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const o = order.order;
  const lines = order.lines
    .map((l) => {
      const mods = storedOptionsText(menu, l.options);
      return `<tr><td class="q">×${esc(num(l["qty"], 1))}</td><td><b>${esc(l["name"])}</b>${mods ? `<div>${esc(mods)}</div>` : ""}${l["note"] ? `<div class="n">${esc(l["note"])}</div>` : ""}</td></tr>`;
    })
    .join("");
  const dir = document.documentElement.dir === "rtl" ? "rtl" : "ltr";
  const html = `<!doctype html><html lang="${esc(document.documentElement.lang)}" dir="${dir}"><head><meta charset="utf-8"><title>#${esc(o["number"])}</title><style>@page{margin:6mm}body{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12px;margin:0;padding:8px;width:280px;color:#000}h1{font-size:30px;margin:0}td{vertical-align:top;padding:4px 0}.q{width:36px;font-weight:700}.n{font-weight:700}div{margin-top:2px}hr{border:0;border-top:1px dashed #000;margin:10px 0}</style></head><body><div>${esc(venue)}${o["channel"] === "phone" ? ` · ${esc(t("kitchen.phone"))}` : ""}</div><h1>#${esc(o["number"])}</h1><div><b>${esc(o["name"])}</b></div><div>${esc(t(isDelivery(o) ? "kdoor.readyBy" : "kitchen.pickup"))} ${esc(fmt.time(String(o["pickup_at"])))} · ${esc(dayLine(t, fmt, String(o["pickup_at"]), today))}</div><div>${esc(t("kitchen.ticket.placed"))} ${esc(fmt.time(String(o["placed_at"] ?? "")))}</div>${isDelivery(o) ? `<hr><div class="n">${esc(t("kdoor.tag"))} · ${esc(o["area_name"])}</div><div>${esc(addressLine(o))}</div>${o["phone"] ? `<div>${esc(o["phone"])}</div>` : ""}${o["door_note"] ? `<div>${esc(o["door_note"])}</div>` : ""}${o["deliver_at"] ? `<div>${esc(t("kdoor.at"))} ${esc(fmt.time(String(o["deliver_at"])))}</div>` : ""}` : ""}${o["note"] ? `<hr><div class="n">${esc(o["note"])}</div>` : ""}<hr><table>${lines}</table><hr><div><b>${esc(everPaid(o) > 0 && !paidOnline(o) ? t("kitchen.collect") : t("totals.total"))} ${esc(fmt.money(paidOnline(o) ? costs(o) : owed(o)))}</b> · ${esc(paidOnline(o) ? t("kpay.paidOnline") : everPaid(o) > 0 && owed(o) <= 0 ? t("kitchen.handoff.paidAll") : t(isDelivery(o) ? "kdoor.payAtDoor" : "kitchen.ticket.payAtPickup"))}</div></body></html>`;
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;inset-inline-end:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument ?? frame.contentWindow?.document;
  if (doc === undefined || doc === null) return;
  doc.open();
  doc.write(html);
  doc.close();
  toast(t("kitchen.ticket.printing", { number: String(o["number"]) }));
  setTimeout(() => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      // No printer dialog here: nothing else to do.
    }
    setTimeout(() => frame.remove(), 1500);
  }, 120);
}

export function Ticket() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const now = useNow();
  const id = useKitchen((s) => s.ticket);
  const order = useKitchen((s) => s.orders.find((o) => o.order.id === s.ticket) ?? (s.found?.order.id === s.ticket ? s.found : undefined));
  const menu = useKitchen((s) => s.menu);
  const venue = String(useKitchen((s) => s.settings?.["venue_name"]) ?? "");
  const payments = useKitchen((s) => s.payments);
  const refundButton = useRef<HTMLButtonElement | null>(null);
  const counterButton = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  if (id === null || order === undefined) return null;
  const o = order.order;
  // Paid online: the payment that still holds money, what is owed back of a cancelled order, and whether this person may refund.
  const online = onlinePayment(order);
  const onlineAny = (order.payments ?? []).find((p) => p["method"] === "online") ?? null;
  const owedBack = refundOwed(order);
  const mayRefund = payments.on && payments.refund && online !== null;
  // …and whether what the counter took may be given back, which is written down here and moves no money.
  const mayGiveBack = payments.counter === true && atCounter(order) > 0;
  const refunds = (order.refunds ?? []).filter((r) => r["method"] === "online" || r["method"] === "cash" || r["method"] === "card");
  const status = String(o["status"]);
  const today = kToday(now);
  const close = () => useKitchen.setState({ ticket: null });
  const brought = isDelivery(o);
  const onWay = status === "on_way";
  const onBoard = onWay || (BOARD as readonly string[]).includes(status);
  const stamps: { key: string; at: unknown; by: unknown }[] = [
    { key: "confirmed", at: o["confirmed_at"], by: o["confirmed_by"] },
    { key: "preparing", at: o["preparing_at"], by: null },
    { key: "ready", at: o["ready_at"], by: o["ready_by"] },
    { key: "on_way", at: o["on_way_at"], by: null },
    { key: brought ? "delivered" : "picked_up", at: o["picked_up_at"], by: o["picked_up_by"] },
    { key: "cancelled", at: o["cancelled_at"], by: o["cancel_code"] === "self" ? t("kitchen.ticket.byDiner") : o["cancel_code"] === "closed" ? null : o["cancelled_by"] },
    { key: "not_collected", at: o["not_collected_at"], by: null },
  ].filter((s) => s.at !== null && s.at !== undefined && s.at !== "");
  const next = () => {
    if (onWay || (status === "ready" && !brought)) useKitchen.setState({ handoff: { id: o.id, paid: null, busy: false, card: NO_CARD } });
    else {
      close();
      void advance(t, fmt, o.id, status, nextOf(o, status as BoardState));
    }
  };
  const phone = o["phone"] ? String(o["phone"]) : null;
  return (
    <Modal labelledBy={titleId} width={540} z={520} onClose={close}>
      <div style={{ flex: "none", display: "flex", alignItems: "center", gap: 11, padding: "18px 20px", borderBlockEnd: "1px solid var(--border)" }}>
        <h2 id={titleId} className="jk-mono" style={{ margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: "-.02em" }}>
          {t("confirm.number", { number: String(o["number"]) })}
        </h2>
        <StatusChip status={status} brought={brought} />
        {brought && <DeliveryTag />}
        {o["channel"] === "phone" && <PhoneTag />}
        {paidOnline(o) && <PaidTag />}
        {payments.on && owedBack > 0 && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 999, background: "var(--warn-soft)", color: "var(--warn)", fontSize: 11.5, fontWeight: 800 }}>
            <Icon name="alert-circle" size={12} />
            {t("kpay.owedAmount", { amount: fmt.money(owedBack) })}
          </span>
        )}
        <button className="jn-gi jk-iconbtn is-sm" onClick={close} aria-label={t("shell.close")} style={{ marginInlineStart: "auto" }}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="jn-scroll" style={{ flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden", padding: "18px 20px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(172px,1fr))", gap: 11 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 5, padding: "14px 15px", borderRadius: 13, background: "var(--surface-2)", border: "1px solid var(--border)", minWidth: 0 }}>
            <span className="jk-kicker">{t("kitchen.ticket.customer")}</span>
            <bdi style={{ fontSize: 14.5, fontWeight: 800, letterSpacing: "-.02em" }}>{String(o["name"] ?? "")}</bdi>
            {phone !== null ? (
              <a href={telHref(phone)} className="jn-gi" style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, height: 30, paddingInline: 10, borderRadius: 9, border: "1px solid var(--border-strong)", background: "var(--surface)", color: "var(--fg)", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>
                <Icon name="phone" size={13} />
                {t("kitchen.ticket.call")}
                <span className="jk-mono" style={{ fontWeight: 500, color: "var(--fg-muted)" }}>
                  <Bdi>{phone}</Bdi>
                </span>
              </a>
            ) : (
              <span style={{ fontSize: 12, color: "var(--fg-subtle)" }}>{t("kitchen.ticket.noPhone")}</span>
            )}
            <span className="jk-mono" style={{ fontSize: 11, color: "var(--fg-subtle)", overflow: "hidden", textOverflow: "ellipsis" }}>
              {o["email"] ? String(o["email"]) : t("kitchen.ticket.noEmail")}
            </span>
            {o["email"] ? <GuestPointsLine email={String(o["email"])} status={status} /> : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "14px 15px", borderRadius: 13, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
            <span className="jk-kicker">{t(brought ? "kdoor.readyBy" : "confirm.pickup")}</span>
            <span className="jk-mono" style={{ fontSize: 16, fontWeight: 600 }}>
              {fmt.time(String(o["pickup_at"]))}
            </span>
            {brought && Boolean(o["deliver_at"]) && (
              <span style={{ fontSize: 12.5, fontWeight: 700 }}>
                {t("kdoor.at")} <span className="jk-mono">{fmt.time(String(o["deliver_at"]))}</span>
              </span>
            )}
            <span style={{ fontSize: 12, color: "var(--fg-muted)" }}>{dayLine(t, fmt, String(o["pickup_at"]), today)}</span>
            {o["placed_at"] ? (
              <span style={{ fontSize: 12, color: "var(--fg-subtle)" }}>
                {t("kitchen.ticket.placed")}{" "}
                <span className="jk-mono">{fmt.time(String(o["placed_at"]))}</span>
              </span>
            ) : null}
          </div>
        </div>
        {brought && <TicketAddress order={order} />}
        {brought && (
          <div style={{ marginBlockStart: 14, marginBlockEnd: -11 }}>
            <Cautions order={order} />
          </div>
        )}
        {o["note"] ? (
          <div className="jk-notice" style={{ marginBlockStart: 14, background: "var(--warn-soft)", color: "var(--warn)" }}>
            <Icon name="message-square" size={14} style={{ marginBlockStart: 1 }} />
            <span><bdi>{String(o["note"])}</bdi></span>
          </div>
        ) : null}
        {status === "cancelled" && o["cancel_code"] !== "self" && (
          <div className="jk-notice" style={{ marginBlockStart: 14, background: "var(--danger-soft)", color: "var(--danger)" }}>
            <Icon name="circle-slash" size={14} style={{ marginBlockStart: 1 }} />
            <span>{cancelWords(t, order)}</span>
          </div>
        )}
        <span className="jk-kicker" style={{ display: "block", marginBlockStart: 20 }}>
          {t("kitchen.ticket.lines")}
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: 11, marginBlockStart: 12 }}>
          <LineList order={order} size="ticket" />
        </div>
        {stamps.length > 0 && (
          <>
            <span className="jk-kicker" style={{ display: "block", marginBlockStart: 20 }}>
              {t("kitchen.ticket.timeline")}
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBlockStart: 12 }}>
              {stamps.map((s) => (
                <span key={s.key} style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "6px 11px", borderRadius: 9, background: "var(--surface-2)", border: "1px solid var(--border)", fontSize: 12, fontWeight: 700, color: "var(--fg-muted)" }}>
                  {s.key === "cancelled" && o["cancel_code"] === "closed" ? t("kitchen.ticket.cancelledAtClosing") : word(t, s.key, brought)}
                  <span className="jk-mono" style={{ fontWeight: 600, color: "var(--fg)" }}>
                    {fmt.time(String(s.at))}
                  </span>
                  {s.by ? <span style={{ color: "var(--fg-subtle)" }}>{String(s.by)}</span> : null}
                </span>
              ))}
            </div>
          </>
        )}
        {onlineAny !== null ? (
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBlockStart: 18, paddingBlockStart: 14, borderBlockStart: "1px solid var(--border)" }}>
            <span style={{ fontSize: 13, fontWeight: 800 }}>{t("totals.total")}</span>
            <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 16, fontWeight: 600 }}>
              {fmt.money(o["total"])}
            </span>
            <span style={{ fontSize: 12.5, color: "var(--fg-muted)" }}>· {t("kpay.online")}</span>
            <ProviderChip provider={onlineAny["provider"]} />
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBlockStart: 18, paddingBlockStart: 14, borderBlockStart: "1px solid var(--border)" }}>
            <span style={{ fontSize: 13, fontWeight: 800 }}>{everPaid(o) > 0 ? t("kitchen.collect") : t("totals.total")}</span>
            <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 16, fontWeight: 600 }}>
              {fmt.money(owed(o))}
            </span>
            <span style={{ fontSize: 12.5, color: "var(--fg-muted)" }}>· {everPaid(o) > 0 && owed(o) <= 0 ? t("kitchen.handoff.paidAll") : t(brought ? "kdoor.payAtDoor" : "kitchen.ticket.payAtPickup")}</span>
          </div>
        )}
        <GivenBefore order={o} />
        {refunds.map((r) => (
          <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 3, marginBlockStart: 10, padding: "11px 13px", borderRadius: 12, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
            <span style={{ display: "flex", alignItems: "baseline", gap: 8, fontSize: 13, fontWeight: 800 }}>
              <Icon name="rotate-ccw" size={13} style={{ color: "var(--fg-muted)" }} />
              {r["method"] !== "online" ? t(r["method"] === "card" ? "kpay.counter.card" : "kpay.counter.cash") : r["refund_state"] === "not-sent" ? t("kpay.notSent") : r["refund_state"] === "done" ? t("kpay.refunded") : t("kpay.pending")}
              <span className="jk-mono" style={{ marginInlineStart: "auto", fontWeight: 600 }}>
                −{fmt.money(r["amount"])}
              </span>
            </span>
            <span style={{ fontSize: 12, color: "var(--fg-muted)" }}>
              {t("kpay.refundMeta", { time: r["made_at"] ? fmt.time(String(r["made_at"])) : "", who: r["automatic"] === true || r["automatic"] === 1 ? t("kpay.automatic") : String(r["made_by"] ?? "") })}
            </span>
            {r["reason"] ? <span style={{ fontSize: 12, color: "var(--fg-muted)" }}>{t("kpay.refundWhy", { why: String(r["reason"]) })}</span> : null}
          </div>
        ))}
      </div>
      <div style={{ flex: "none", display: "flex", flexDirection: "column", gap: 10, padding: "16px 20px 20px", borderBlockStart: "1px solid var(--border)", background: "var(--surface-2)" }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="jn-gi jk-btn-ghost" onClick={() => printTicket(t, fmt, order, venue, menu, today)} style={{ height: 46, padding: "0 18px", borderRadius: 12, fontSize: 14 }}>
            <Icon name="printer" size={16} />
            {t("kitchen.ticket.print")}
          </button>
          {onBoard && (
            <button className="jn-btn jk-btn-primary" onClick={next} style={{ flex: 1, minWidth: 150, height: 46, padding: 0, borderRadius: 12, fontSize: 14 }}>
              <Icon name="arrow-right" size={16} className="jk-flip" />
              {t((onWay ? "kdoor.btn.delivered" : brought && status === "ready" ? "kdoor.btn.give" : `kitchen.btn.${status === "placed" ? "confirm" : status === "confirmed" ? "start" : status === "preparing" ? "ready" : "handOff"}`) as "kitchen.btn.confirm")}
            </button>
          )}
        </div>
        {(onBoard || mayRefund || mayGiveBack) && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {onBoard && (
              <button className="jn-gi" onClick={() => useKitchen.setState({ cancel: { id: o.id, reason: null, dish: null, dishId: null, note: "", markSold: true, busy: false } })} style={{ display: "inline-flex", alignItems: "center", gap: 7, height: 38, paddingInline: 14, borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--danger)", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                <Icon name="circle-slash" size={14} />
                {t("kitchen.ticket.cancel")}
              </button>
            )}
            {onWay && (
              <button className="jn-gi jk-btn-sm" onClick={() => useKitchen.setState({ askNotDelivered: o.id })} style={{ height: 38, paddingInline: 14, borderRadius: 10 }}>
                <Icon name="package-x" size={14} />
                {t("kdoor.btn.not")}
              </button>
            )}
            {mayRefund && (
              <button ref={refundButton} className="jn-gi" onClick={() => startRefund(order)} style={{ display: "inline-flex", alignItems: "center", gap: 7, height: 38, paddingInline: 14, borderRadius: 10, border: "1px solid var(--border-strong)", background: "var(--surface)", color: "var(--fg)", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}>
                <Icon name="rotate-ccw" size={14} />
                {t("kpay.refund")}
              </button>
            )}
            {mayGiveBack && (
              <button ref={counterButton} className="jn-gi" onClick={() => startGiveBack(order)} style={{ display: "inline-flex", alignItems: "center", gap: 7, height: 38, paddingInline: 14, borderRadius: 10, border: "1px solid var(--border-strong)", background: "var(--surface)", color: "var(--fg)", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}>
                <Icon name="banknote" size={14} />
                {t("kpay.counter.button")}
              </button>
            )}
          </div>
        )}
      </div>
      <RefundSheet order={order} back={[refundButton, counterButton]} />
    </Modal>
  );
}

/** What was given back of an order before its pickup, and what it costs since: nothing of it is asked for again. */
function GivenBefore({ order }: { order: Row }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  if (num(order["given_before"]) <= 0) return null;
  return (
    <p style={{ margin: "10px 0 0", fontSize: 12.5, fontWeight: 700, color: "var(--fg-muted)" }}>
      {t("kpay.given", { amount: fmt.money(order["given_before"]), cost: fmt.money(costs(order)) })}
    </p>
  );
}

/** "Online · Stripe": how an order was paid online, by the service's own name, plain. */
function ProviderChip({ provider }: { provider: unknown }) {
  const { t } = useI18n();
  const name = typeof provider === "string" && provider.trim() !== "" ? provider.trim() : null;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 999, background: "var(--info-soft)", color: "var(--info)", fontSize: 11.5, fontWeight: 800 }}>
      <Icon name="globe" size={11} />
      {name === null ? t("kpay.online") : t("kpay.chip", { provider: name })}
    </span>
  );
}

/** How the counter hands money back, in the hand-over's own words. */
const COUNTER_WAYS = [
  { id: "cash", icon: "banknote", key: "kitchen.handoff.cash" },
  { id: "card", icon: "credit-card", key: "kitchen.handoff.card" },
] as const;

/**
 * Giving back what a diner paid online, in two steps: the amount (up to what
 * the payment still holds) and a line of why; then one sentence that says
 * what will happen, and Refund. What the counter took is given back the same
 * way, with how it is handed over; its sentence tells the person at the till
 * what to do, since nothing is sent. Escape closes it, and the focus goes
 * back to the button that opened it.
 */
function RefundSheet({ order, back }: { order: OrderWithLines; back: readonly React.RefObject<HTMLButtonElement | null>[] }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  const r = useKitchen((s) => s.refund);
  const titleId = useId();
  const amountId = useId();
  const reasonId = useId();
  const howId = useId();
  if (r === null || r.orderId !== order.order.id) return null;
  const payment = (order.payments ?? []).find((p) => p.id === r.paymentId);
  const counter = r.paymentId === null;
  const max = counter ? atCounter(order) : num(payment?.["kept"], num(payment?.["amount"]));
  const provider = typeof payment?.["provider"] === "string" && payment["provider"] !== "" ? String(payment["provider"]) : t("kpay.service");
  const focusBack = () => requestAnimationFrame(() => (back[counter ? 1 : 0]?.current ?? back[0]?.current)?.focus());
  const close = () => {
    useKitchen.setState({ refund: null });
    focusBack();
  };
  const go = async () => {
    const done = await confirmRefund();
    if (done.ok) {
      toast(t(counter ? "kpay.counter.toast" : "kpay.refundedToast", { amount: fmt.money(done.amount) }));
      focusBack();
    }
  };
  const amountText = fmt.money(Number(r.amount.replace(",", ".")));
  return (
    <Modal labelledBy={titleId} width={440} z={600} onClose={close}>
      <div style={{ padding: "22px 22px 6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h2 id={titleId} style={{ margin: 0, fontSize: 21, fontWeight: 800, letterSpacing: "-.03em" }}>
            {t(counter ? "kpay.counter.title" : "kpay.refundTitle", { number: String(order.order["number"]) })}
          </h2>
          <button className="jn-gi jk-iconbtn is-sm" onClick={close} aria-label={t("shell.close")} style={{ marginInlineStart: "auto" }}>
            <Icon name="x" size={16} />
          </button>
        </div>
        {r.step === 1 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBlockStart: 16 }}>
            <div>
              <label htmlFor={amountId} style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBlockEnd: 7 }}>
                {t("kpay.amount")}
              </label>
              <input
                id={amountId}
                className="jn-fld jk-mono"
                inputMode="decimal"
                dir="ltr"
                value={r.amount}
                onChange={(e) => editRefund({ amount: e.target.value })}
                aria-invalid={r.error?.amount === true}
                aria-describedby={`${amountId}-msg`}
                style={{ width: "100%", height: 44, paddingInline: 13, borderRadius: 11, border: `1px solid ${r.error?.amount === true ? "var(--danger)" : "var(--border-strong)"}`, background: "var(--surface-2)", color: "var(--fg)", fontSize: 15 }}
              />
              {r.error?.amount === true ? (
                <span id={`${amountId}-msg`} role="alert" style={{ display: "block", marginBlockStart: 7, fontSize: 12, fontWeight: 600, color: "var(--danger)" }}>
                  {t("kpay.errAmount", { min: fmt.money(0.01), max: fmt.money(max) })}
                </span>
              ) : (
                <span id={`${amountId}-msg`} style={{ display: "block", marginBlockStart: 7, fontSize: 12, color: "var(--fg-subtle)" }}>
                  {t(counter ? "kpay.counter.help" : "kpay.amountHelp", { amount: fmt.money(max) })}
                </span>
              )}
            </div>
            {counter && (
              <div>
                <span id={howId} style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBlockEnd: 7 }}>
                  {t("kpay.counter.how")}
                </span>
                <div role="radiogroup" aria-labelledby={howId} className="jk-seg" style={{ borderRadius: 11, width: "fit-content" }}>
                  {COUNTER_WAYS.map((way) => (
                    <button key={way.id} className="jn-chip jk-segbtn" role="radio" aria-checked={r.way === way.id} onClick={() => editRefund({ way: way.id })} style={{ height: 36, paddingInline: 15, fontSize: 13.5, ...(r.way === way.id ? { background: "var(--accent)", color: "var(--accent-fg)" } : {}) }}>
                      <Icon name={way.icon} size={15} />
                      {t(way.key)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <label htmlFor={reasonId} style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBlockEnd: 7 }}>
                {t("kpay.reason")}
              </label>
              <input
                id={reasonId}
                className="jn-fld"
                value={r.reason}
                maxLength={120}
                placeholder={t("kpay.reasonPlaceholder")}
                onChange={(e) => editRefund({ reason: e.target.value.slice(0, 120) })}
                aria-invalid={r.error?.reason === true}
                aria-describedby={r.error?.reason === true ? `${reasonId}-msg` : undefined}
                style={{ width: "100%", height: 44, paddingInline: 13, borderRadius: 11, border: `1px solid ${r.error?.reason === true ? "var(--danger)" : "var(--border-strong)"}`, background: "var(--surface-2)", color: "var(--fg)", fontSize: 14 }}
              />
              {r.error?.reason === true && (
                <span id={`${reasonId}-msg`} role="alert" style={{ display: "block", marginBlockStart: 7, fontSize: 12, fontWeight: 600, color: "var(--danger)" }}>
                  {t("kpay.errReason")}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBlockStart: 16 }}>
            <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55, fontWeight: 700, textWrap: "pretty" }}>
              {t(!counter ? "kpay.confirm" : r.way === "card" ? "kpay.counter.confirm.card" : "kpay.counter.confirm.cash", { amount: amountText, name: String(order.order["name"] ?? ""), provider, why: r.reason.trim() })}
            </p>
            <p style={{ margin: 0, fontSize: 13, color: "var(--fg-muted)" }}>{!counter && (BOARD as readonly string[]).includes(String(order.order["status"])) ? `${t("kpay.lowers")} ` : ""}{t(counter ? "kpay.counter.note" : "kpay.cantUndo")}</p>
            {r.error?.refused !== undefined && (
              <p role="alert" style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "var(--danger)" }}>
                {r.error.refused === "BALANCE_EXCEEDED" ? t("kpay.err.tooMuch") : counter ? t("kpay.counter.failed") : r.error.refused === "PAYMENT_REFUND_NOT_ALLOWED" ? t("kpay.err.notAllowed") : t("kpay.err.failed")}
              </p>
            )}
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", padding: "16px 22px 20px", marginBlockStart: 14, borderBlockStart: "1px solid var(--border)", background: "var(--surface-2)" }}>
        {r.step === 1 ? (
          <>
            <button className="jn-gi jk-btn-ghost" onClick={close} style={{ height: 46, padding: "0 18px", borderRadius: 12, fontSize: 14 }}>
              {t("kpay.cancel")}
            </button>
            <button className="jn-btn jk-btn-primary" onClick={() => nextRefundStep(max)} style={{ flex: 1, height: 46, borderRadius: 12, fontSize: 14 }}>
              {t("kpay.next")}
            </button>
          </>
        ) : (
          <>
            <button className="jn-gi jk-btn-ghost" onClick={() => editRefund({ step: 1 })} disabled={r.busy} style={{ height: 46, padding: "0 18px", borderRadius: 12, fontSize: 14 }}>
              {t("kpay.back")}
            </button>
            <button className="jn-btn" onClick={() => void go()} disabled={r.busy} aria-busy={r.busy} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 12, border: "none", background: "var(--danger)", color: "var(--on-danger)", fontSize: 14, fontWeight: 800, cursor: r.busy ? "wait" : "pointer" }}>
              <Icon name={counter ? "banknote" : "rotate-ccw"} size={16} />
              {t(counter ? "kpay.counter.go" : "kpay.refundGo", { amount: amountText })}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

/** Why the kitchen cancelled, in the words the diner's email carries. */
function cancelWords(t: TFunction, order: OrderWithLines): string {
  const o = order.order;
  switch (o["cancel_code"]) {
    case "ran_out":
      return o["cancel_dish"] ? t("track.reason.ranOutDish", { dish: String(o["cancel_dish"]) }) : t("track.reason.ranOut");
    case "too_busy":
      return t("track.reason.busy");
    case "customer_asked":
      return t("kitchen.cancel.asked");
    case "closed":
      return t("kitchen.cancel.closed");
    default:
      return o["cancel_note"] ? String(o["cancel_note"]) : t("kitchen.cancel.other");
  }
}

const REASONS: { id: NonNullable<CancelDraft["reason"]>; key: string }[] = [
  { id: "ran_out", key: "kitchen.cancel.ranOut" },
  { id: "too_busy", key: "kitchen.cancel.busy" },
  { id: "customer_asked", key: "kitchen.cancel.customer" },
  { id: "other", key: "kitchen.cancel.otherLabel" },
];

export function CancelSheet() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const c = useKitchen((s) => s.cancel);
  const order = useKitchen((s) => s.orders.find((o) => o.order.id === s.cancel?.id));
  const payments = useKitchen((s) => s.payments);
  const autoRefund = useKitchen((s) => s.settings?.["auto_refund"] !== false && s.settings?.["auto_refund"] !== 0);
  const titleId = useId();
  const dishLabel = useId();
  if (c === null || order === undefined) return null;
  const o = order.order;
  // Paid online: the money goes back by itself when this person may refund and the kitchen's switch is on; else it is owed.
  const paidBack = payments.on ? num(o["online_paid"]) : 0;
  const name = firstName(o["name"]);
  const set = (patch: Partial<CancelDraft>) => useKitchen.setState({ cancel: { ...c, ...patch } });
  const close = () => useKitchen.setState({ cancel: null });
  const ready = c.reason !== null && !(c.reason === "ran_out" && c.dish === null) && !(c.reason === "other" && c.note.trim() === "");
  const dishes = order.lines.map((l) => ({ name: String(l["name"]), id: num(l["menu_item_id"]) })).filter((d, i, all) => all.findIndex((x) => x.id === d.id) === i);
  const go = async () => {
    const number = String(o["number"]);
    const result = await cancelOrder();
    if (!result.ok) {
      sayRefused(t, fmt, result.result, number, String(o["name"] ?? ""));
      return;
    }
    // "We've emailed them" only for an address that is mailed: a sample order's (a reserved domain) never is.
    const base = mailable(o["email"]) ? t("kitchen.cancel.doneEmailed", { number, name }) : t("kitchen.cancel.done", { number });
    if (result.soldFailed && c.dishId !== null && c.dish !== null) {
      const dishId = c.dishId;
      const dish = c.dish;
      toast(t("kitchen.cancel.soldFailed", { dish }), "warn", { actionLabel: t("shell.retry"), undo: () => void markSoldOut(dishId).then((ok) => toast(ok ? t("kitchen.menu.soldDone", { name: dish }) : t("kitchen.cancel.soldFailed", { dish }), ok ? "warn" : "warn")) });
    } else toast(result.soldOut === null ? base : `${base} · ${t("kitchen.menu.soldDone", { name: result.soldOut })}`, "warn");
  };
  return (
    <Modal labelledBy={titleId} width={460} z={580} onClose={close}>
      <div style={{ padding: "22px 22px 6px", overflowY: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h2 id={titleId} style={{ margin: 0, fontSize: 21, fontWeight: 800, letterSpacing: "-.03em" }}>
            {t("kitchen.cancel.title", { number: String(o["number"]) })}
          </h2>
          <button className="jn-gi jk-iconbtn is-sm" onClick={close} aria-label={t("shell.close")} style={{ marginInlineStart: "auto" }}>
            <Icon name="x" size={16} />
          </button>
        </div>
        <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.55, color: "var(--fg-muted)" }}>{o["email"] ? t("kitchen.cancel.why", { name }) : t("kitchen.cancel.whyCall", { name })}</p>
        {paidBack > 0 && (
          <div className="jk-notice" style={{ marginBlockStart: 12, background: "var(--info-soft)", color: "var(--info)", fontSize: 12.5, fontWeight: 700 }}>
            <Icon name="info" size={14} style={{ marginBlockStart: 1 }} />
            <span>{autoRefund && payments.refund && o["status"] !== "on_way" ? t("kpay.cancel.auto", { amount: fmt.money(paidBack) }) : t("kpay.cancel.owed", { amount: fmt.money(paidBack) })}</span>
          </div>
        )}
        <div role="radiogroup" aria-label={t("kitchen.cancel.reason")} style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBlockStart: 16 }}>
          {REASONS.map((r) => (
            <button key={r.id} className="jn-chip jk-chip" role="radio" aria-checked={c.reason === r.id} onClick={() => set({ reason: r.id })} style={{ height: 36 }}>
              {t(r.key as "kitchen.cancel.ranOut")}
            </button>
          ))}
        </div>
        {c.reason === "ran_out" && (
          <div style={{ marginBlockStart: 14 }}>
            <span id={dishLabel} style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBlockEnd: 7 }}>
              {t("kitchen.cancel.whatRanOut")}
            </span>
            <div role="radiogroup" aria-labelledby={dishLabel} style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {dishes.map((d) => (
                <button key={d.id} className="jn-chip jk-chip" role="radio" aria-checked={c.dishId === d.id} onClick={() => set({ dish: d.name, dishId: d.id })} style={{ height: 34 }}>
                  {d.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {c.reason === "ran_out" && c.dish !== null && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBlockStart: 14, padding: "12px 14px", borderRadius: 12, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
            <span style={{ flex: 1, fontSize: 13.5, fontWeight: 700 }}>{t("kitchen.cancel.markSold", { dish: c.dish })}</span>
            <Switch on={c.markSold} label={t("kitchen.cancel.markSold", { dish: c.dish })} onToggle={() => set({ markSold: !c.markSold })} />
          </div>
        )}
        {c.reason === "other" && (
          <div style={{ marginBlockStart: 14 }}>
            <div style={{ display: "flex", alignItems: "baseline" }}>
              <label htmlFor="jn-kc-other" style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBlockEnd: 7 }}>
                {t("kitchen.cancel.inYourWords")}
              </label>
              <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 11.5, color: "var(--fg-subtle)" }}>
                {t("sheet.count", { n: fmt.number(c.note.length), max: fmt.number(160) })}
              </span>
            </div>
            <textarea id="jn-kc-other" className="jn-fld" value={c.note} onChange={(e) => set({ note: e.target.value.slice(0, 160) })} maxLength={160} rows={2} style={{ width: "100%", padding: "11px 13px", borderRadius: 11, border: "1px solid var(--border-strong)", background: "var(--surface-2)", color: "var(--fg)", fontSize: 14, lineHeight: 1.5, resize: "none" }} />
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", padding: "16px 22px 20px", marginBlockStart: 14, borderBlockStart: "1px solid var(--border)", background: "var(--surface-2)" }}>
        <button className="jn-gi jk-btn-ghost" onClick={close} style={{ height: 46, padding: "0 18px", borderRadius: 12, fontSize: 14 }}>
          {t("kitchen.cancel.keep")}
        </button>
        <button className="jn-btn" onClick={() => void go()} disabled={!ready || c.busy} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 12, border: "none", background: ready ? "var(--danger)" : "var(--surface-3)", color: ready ? "var(--on-danger)" : "var(--fg-subtle)", fontSize: 14, fontWeight: 800, cursor: ready ? "pointer" : "not-allowed" }}>
          <Icon name="circle-slash" size={16} />
          {t("kitchen.cancel.go")}
        </button>
      </div>
    </Modal>
  );
}

const PAYS: { id: "cash" | "card" | "gift"; key: string; icon: IconName }[] = [
  { id: "cash", key: "kitchen.handoff.cash", icon: "banknote" },
  { id: "card", key: "kitchen.handoff.card", icon: "credit-card" },
  // Shown only where gift cards are taken: "Another gift card" once one has paid.
  { id: "gift", key: "kitchen.handoff.gift", icon: "gift" },
];

/** The guest's points under their address, where they collect them: read as the sheet opens, and again as the order moves on. */
function GuestPointsLine({ email, status }: { email: string; status: string }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  const [points, setPoints] = useState<GuestPoints | null>(null);
  useEffect(() => {
    let live = true;
    sources()
      .kitchen.guestPoints(email)
      .then((found) => live && setPoints(found), () => undefined);
    return () => {
      live = false;
    };
  }, [email, status]);
  if (points === null) return null;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: "var(--fg-muted)" }}>
      <PointsMark size={13} />
      <span>
        {t("kitchen.ticket.points", { count: fmt.number(points.balance) }, points.balance)}
        {points.level !== null && (
          <>
            {" "}· <bdi>{points.level}</bdi>
          </>
        )}
      </span>
    </span>
  );
}

/** Why a gift card was not taken at the counter, in the words Adminium's reason has here. */
const CARD_ERRORS: Record<string, string> = {
  "not-valid": "kitchen.handoff.cardErr.notValid",
  inactive: "kitchen.handoff.cardErr.inactive",
  void: "kitchen.handoff.cardErr.void",
  expired: "kitchen.handoff.cardErr.expired",
  empty: "kitchen.handoff.cardErr.empty",
  "not-allowed": "kitchen.handoff.cardErr.notAllowed",
  "add-on-unavailable": "kitchen.handoff.cardErr.off",
  "add-on-off": "kitchen.handoff.cardErr.off",
};

export function HandOffSheet() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const h = useKitchen((s) => s.handoff);
  const order = useKitchen((s) => s.orders.find((o) => o.order.id === s.handoff?.id));
  const receipts = useKitchen((s) => s.receipts && s.settings?.["receipt_email_on"] !== false);
  const menu = useKitchen((s) => s.menu);
  const dark = useUi((s) => s.theme) === "dark";
  const giftCards = useKitchen((s) => s.giftCards);
  const titleId = useId();
  const paidId = useId();
  const cardId = useId();
  if (h === null || order === undefined) return null;
  const o = order.order;
  // What gift cards (and a payment online) paid, and what is left for the counter: Adminium's figures, read with the order.
  const cardsPaid = everPaid(o);
  const left = owed(o);
  // Paid online, all of it: no payment step. Some of it by a gift card beside: said as paid so far.
  const online = num(o["online_taken"]);
  const onlineAll = online > 0 && left <= 0;
  const onlineRow = (order.payments ?? []).find((p) => p["method"] === "online") ?? null;
  const brought = isDelivery(o);
  const close = () => useKitchen.setState({ handoff: null });
  const go = async () => {
    const result = await handOff();
    if (result.ok) {
      const said = { number: String(o["number"]), name: firstName(o["name"]), total: fmt.money(result.collected) };
      toast(
        result.paid === "online"
          ? t("kpay.handedOver", said)
          : result.paid === "gift_card"
            ? t("kitchen.handoff.doneGift", said)
            : t((result.paid === "mixed" ? h.paid : result.paid) === "card" ? "kitchen.handoff.doneCard" : "kitchen.handoff.doneCash", said),
      );
    } else if (result.result.ok === false && result.result.kind === "disagrees") toast(t("kitchen.handoff.changed"));
    else sayRefused(t, fmt, result.result, String(o["number"]), String(o["name"] ?? ""));
  };
  const pays = PAYS.filter((p) => p.id !== "gift" || giftCards);
  const card = h.card;
  const cardBusy = card.state !== "idle";
  // "Paid by" is asked unless gift cards paid all of it — also of an order that comes to nothing, as it always was.
  const asks = left > 0 || cardsPaid <= 0;
  const ready = !asks || h.paid === "cash" || h.paid === "card";
  return (
    <Modal labelledBy={titleId} width={440} z={560} onClose={close}>
      <div style={{ padding: "24px 24px 0", overflowY: "auto" }}>
        <span className="jk-kicker" style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <Icon name={brought ? "truck" : "scan-line"} size={14} style={{ color: "var(--pos)" }} />
          {t(brought ? "kdoor.handoff.title" : "kitchen.handoff.title")}
        </span>
        <h2 id={titleId} className="jk-mono" style={{ display: "block", margin: "12px 0 0", fontSize: 38, fontWeight: 600, letterSpacing: "-.03em" }}>
          {t("confirm.number", { number: String(o["number"]) })}
        </h2>
        <bdi style={{ display: "block", marginBlockStart: 4, fontSize: 19, fontWeight: 800, letterSpacing: "-.028em" }}>{String(o["name"] ?? "")}</bdi>
        <span style={{ display: "block", marginBlockStart: 4, fontSize: 12.5, color: "var(--fg-muted)" }}>
          {brought ? <bdi>{addressLine(o) || String(o["area_name"] ?? "")}</bdi> : t("kitchen.pickup")}{" "}
          <span className="jk-mono" style={{ fontWeight: 600 }}>
            {fmt.time(String((brought ? o["deliver_at"] : null) ?? o["pickup_at"]))}
          </span>
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBlockStart: 16, padding: "14px 15px", borderRadius: 13, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
          {order.lines.map((l) => {
            const mods = storedOptionsText(menu, l.options);
            return (
              <span key={l.id} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <span style={{ display: "flex", alignItems: "baseline", gap: 9, fontSize: 13.5, fontWeight: 700 }}>
                  <span className="jk-mono" style={{ fontSize: 12, fontWeight: 600, color: "var(--fg-muted)" }}>
                    {t("co.qty", { qty: fmt.number(num(l["qty"], 1)) })}
                  </span>
                  {String(l["name"])}
                </span>
                {mods !== "" && <span style={{ paddingInlineStart: 28, fontSize: 12, color: "var(--fg-muted)" }}>{mods}</span>}
              </span>
            );
          })}
        </div>
        {onlineAll ? (
          <div role="status" style={{ display: "flex", flexDirection: "column", gap: 8, marginBlockStart: 16, padding: "14px 15px", borderRadius: 13, background: "var(--pos-soft)", color: "var(--pos)" }}>
            <span style={{ display: "flex", alignItems: "baseline", gap: 10, fontSize: 15, fontWeight: 800 }}>
              <Icon name="check-circle-2" size={16} />
              {t(brought ? "kdoor.handoff.paid" : "kpay.handover")}
              <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 24, fontWeight: 600 }}>
                {fmt.money(costs(o))}
              </span>
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <ProviderChip provider={onlineRow?.["provider"]} />
              {cardsPaid - online > 0 && <span style={{ fontSize: 12.5, fontWeight: 700 }}>{t("kpay.handover.card", { amount: fmt.money(cardsPaid - online) })}</span>}
            </span>
          </div>
        ) : (
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBlockStart: 16 }}>
          <span style={{ fontSize: 15, fontWeight: 800 }}>{t("kitchen.collect")}</span>
          <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 30, fontWeight: 600, letterSpacing: "-.02em" }}>
            {fmt.money(left)}
          </span>
        </div>
        )}
        <GivenBefore order={o} />
        {cardsPaid > 0 && !onlineAll && (
          <div role="status" className="jk-notice" style={{ marginBlockStart: 12, background: "var(--pos-soft)", color: "var(--pos)", fontSize: 12.5, fontWeight: 700 }}>
            <Icon name="gift" size={14} style={{ marginBlockStart: 1 }} />
            <span>{left > 0 ? t("kitchen.handoff.paidSoFar", { amount: fmt.money(cardsPaid), due: fmt.money(left) }) : t("kitchen.handoff.paidAll")}</span>
          </div>
        )}
        {asks && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBlockStart: 14 }}>
          <span id={paidId} style={{ fontSize: 13, fontWeight: 800 }}>
            {t("kitchen.handoff.paidBy")}
          </span>
          <div role="radiogroup" aria-labelledby={paidId} aria-required="true" className="jk-seg" style={{ borderRadius: 11 }}>
            {pays.map((p) => (
              <button key={p.id} className="jn-chip jk-segbtn" role="radio" aria-checked={h.paid === p.id} aria-pressed={undefined} onClick={() => useKitchen.setState({ handoff: { ...h, paid: p.id } })} disabled={cardBusy} style={{ height: 36, paddingInline: 15, fontSize: 13.5, ...(h.paid === p.id ? { background: "var(--accent)", color: "var(--accent-fg)" } : {}) }}>
                <Icon name={p.icon} size={15} />
                {p.id === "gift" && cardsPaid > 0 ? t("kitchen.handoff.giftAnother") : t(p.key as "kitchen.handoff.cash")}
              </button>
            ))}
          </div>
        </div>
        )}
        {left > 0 && h.paid === "gift" && (
          // A card at the counter is asked first ("Check"), then taken ("Use it") in a save of its own: the hand-over follows.
          <div style={{ marginBlockStart: 12 }}>
            <label htmlFor={cardId} style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBlockEnd: 7 }}>
              {t("kitchen.handoff.cardLabel")}
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id={cardId}
                className="jn-fld jk-mono"
                dir="ltr"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={64}
                value={card.draft}
                placeholder="GC-0000-0000-0000"
                aria-invalid={card.error !== null}
                aria-describedby={card.error !== null || card.would !== null ? `${cardId}-msg` : undefined}
                onChange={(e) => setHandoffCard(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void checkHandoffCard();
                }}
                style={{ flex: 1, minWidth: 0, height: 44, paddingInline: 13, borderRadius: 11, border: `1px solid ${card.error !== null ? "var(--danger)" : "var(--border-strong)"}`, background: "var(--surface-2)", color: "var(--fg)", fontSize: 14, letterSpacing: ".04em", textTransform: "uppercase" }}
              />
              {card.would === null ? (
                <button className="jn-btn" onClick={() => void checkHandoffCard()} disabled={cardBusy || card.draft.trim() === ""} aria-busy={card.state === "checking"} style={{ flex: "none", minWidth: 84, height: 44, paddingInline: 16, borderRadius: 11, border: "none", background: "var(--accent)", color: "var(--accent-fg)", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                  {card.state === "checking" ? t("kitchen.handoff.checking") : t("kitchen.handoff.check")}
                </button>
              ) : (
                <button className="jn-btn" onClick={() => void takeHandoffCard()} disabled={cardBusy} aria-busy={card.state === "using"} style={{ flex: "none", minWidth: 84, height: 44, paddingInline: 16, borderRadius: 11, border: "none", background: "var(--pos)", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                  {t("kitchen.handoff.use")}
                </button>
              )}
            </div>
            {card.error !== null ? (
              <span id={`${cardId}-msg`} role="alert" style={{ display: "flex", alignItems: "center", gap: 6, marginBlockStart: 7, fontSize: 12, fontWeight: 600, color: "var(--danger)" }}>
                <Icon name="alert-circle" size={13} />
                {t((CARD_ERRORS[card.error] ?? "kitchen.handoff.cardErr.other") as "kitchen.handoff.cardErr.other")}
              </span>
            ) : card.would !== null ? (
              <span id={`${cardId}-msg`} role="status" style={{ display: "block", marginBlockStart: 7, fontSize: 12.5, fontWeight: 700, color: "var(--pos)" }}>
                {t("kitchen.handoff.cardWould", { amount: fmt.money(card.would.amount), due: fmt.money(card.would.due) })}
              </span>
            ) : null}
          </div>
        )}
        {!(brought && !asks) && (
          <div className="jk-notice" style={{ marginBlockStart: 14, background: "var(--warn-soft)", color: "var(--warn)", fontSize: 12.5 }}>
            <Icon name="alert-circle" size={14} style={{ marginBlockStart: 1 }} />
            <span>{t(brought ? "kdoor.handoff.ask" : "kitchen.handoff.checkName")}</span>
          </div>
        )}
        {receipts && o["email"] ? (
          <span style={{ display: "flex", alignItems: "center", gap: 7, marginBlockStart: 10, fontSize: 12, color: "var(--fg-muted)" }}>
            <Icon name="receipt" size={13} />
            <span>
              {t("kitchen.handoff.receiptBefore")}{" "}
              <span className="jk-mono">
                <Bdi>{maskEmail(String(o["email"]))}</Bdi>
              </span>{" "}
              {t("kitchen.handoff.receiptAfter")}
            </span>
          </span>
        ) : null}
      </div>
      <div style={{ display: "flex", gap: 10, padding: "18px 24px 22px" }}>
        <button className="jn-gi jk-btn-ghost" onClick={close} style={{ height: 48, padding: "0 20px", borderRadius: 12, fontSize: 14 }}>
          {t("kitchen.handoff.notYet")}
        </button>
        <button className="jn-btn" onClick={() => void go()} disabled={!ready || h.busy || cardBusy} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 9, height: 48, borderRadius: 12, border: "none", background: h.paid !== null ? "var(--pos)" : "var(--surface-3)", color: h.paid !== null ? (dark ? "#0f0f14" : "#ffffff") : "var(--fg-subtle)", fontSize: 14.5, fontWeight: 800, cursor: h.paid !== null ? "pointer" : "not-allowed" }}>
          <Icon name="check" size={17} />
          {left > 0 ? t("kitchen.handoff.go", { total: fmt.money(left) }) : t("kitchen.handoff.goPaid")}
        </button>
      </div>
    </Modal>
  );
}

export function TomorrowSheet() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const now = useNow();
  const open = useKitchen((s) => s.tomorrow);
  const orders = useKitchen((s) => s.orders);
  const menu = useKitchen((s) => s.menu);
  const titleId = useId();
  if (!open) return null;
  const tomorrow = addDays(kToday(now), 1);
  const list = orders.filter((o) => dayOf(o) === tomorrow && o.order["status"] !== "cancelled").sort((a, b) => Date.parse(String(a.order["pickup_at"])) - Date.parse(String(b.order["pickup_at"])));
  const close = () => useKitchen.setState({ tomorrow: false });
  return (
    <Modal labelledBy={titleId} width={520} z={540} onClose={close}>
      <div style={{ flex: "none", display: "flex", alignItems: "center", gap: 11, padding: "18px 20px", borderBlockEnd: "1px solid var(--border)" }}>
        <span style={{ display: "flex", flexDirection: "column" }}>
          <span className="jk-kicker">{t("kitchen.tomorrow.eyebrow")}</span>
          <h2 id={titleId} style={{ margin: "3px 0 0", fontSize: 19, fontWeight: 800, letterSpacing: "-.028em" }}>
            {t("kitchen.tomorrow.title", { date: fmt.dayLong(tomorrow) })}
          </h2>
        </span>
        <button className="jn-gi jk-iconbtn is-sm" onClick={close} aria-label={t("shell.close")} style={{ marginInlineStart: "auto" }}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="jn-scroll" style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 10, overflowY: "auto" }}>
        {list.length === 0 && <p style={{ margin: 0, fontSize: 13.5, color: "var(--fg-muted)" }}>{t("kitchen.tomorrow.none")}</p>}
        {list.map((order) => {
          const o = order.order;
          const status = String(o["status"]);
          const lines = order.lines
            .map((l) => {
              const mods = storedOptionsText(menu, l.options);
              const qty = num(l["qty"], 1);
              return `${String(l["name"])}${qty > 1 ? ` ${t("co.qty", { qty: fmt.number(qty) })}` : ""}${mods ? ` (${mods})` : ""}`;
            })
            .join(", ");
          return (
            <div key={o.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 14, background: "var(--surface-2)", border: "1px solid var(--border)" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 9, flexWrap: "wrap" }}>
                <button className="jn-nav jk-mono" onClick={() => useKitchen.setState({ ticket: o.id, tomorrow: false })} aria-label={t("kitchen.openTicketShort", { number: String(o["number"]) })} style={{ border: "none", background: "transparent", padding: 0, color: "var(--fg)", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
                  {t("confirm.number", { number: String(o["number"]) })}
                </button>
                <bdi style={{ fontSize: 14, fontWeight: 800 }}>{String(o["name"] ?? "")}</bdi>
                <span className="jk-mono" style={{ fontSize: 13, fontWeight: 600, color: "var(--fg-muted)" }}>
                  {fmt.time(String(o["pickup_at"]))}
                </span>
                <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 14, fontWeight: 600 }}>
                  {fmt.money(o["total"])}
                </span>
              </div>
              <span style={{ fontSize: 13, lineHeight: 1.5, color: "var(--fg-muted)" }}>{lines}</span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <StatusChip status={status} brought={isDelivery(o)} />
                {isDelivery(o) && <DeliveryTag />}
                {status === "placed" && (
                  <button
                    className="jn-btn jk-btn-sm is-primary"
                    onClick={() => void advance(t, fmt, o.id, "placed", "confirmed")}
                    style={{ marginInlineStart: "auto" }}
                  >
                    <Icon name="check" size={14} />
                    {t("kitchen.btn.confirm")}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--fg-subtle)" }}>{t("kitchen.tomorrow.foot")}</p>
      </div>
    </Modal>
  );
}
