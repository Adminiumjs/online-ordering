/**
 * An order by its own link: the confirmation on the first view after
 * placing, then Track — where it stands, each step's time, what is in it, when
 * and where to pick it up — read again every 30 seconds while it moves. The
 * diner may cancel while the kitchen has not taken it.
 *
 * An order paid for online as it was placed waits for its payment first: its
 * pickup time is kept a few minutes, "Pay now" opens the same pay page again,
 * and once back from a payment that didn't finish the diner may pay at pickup
 * instead. Paid, Track reads as always, with "Paid online" where the counter's
 * amount was. Cancelled after paying, it says the money goes back.
 */
import { useEffect } from "react";

import { Bdi } from "../components/Bdi.tsx";
import { ConfirmDialog } from "../components/Confirm.tsx";
import { Icon, type IconName } from "../components/Icon.tsx";
import { useNarrow } from "../components/Modal.tsx";
import type { OrderWithLines } from "../data/ports.ts";
import { useI18n, type MessageKey } from "../i18n/index.tsx";
import { Rich } from "../i18n/rich.tsx";
import { addressLine, doorWay, isDelivery, STAGE, stageOf } from "../lib/delivery.ts";
import { firstName, telHref } from "../lib/format.ts";
import { storedOptionsText } from "../lib/menu.ts";
import { venueDay } from "../lib/venueTime.ts";
import { useDiner } from "../state/diner.ts";
import { cancelTracked, moving, payAtPickupTracked, payTracked, readTrack, useTrack } from "../state/track.ts";
import { goDiner, toast } from "../state/ui.ts";
import { vatInside } from "./law.tsx";
import { useFmt, useVenue } from "../app/venue.ts";
import { DOOR_BY } from "./Delivery.tsx";
import { useReorder } from "./Reorder.tsx";
import { useDay } from "./useDay.ts";

type Badge = { key: string; tone: "info" | "warn" | "pos" | "neutral" | "danger"; icon: IconName };
const BADGES: Record<string, Badge> = {
  paying: { key: "pay.badge", tone: "neutral", icon: "hourglass" },
  placed: { key: "track.badge.placed", tone: "info", icon: "hourglass" },
  confirmed: { key: "track.badge.kitchen", tone: "warn", icon: "chef-hat" },
  preparing: { key: "track.badge.kitchen", tone: "warn", icon: "chef-hat" },
  ready: { key: "track.badge.ready", tone: "pos", icon: "bell" },
  on_way: { key: "door.badge.onWay", tone: "info", icon: "truck" },
  picked_up: { key: "track.badge.picked", tone: "neutral", icon: "check-circle-2" },
  cancelled: { key: "track.badge.cancelled", tone: "danger", icon: "circle-slash" },
  delivered: { key: "door.badge.delivered", tone: "neutral", icon: "check-circle-2" },
  not_collected: { key: "track.badge.notCollected", tone: "warn", icon: "circle-slash" },
};
/** What an order that is brought says instead. */
const DOOR_BADGES: Record<string, Badge> = {
  ready: { key: "door.badge.ready", tone: "pos", icon: "bell" },
  not_collected: { key: "door.badge.not", tone: "warn", icon: "circle-slash" },
};
/** The steps an order goes through: fetched, or brought. */
interface Step {
  id: string;
  icon: IconName;
  stamp: string;
  title: MessageKey;
  sub: MessageKey | null;
}
const COOKED: Step[] = [
  { id: "placed", icon: "receipt-text", stamp: "placed_at", title: "track.step.placed", sub: "track.step.placed.sub" },
  { id: "confirmed", icon: "check", stamp: "confirmed_at", title: "track.step.confirmed", sub: "track.step.confirmed.sub" },
  { id: "preparing", icon: "chef-hat", stamp: "preparing_at", title: "track.step.preparing", sub: "track.step.preparing.sub" },
];
const FETCHED: Step[] = [
  ...COOKED,
  { id: "ready", icon: "bell", stamp: "ready_at", title: "track.step.ready", sub: "track.step.ready.sub" },
  { id: "picked_up", icon: "hand-platter", stamp: "picked_up_at", title: "track.step.picked_up", sub: "track.step.picked_up.sub" },
];
const BROUGHT: Step[] = [
  ...COOKED,
  { id: "ready", icon: "bell", stamp: "ready_at", title: "track.step.ready", sub: "door.step.ready.sub" },
  { id: "on_way", icon: "truck", stamp: "on_way_at", title: "door.badge.onWay", sub: "door.step.onWay.sub" },
  { id: "delivered", icon: "home", stamp: "picked_up_at", title: "door.step.delivered", sub: null },
];

/** "Today, Tuesday, July 28" — the pickup day against the kitchen's today. */
function useDayWord(): (instant: string) => string {
  const { t } = useI18n();
  const fmt = useFmt();
  const day = useDay();
  return (instant) => {
    const d = venueDay(instant, fmt.zone);
    const word = d === day.today ? t("pick.today") : d === day.tomorrow ? t("pick.tomorrow") : null;
    return word === null ? fmt.dayLong(d) : t("track.dayWord", { word, date: fmt.dayLong(d) });
  };
}

export function TrackPage() {
  const state = useTrack((s) => s.state);
  const first = useTrack((s) => s.first);
  const order = useTrack((s) => s.order);
  const placed = useDiner((s) => s.placed);
  if (state === "idle") return <NoOrder />;
  if (state === "expired") return <Expired />;
  if (first && (order !== null || placed !== null)) return <Confirmation />;
  if (state === "loading" || order === null) return state === "error" ? <NoOrder /> : <Loading />;
  return <Tracking order={order} />;
}

function Loading() {
  const { t } = useI18n();
  return (
    <div className="jn-view jk-shell">
      <div role="status" aria-busy="true" aria-label={t("shell.loading")} style={{ maxWidth: 980, marginInline: "auto", paddingBlock: "clamp(24px,4vw,44px)", display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="jn-skel" style={{ height: 40, width: 180, borderRadius: "calc(var(--radius-block) - 2px)" }} />
        <div className="jn-skel" style={{ height: 260, borderRadius: "var(--radius-card)" }} />
      </div>
    </div>
  );
}

/** No order on this device: say so and offer Find my order — never another order's number. */
function NoOrder() {
  const { t } = useI18n();
  return (
    <div className="jn-view jk-shell">
      <div style={{ maxWidth: 540, marginInline: "auto", marginBlock: "clamp(24px,4vw,44px)", display: "flex", flexDirection: "column", gap: 14, padding: "clamp(22px,3vw,30px)", borderRadius: "var(--radius-card)", background: "var(--surface)", border: "1px solid var(--border)" }}>
        <h1 style={{ margin: 0, fontSize: "clamp(calc(var(--text-xl) + 2px), 3.2vw, calc(var(--text-2xl) + 4px))", fontWeight: "var(--weight-heavy)", letterSpacing: "-.034em" }}>{t("track.none.title")}</h1>
        <p style={{ margin: 0, fontSize: "calc(var(--text-md) + 0.5px)", lineHeight: 1.6, color: "var(--fg-muted)" }}>{t("track.none.body")}</p>
        <button className="jn-btn jk-btn-primary" onClick={() => goDiner("find")} style={{ alignSelf: "flex-start", padding: "14px 23px", fontSize: "calc(var(--text-md) + 0.5px)" }}>
          <Icon name="mail-search" size={16} />
          {t("track.none.find")}
        </button>
      </div>
    </div>
  );
}

function Expired() {
  const { t } = useI18n();
  return (
    <div className="jn-view jk-shell">
      <div style={{ maxWidth: 980, marginInline: "auto", paddingBlock: "clamp(24px,4vw,44px) clamp(34px,5vw,64px)" }}>
        <div style={{ maxWidth: 540, marginInline: "auto", display: "flex", flexDirection: "column", gap: 14, padding: "clamp(22px,3vw,30px)", borderRadius: "var(--radius-card)", background: "var(--surface)", border: "1px solid var(--border)" }}>
          <span style={{ width: 50, height: 50, borderRadius: "calc(var(--radius-block) + 3px)", background: "var(--surface-3)", color: "var(--fg-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="link-2-off" size={22} />
          </span>
          <h1 style={{ margin: 0, fontSize: "clamp(calc(var(--text-xl) + 2px), 3.2vw, calc(var(--text-2xl) + 4px))", fontWeight: "var(--weight-heavy)", letterSpacing: "-.034em", textWrap: "pretty" }}>{t("track.expired.title")}</h1>
          <p style={{ margin: 0, fontSize: "calc(var(--text-md) + 0.5px)", lineHeight: 1.6, color: "var(--fg-muted)" }}>{t("track.expired.body")}</p>
          <button className="jn-btn jk-btn-primary" onClick={() => goDiner("find")} style={{ alignSelf: "flex-start", padding: "14px 23px", fontSize: "calc(var(--text-md) + 0.5px)" }}>
            <Icon name="mail" size={16} />
            {t("track.expired.cta")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Confirmation() {
  const { t } = useI18n();
  const fmt = useFmt();
  const venue = useVenue();
  const dayWord = useDayWord();
  const placed = useDiner((s) => s.placed);
  const order = useTrack((s) => s.order);
  const token = useTrack((s) => s.token);
  const o = order?.order;
  const name = firstName(placed?.name ?? o?.["name"]);
  const email = placed?.email ?? String(o?.["email"] ?? "");
  const number = String(o?.["number"] ?? placed?.number ?? "");
  // Brought to the door: the time is the one at the door, and the place is theirs.
  const deliverAt = String(o?.["deliver_at"] ?? placed?.deliverAt ?? "");
  const brought = o === undefined ? deliverAt !== "" : isDelivery(o);
  const takes = o === undefined ? "either" : doorWay(o["door_way"]);
  const pickup = brought ? deliverAt : String(o?.["pickup_at"] ?? placed?.pickupAt ?? "");
  const total = o?.["total"] ?? placed?.total ?? 0;
  // What is left for the counter once a gift card paid: the order's own figure, else what the save answered.
  const toPay = o?.["to_pay"] ?? o?.["due"] ?? placed?.toPay ?? total;
  const cardPaid = Number(o?.["paid"] ?? 0) > 0 || (placed !== null && placed !== undefined && placed.toPay < placed.total);
  const allPaid = cardPaid && Number(toPay) <= 0;
  const paidOnline = Number(o?.["online_paid"] ?? 0) > 0 && Number(toPay) <= 0;
  const big: React.CSSProperties = { fontFamily: "var(--app-font-mono)", unicodeBidi: "plaintext", fontSize: "var(--text-xl)", fontWeight: "var(--weight-semibold)" };
  const address: React.CSSProperties = { fontSize: "calc(var(--text-base) + 0.5px)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.02em" };
  const facts = [
    { label: t("confirm.order"), value: t("confirm.number", { number }), style: big, sub: null },
    { label: t(brought ? "door.confirm.at" : "confirm.pickup"), value: pickup === "" ? "" : fmt.time(pickup), style: big, sub: pickup === "" ? null : dayWord(pickup) },
    paidOnline
      ? { label: t("pay.paid"), value: fmt.money(o?.["online_paid"]), style: big, sub: t(brought ? "door.nothing" : "pay.nothingAtCounter") }
      : { label: t(brought ? "door.pay" : "confirm.pay"), value: fmt.money(toPay), style: big, sub: allPaid ? t("confirm.paidByCard") : t(Number(toPay) <= 0 && Number(total) > 0 ? (brought ? "door.nothing" : "pay.nothingAtCounter") : brought ? DOOR_BY[takes] : "confirm.cashOrCard") },
    brought
      ? { label: t("door.to"), value: o === undefined ? "" : String(o["address_line1"] ?? ""), style: address, sub: o === undefined ? null : [o["postcode"], o["town"]].filter(Boolean).join(" ") || null }
      : { label: t("confirm.address"), value: venue.street !== "" ? venue.street : venue.address, style: address, sub: venue.area },
  ].filter((one) => one.value !== "" || one.label !== t("door.to"));
  useEffect(() => {
    document.getElementById("jn-view-title")?.focus();
  }, []);
  return (
    <div className="jn-view jk-shell">
      <div style={{ maxWidth: 720, marginInline: "auto", paddingBlock: "clamp(34px,6vw,74px) clamp(40px,6vw,80px)", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 16 }}>
        <span style={{ width: 88, height: 88, borderRadius: "calc(var(--radius-card) + 6px)", background: "var(--pos-soft)", color: "var(--pos)", display: "flex", alignItems: "center", justifyContent: "center", animation: "jn-check .4s cubic-bezier(.2,.9,.3,1)" }}>
          <Icon name="check" size={44} />
        </span>
        <h1 id="jn-view-title" tabIndex={-1} style={{ margin: 0, fontSize: "clamp(calc(var(--text-2xl) + 2px), 4vw, calc(var(--text-3xl) + 2px))", fontWeight: "var(--weight-heavy)", letterSpacing: "-.038em", outline: "none" }}>
          {name === "" ? t("confirm.titleNoName") : t("confirm.title", { name })}
        </h1>
        <p style={{ margin: 0, maxWidth: "40ch", fontSize: "calc(var(--text-base) + 0.5px)", lineHeight: 1.6, color: "var(--fg-muted)", textWrap: "pretty" }}>
          <Rich text={token === null ? t("confirm.emailedReplay") : t("confirm.emailed")} parts={{ email: <span className="jk-mono" style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg)" }}>{email}</span> }} />
        </p>
        {venue.phone !== null && (
          <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--fg-subtle)" }}>
            <Rich
              text={t("confirm.typo")}
              parts={{
                phone: (
                  <a href={telHref(venue.phone)} className="jk-mono" style={{ color: "inherit", fontWeight: "var(--weight-bold)", textDecoration: "underline", textUnderlineOffset: 2 }}>
                    <Bdi>{venue.phone}</Bdi>
                  </a>
                ),
              }}
            />
          </p>
        )}
        <div style={{ width: "100%", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12, marginBlockStart: 10 }}>
          {facts.map((f) => (
            <div key={f.label} style={{ display: "flex", flexDirection: "column", gap: 5, padding: "17px 18px", borderRadius: "calc(var(--radius-block) + 4px)", background: "var(--surface)", border: "1px solid var(--border)", textAlign: "start" }}>
              <span className="jk-kicker">{f.label}</span>
              <span style={f.style}>
                <bdi>{f.value}</bdi>
              </span>
              {f.sub !== null && <span style={{ fontSize: "var(--text-xs)", color: "var(--fg-muted)" }}>{f.sub}</span>}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 11, justifyContent: "center", marginBlockStart: 12 }}>
          {token !== null ? (
            <button className="jn-btn jk-btn-primary" onClick={() => useTrack.setState({ first: false })}>
              <Icon name="radar" size={17} />
              {t("confirm.follow")}
            </button>
          ) : (
            <button className="jn-btn jk-btn-primary" onClick={() => goDiner("find")}>
              <Icon name="mail-search" size={17} />
              {t("track.none.find")}
            </button>
          )}
          <button className="jn-gi jk-btn-ghost" onClick={() => goDiner("menu")}>
            <Icon name="utensils" size={17} />
            {t("confirm.more")}
          </button>
        </div>
      </div>
    </div>
  );
}

function cancelReason(order: OrderWithLines["order"], t: ReturnType<typeof useI18n>["t"]): string | null {
  switch (order["cancel_code"]) {
    case "ran_out":
      return order["cancel_dish"] ? t("track.reason.ranOutDish", { dish: String(order["cancel_dish"]) }) : t("track.reason.ranOut");
    case "too_busy":
      return t("track.reason.busy");
    case "customer_asked":
      return t("track.reason.asked");
    case "other":
      return order["cancel_note"] ? String(order["cancel_note"]) : null;
    default:
      return null;
  }
}

function Tracking({ order }: { order: OrderWithLines }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const venue = useVenue();
  const narrow = useNarrow(900);
  const dayWord = useDayWord();
  const reorder = useReorder();
  const menu = useDiner((s) => s.data?.menu ?? null);
  const updatedAt = useTrack((s) => s.updatedAt);
  const stale = useTrack((s) => s.stale);
  const cancelAsk = useTrack((s) => s.cancelAsk);
  const cancelling = useTrack((s) => s.cancelling);
  const o = order.order;
  // What is left for the counter once a gift card paid; an order from before gift cards owes its total.
  const toPay = o["to_pay"] ?? o["due"] ?? o["total"];
  const kept = String(o["status"]);
  // The driver says more than the order's own state: handed over (the kitchen still writes down how it was paid), or not.
  const status = kept === "on_way" && stageOf(o) === STAGE.delivered ? "delivered" : kept;
  const missed = kept === "on_way" && stageOf(o) === STAGE.failed;
  const brought = isDelivery(o);
  const badge = (missed ? DOOR_BADGES["not_collected"] : brought ? DOOR_BADGES[status] : undefined) ?? BADGES[status] ?? BADGES["placed"]!;
  const steps = brought ? BROUGHT : FETCHED;
  const over = status === "picked_up" || status === "delivered";
  const live = status !== "cancelled" && status !== "not_collected";
  const cur = steps.findIndex((step) => step.id === status);
  const pickup = String((brought ? o["deliver_at"] : null) ?? o["pickup_at"]);
  const door = brought ? addressLine(o) : "";
  const phone = venue.phone;
  const callLink = (text: string) =>
    phone === null ? null : (
      <Rich
        text={text}
        parts={{
          phone: (
            <a href={telHref(phone)} className="jk-mono" style={{ fontWeight: "var(--weight-bold)", color: "inherit", textDecoration: "underline", textUnderlineOffset: 2 }}>
              <Bdi>{phone}</Bdi>
            </a>
          ),
        }}
      />
    );

  useEffect(() => {
    if (!moving(order)) return;
    // While it waits for its payment it is read more often: the payment, or the end of its hold, comes in minutes.
    const timer = setInterval(() => void readTrack(), status === "paying" ? 5_000 : 30_000);
    return () => clearInterval(timer);
  }, [order, status]);

  const cancel = async () => {
    const result = await cancelTracked();
    if (result === "cancelled") toast(t("track.cancel.done"));
    else if (result === "started") toast(phone === null ? t("track.started.noPhone") : t("track.started.toast", { phone: `\u2066${phone}\u2069` }), "warn");
    else toast(t("track.cancel.failed"), "warn");
  };

  const selfCancel = o["cancel_code"] === "self";
  const closing = o["cancel_code"] === "closed";
  const unpaid = o["cancel_code"] === "unpaid";
  const reason = status === "cancelled" && !selfCancel && !closing && !unpaid ? cancelReason(o, t) : null;
  const cancelledAt = o["cancelled_at"] ? fmt.time(String(o["cancelled_at"])) : "";
  // What was paid online, and what of it went back: a cancelled paid order says the money goes back.
  const onlineTaken = Number(o["online_taken"] ?? 0);
  const onlineBack = Number(o["online_refunded"] ?? 0);
  const autoRefund = venue.autoRefund;
  const moneyBack =
    onlineTaken <= 0
      ? null
      : onlineBack >= onlineTaken || (selfCancel && autoRefund)
        ? t("pay.refund.auto", { amount: fmt.money(onlineTaken) })
        : t("pay.refund.manual", { amount: fmt.money(onlineTaken - onlineBack) });
  const paidOnline = Number(o["online_paid"] ?? 0) > 0 && Number(toPay) <= 0;
  // What was given back of its payments: what stands between the total, what they still hold and what is left to pay.
  const paidRows = order.payments ?? [];
  const givenBack = paidRows.length === 0 ? 0 : Math.round((Number(o["total"] ?? 0) - Number(toPay) - paidRows.reduce((sum, one) => sum + Number(one["kept"] ?? one["amount"] ?? 0), 0)) * 100) / 100;

  return (
    <div className="jn-view jk-shell">
      <div style={{ maxWidth: 980, marginInline: "auto", paddingBlock: "clamp(24px,4vw,44px) clamp(34px,5vw,64px)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14, flexWrap: "wrap", marginBlockEnd: 20 }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <span className="jk-kicker" style={{ display: "block", fontSize: "var(--text-2xs)" }}>{t("confirm.order")}</span>
            <h1 id="jn-view-title" tabIndex={-1} className="jk-mono" style={{ display: "block", margin: "5px 0 0", fontSize: "clamp(calc(var(--text-2xl) + 2px), 4vw, var(--text-3xl))", fontWeight: "var(--weight-semibold)", letterSpacing: "-.02em", outline: "none" }}>
              {t("confirm.number", { number: String(o["number"]) })}
            </h1>
          </div>
          <span role="status" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: "var(--radius-pill)", background: badge.tone === "neutral" ? "var(--surface-3)" : `var(--${badge.tone}-soft)`, color: badge.tone === "neutral" ? "var(--fg-muted)" : `var(--${badge.tone})`, fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>
            <Icon name={badge.icon} size={14} />
            {t(badge.key as "track.badge.placed")}
          </span>
        </div>

        {status === "cancelled" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 13, padding: "24px clamp(18px,3vw,26px)", borderRadius: "var(--radius-card)", background: "var(--surface)", border: "1px solid var(--danger-soft)" }}>
            <span style={{ width: 54, height: 54, borderRadius: "calc(var(--radius-block) + 4px)", background: "var(--danger-soft)", color: "var(--danger)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="circle-slash" size={26} />
            </span>
            <span style={{ fontSize: "calc(var(--text-xl) - 1px)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.028em", textWrap: "pretty" }}>
              {unpaid ? t("pay.timeout.title") : selfCancel ? t("track.cancelled.self", { time: cancelledAt }) : closing ? t("track.cancelled.closing") : t("track.cancelled.kitchen")}
            </span>
            {reason !== null && <p style={{ margin: 0, fontSize: "calc(var(--text-md) + 0.5px)", fontWeight: "var(--weight-bold)", lineHeight: 1.6 }}>{reason}</p>}
            <p style={{ margin: 0, maxWidth: "48ch", fontSize: "var(--text-md)", lineHeight: 1.6, color: "var(--fg-muted)", textWrap: "pretty" }}>{unpaid ? t("pay.timeout.body") : (moneyBack ?? t("track.cancelled.nothing"))}</p>
            {cancelledAt !== "" && (
              <span className="jk-mono" style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 7, padding: "6px 11px", borderRadius: "calc(var(--radius-block) - 3px)", background: "var(--surface-3)", fontSize: "var(--text-xs)", fontWeight: "var(--weight-medium)", color: "var(--fg-muted)" }}>
                <Icon name="clock" size={13} />
                {t("track.cancelledAt", { time: cancelledAt })}
              </span>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 11, marginBlockStart: 6 }}>
              <button className="jn-btn jk-btn-primary" onClick={() => reorder(order)} style={{ padding: "13px 21px", fontSize: "var(--text-md)", borderRadius: "var(--radius-control)" }}>
                <Icon name="rotate-ccw" size={15} />
                {unpaid ? t("pay.again") : t("track.again")}
              </button>
              <button className="jn-gi jk-btn-ghost" onClick={() => goDiner("menu")} style={{ padding: "13px 19px", fontSize: "var(--text-md)", borderRadius: "var(--radius-control)" }}>
                <Icon name="utensils" size={15} />
                {t("home.cta.menu")}
              </button>
            </div>
          </div>
        )}

        {status === "not_collected" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 13, padding: "24px clamp(18px,3vw,26px)", borderRadius: "var(--radius-card)", background: "var(--surface)", border: "1px solid var(--border)" }}>
            <span style={{ width: 54, height: 54, borderRadius: "calc(var(--radius-block) + 4px)", background: "var(--warn-soft)", color: "var(--warn)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="package-x" size={26} />
            </span>
            <span style={{ fontSize: "calc(var(--text-xl) - 1px)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.028em" }}>{t(brought ? "door.badge.not" : "track.badge.notCollected")}</span>
            <p style={{ margin: 0, maxWidth: "48ch", fontSize: "var(--text-md)", lineHeight: 1.6, color: "var(--fg-muted)", textWrap: "pretty" }}>
              {brought ? t("door.not.body") : t("track.notCollected.body")} {callLink(t("track.notCollected.call"))}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {(["confirmed_at", "preparing_at", "ready_at", "not_collected_at"] as const)
                .filter((k) => o[k] !== null && o[k] !== undefined)
                .map((k) => (
                  <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "6px 11px", borderRadius: "calc(var(--radius-block) - 3px)", background: "var(--surface-2)", border: "1px solid var(--border)", fontSize: "var(--text-xs)", fontWeight: "var(--weight-bold)", color: "var(--fg-muted)" }}>
                    {t(`track.stamp.${k}`)}
                    <span className="jk-mono" style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg)" }}>{fmt.time(String(o[k]))}</span>
                  </span>
                ))}
            </div>
          </div>
        )}

        {status === "paying" && <Paying order={order} />}

        {live && status !== "paying" && (
          <div style={{ padding: "22px clamp(18px,3vw,26px)", borderRadius: "var(--radius-card)", background: "var(--surface)", border: "1px solid var(--border)" }}>
            <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
              {steps.map((step, i) => {
                const last = i === steps.length - 1;
                const stamp = o[step.stamp];
                const done = i < cur || (over && last);
                const isCur = i === cur && !over;
                // On its way, with the window the round gave it.
                const window = step.id === "on_way" && isCur && !missed && o["window_from"] && o["window_to"] ? { from: fmt.time(String(o["window_from"])), to: fmt.time(String(o["window_to"])) } : null;
                const sub = missed && isCur ? t("door.step.onWay.failed") : window !== null ? t("door.step.onWay.window", window) : step.sub === null ? null : t(step.sub);
                const later = i === 0 && venueDay(pickup, fmt.zone) !== venueDay(String(o["placed_at"] ?? pickup), fmt.zone);
                return (
                  <li key={step.id} aria-current={isCur ? "step" : undefined} style={{ position: "relative", display: "flex", gap: 12, paddingInlineStart: 44, paddingBlockEnd: last ? 0 : 22 }}>
                    <span aria-hidden="true" style={{ position: "absolute", insetInlineStart: 0, insetBlockStart: 0, zIndex: 2, width: 30, height: 30, borderRadius: "var(--radius-pill)", display: "flex", alignItems: "center", justifyContent: "center", background: done ? "var(--pos-soft)" : isCur ? "var(--accent)" : "var(--surface-3)", color: done ? "var(--pos)" : isCur ? "var(--accent-fg)" : "var(--fg-subtle)", border: `1px solid ${done ? "var(--pos-soft)" : isCur ? "var(--accent)" : "var(--border)"}`, animation: isCur ? "jn-breathe 2.1s ease-in-out infinite" : "none" }}>
                      <Icon name={done ? "check" : step.icon} size={14} />
                    </span>
                    {!last && <span aria-hidden="true" style={{ position: "absolute", insetInlineStart: 14, insetBlockStart: 30, width: 2, insetBlockEnd: 0, background: i < cur ? "var(--pos)" : "var(--border)", opacity: i < cur ? 0.4 : 1 }} />}
                    <span style={{ display: "flex", flexDirection: "column", gap: 3, paddingBlock: 2 }}>
                      <span style={{ fontSize: "var(--text-base)", fontWeight: isCur ? "var(--weight-heavy)" : "var(--weight-bold)", letterSpacing: "-.02em", color: done || isCur ? "var(--fg)" : "var(--fg-subtle)" }}>{t(step.title)}</span>
                      <span style={{ fontSize: "calc(var(--text-xs) + 0.5px)", lineHeight: 1.5, color: "var(--fg-subtle)" }}>{later && !brought ? t("track.step.placed.later", { date: fmt.dayLong(venueDay(pickup, fmt.zone)) }) : sub}</span>
                    </span>
                    {stamp !== null && stamp !== undefined && (
                      <span className="jk-mono" style={{ flex: "none", whiteSpace: "nowrap", marginInlineStart: "auto", alignSelf: "center", fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-medium)", color: "var(--fg-muted)" }}>
                        {fmt.time(String(stamp))}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBlockStart: 20, paddingBlockStart: 16, borderBlockStart: "1px solid var(--border)" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: "calc(var(--text-xs) + 0.5px)", color: stale ? "var(--warn)" : "var(--fg-subtle)" }}>
                <Icon name="refresh-cw" size={13} />
                {stale ? (
                  <span>{t("track.stale")}</span>
                ) : (
                  <span>
                    <Rich text={t("track.updated")} parts={{ time: <span className="jk-mono" style={{ fontWeight: "var(--weight-semibold)" }}>{updatedAt === null ? "" : fmt.time(updatedAt)}</span> }} />
                  </span>
                )}
              </span>
              {status === "placed" && (
                <button className="jn-nav" onClick={() => useTrack.setState({ cancelAsk: true })} style={{ marginInlineStart: "auto", display: "inline-flex", alignItems: "center", gap: 6, border: "none", background: "transparent", padding: 0, fontSize: "var(--text-sm)", cursor: "pointer", color: "var(--fg-muted)", textDecoration: "underline", textUnderlineOffset: 3, fontWeight: "var(--weight-bold)" }}>
                  {t("track.cancel")}
                </button>
              )}
              {(status === "confirmed" || status === "preparing") && <span style={{ marginInlineStart: "auto", fontSize: "calc(var(--text-xs) + 0.5px)", color: "var(--fg-muted)" }}>{phone === null ? t(brought ? "door.started" : "track.started.noPhone") : callLink(t("track.started"))}</span>}
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: narrow ? "1fr" : "minmax(0,1.35fr) minmax(0,1fr)", gap: 16, marginBlockStart: 16, alignItems: "start" }}>
          <div style={{ padding: "18px 20px", borderRadius: "calc(var(--radius-block) + 4px)", background: "var(--surface)", border: "1px solid var(--border)", minWidth: 0 }}>
            <span className="jk-kicker" style={{ display: "block", fontSize: "var(--text-2xs)" }}>{t("track.inOrder")}</span>
            <div style={{ display: "flex", flexDirection: "column", gap: 11, marginBlockStart: 13 }}>
              {order.lines.map((line) => {
                const mods = storedOptionsText(menu, line.options);
                return (
                  <div key={line.id} style={{ position: "relative", display: "flex", gap: 10, paddingInlineStart: 34 }}>
                    <span className="jk-mono" style={{ position: "absolute", insetInlineStart: 0, insetBlockStart: 0, minWidth: 26, height: 22, paddingInline: 6, borderRadius: "calc(var(--radius-block) - 5px)", background: "var(--surface-3)", color: "var(--fg-muted)", fontSize: "calc(var(--text-2xs) + 0.5px)", fontWeight: "var(--weight-semibold)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {t("co.qty", { qty: fmt.number(Number(line["qty"])) })}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-bold)", letterSpacing: "-.015em" }}>{String(line["name"])}</span>
                      {mods !== "" && <span style={{ display: "block", marginBlockStart: 3, fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-subtle)" }}>{mods}</span>}
                      {line["note"] ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, marginBlockStart: 3, fontSize: "var(--text-xs)", color: "var(--warn)", fontWeight: "var(--weight-semibold)" }}>
                          <Icon name="message-square" size={11} />
                          {String(line["note"])}
                        </span>
                      ) : null}
                    </span>
                    <span className="jk-mono" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)", whiteSpace: "nowrap" }}>{fmt.money(line["line_total"])}</span>
                  </div>
                );
              })}
            </div>
            {o["note"] ? (
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBlockStart: 14, padding: "10px 12px", borderRadius: "calc(var(--radius-block) - 2px)", background: "var(--warn-soft)", color: "var(--warn)", fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-bold)", lineHeight: 1.45 }}>
                <Icon name="message-square" size={13} style={{ marginBlockStart: 2 }} />
                {String(o["note"])}
              </div>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBlockStart: 14, paddingBlockStart: 14, borderBlockStart: "1px solid var(--border)" }}>
              {[
                { key: "sub", label: t("totals.subtotal"), value: fmt.money(o["subtotal"]), big: false, off: false },
                // What codes and offers took off, each by its name, as Adminium kept them with the order.
                ...(order.applied ?? []).map((one, i) => ({ key: `off-${String(i)}`, label: one.name, value: `−${fmt.money(one.amount)}`, big: false, off: true })),
                // …or, where their names are not told, the one figure the order itself keeps.
                ...((order.applied ?? []).length === 0 && Number(o["discount"] ?? 0) > 0 ? [{ key: "off", label: t("track.reductions"), value: `−${fmt.money(o["discount"])}`, big: false, off: true }] : []),
                // What the way costs: nothing is said of it on an order that is fetched.
                ...(brought ? [{ key: "fee", label: t("door.fee"), value: Number(o["delivery_fee"] ?? 0) > 0 ? fmt.money(o["delivery_fee"]) : t("door.free"), big: false, off: false }] : []),
                // Tax added on top: above the total. Prices with VAT inside (the order's own mark): the VAT the total holds, under it.
                ...(vatInside(o) ? [] : [{ key: "tax", label: t("totals.tax", { rate: fmt.percent(o["tax_rate"]) }), value: fmt.money(o["tax"]), big: false, off: false }]),
                { key: "total", label: t("totals.total"), value: fmt.money(o["total"]), big: true, off: false },
                ...(vatInside(o) ? [{ key: "vat", label: t("law.totals.vat", { rate: fmt.percent(o["tax_rate"]) }), value: fmt.money(o["tax"]), big: false, off: false }] : []),
                ...(order.payments ?? []).map((one) => ({
                  key: `card-${String(one.id)}`,
                  // A gift card's by its last four; one made online as paid online.
                  label: one["method"] === "online" ? t("pay.row") : t("track.card", { last4: String(one["card_last4"] ?? "") }),
                  value: `−${fmt.money(one["kept"] ?? one["amount"])}`,
                  big: false,
                  off: true,
                })),
                ...(givenBack > 0 ? [{ key: "given", label: t("track.givenBack"), value: `−${fmt.money(givenBack)}`, big: false, off: true }] : []),
                // What is left for the counter: said unless it was all paid online, which the card beside says.
                ...((order.payments ?? []).length > 0 && !paidOnline ? [{ key: "due", label: t(brought ? "door.toPay" : "offers.toPay"), value: fmt.money(toPay), big: false, off: false }] : []),
              ].map((r) => (
                <div key={r.key} style={{ display: "flex", alignItems: "baseline", gap: 10, ...(r.big ? { paddingBlockStart: 10, borderBlockStart: "1px solid var(--border)" } : {}) }}>
                  <span style={{ fontSize: r.big ? "var(--text-lg)" : "calc(var(--text-sm) + 0.5px)", fontWeight: r.big ? "var(--weight-heavy)" : "var(--weight-semibold)", color: r.big ? "var(--fg)" : r.off ? "var(--pos)" : "var(--fg-muted)" }}>
                    <bdi>{r.label}</bdi>
                  </span>
                  <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: r.big ? "var(--text-lg)" : "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-semibold)", color: r.big ? "var(--fg)" : r.off ? "var(--pos)" : "var(--fg-muted)", whiteSpace: "nowrap" }}>{r.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 5, padding: "17px 18px", borderRadius: "calc(var(--radius-block) + 4px)", background: "var(--surface)", border: "1px solid var(--border)" }}>
              <span className="jk-kicker">{t(brought ? "door.confirm.at" : "pick.title")}</span>
              <span className="jk-mono" style={{ fontSize: "calc(var(--text-xl) - 1px)", fontWeight: "var(--weight-semibold)" }}>{fmt.time(pickup)}</span>
              <span style={{ fontSize: "var(--text-xs)", color: "var(--fg-muted)" }}>{dayWord(pickup)}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 5, padding: "17px 18px", borderRadius: "calc(var(--radius-block) + 4px)", background: "var(--surface)", border: "1px solid var(--border)" }}>
              <span className="jk-kicker">{t(brought ? "door.to" : "track.pickUpAt")}</span>
              <span style={{ fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.02em", overflowWrap: "anywhere" }}>
                <bdi>{brought ? door : venue.street !== "" ? venue.street : venue.name}</bdi>
              </span>
              {brought && Boolean(o["door_note"]) && <span style={{ fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-muted)", overflowWrap: "anywhere" }}>{String(o["door_note"])}</span>}
              {!brought && venue.area !== null && <span className="jk-own" style={{ fontSize: "var(--text-xs)", color: "var(--fg-muted)" }}>{venue.area}</span>}
            </div>
            {paidOnline ? (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "15px 18px", borderRadius: "calc(var(--radius-block) + 4px)", background: "var(--pos-soft)", border: "1px solid var(--pos-soft)", color: "var(--pos)" }}>
                <Icon name="check-circle-2" size={16} />
                <span style={{ fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-bold)", lineHeight: 1.45 }}>{t(brought ? "door.paidOnline" : "pay.paidOnline")}</span>
                <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: "var(--text-base)", fontWeight: "var(--weight-semibold)" }}>{fmt.money(o["online_paid"])}</span>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "15px 18px", borderRadius: "calc(var(--radius-block) + 4px)", background: "var(--surface-2)", border: "1px solid var(--border)" }}>
                <Icon name="wallet" size={16} style={{ color: "var(--fg-muted)" }} />
                <span style={{ fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-bold)" }}>{t(brought ? "door.pay" : "confirm.pay")}</span>
                <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: "var(--text-base)", fontWeight: "var(--weight-semibold)" }}>{fmt.money(toPay)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
      {cancelAsk && (
        <ConfirmDialog
          title={t("track.cancel.title", { number: String(o["number"]) })}
          body={t("track.cancel.body")}
          onClose={() => useTrack.setState({ cancelAsk: false })}
          buttons={[
            { id: "cancel", label: t("track.cancel.yes"), kind: "danger", onClick: () => void cancel(), busy: cancelling },
            { id: "keep", label: t("track.cancel.keep"), kind: "ghost", onClick: () => useTrack.setState({ cancelAsk: false }) },
          ]}
        />
      )}
    </div>
  );
}

/**
 * An order waiting for its payment: its pickup time kept a few minutes.
 * Waiting, "Pay now" opens the same pay page again; back from it, the page
 * checks a few seconds; a payment that didn't finish leaves the choice to pay
 * again or to pay at pickup instead.
 */
function Paying({ order }: { order: OrderWithLines }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const pay = useTrack((s) => s.pay);
  const switching = useTrack((s) => s.switching);
  const brought = isDelivery(order.order);
  const time = fmt.time(String((brought ? order.order["deliver_at"] : null) ?? order.order["pickup_at"]));
  // Nothing is taken at the door: paying online is the one way.
  const canSwitch = !brought || doorWay(order.order["door_way"]) !== "none";
  const failed = pay === "failed" || pay === "refused" || pay === "busy";
  const busy = pay === "going" || switching;
  const instead = async () => {
    const result = await payAtPickupTracked();
    // Refused while a payment is open or paid: the line under the buttons says why.
    if (result !== "busy") toast(result === "moved" ? t(brought ? "door.instead.done" : "pay.instead.done") : t("pay.instead.failed"), result === "moved" ? "ok" : "warn");
  };
  if (pay === "checking") {
    return (
      <div role="status" style={{ display: "flex", alignItems: "center", gap: 12, padding: "24px clamp(18px,3vw,26px)", borderRadius: "var(--radius-card)", background: "var(--surface)", border: "1px solid var(--border)", fontSize: "var(--text-base)", fontWeight: "var(--weight-bold)" }}>
        <span aria-hidden="true" style={{ flex: "none", width: 16, height: 16, borderRadius: "var(--radius-pill)", border: "2px solid currentColor", borderInlineEndColor: "transparent", animation: "jn-spin .75s linear infinite" }} />
        {t("pay.checking")}
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 13, padding: "24px clamp(18px,3vw,26px)", borderRadius: "var(--radius-card)", background: "var(--surface)", border: "1px solid var(--border)" }}>
      <span style={{ width: 54, height: 54, borderRadius: "calc(var(--radius-block) + 4px)", background: failed ? "var(--warn-soft)" : "var(--surface-3)", color: failed ? "var(--warn)" : "var(--fg-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon name={failed ? "alert-circle" : "hourglass"} size={26} />
      </span>
      <span style={{ fontSize: "calc(var(--text-xl) - 1px)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.028em", textWrap: "pretty" }}>
        {pay === "refused" ? t("pay.refused") : failed ? t("pay.failed") : <Rich text={t(brought ? "door.waiting" : "pay.waiting")} parts={{ time: <span className="jk-mono">{time}</span> }} />}
      </span>
      {failed && (
        <p style={{ margin: 0, maxWidth: "48ch", fontSize: "var(--text-md)", lineHeight: 1.6, color: "var(--fg-muted)", textWrap: "pretty" }}>
          <Rich text={t(brought ? "door.keeping" : "pay.keeping")} parts={{ time: <span className="jk-mono" style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg)" }}>{time}</span> }} />
        </p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 11, marginBlockStart: 6 }}>
        <button className="jn-btn jk-btn-primary" onClick={() => void payTracked()} disabled={busy} aria-busy={pay === "going"} style={{ padding: "13px 21px", fontSize: "var(--text-md)", borderRadius: "var(--radius-control)" }}>
          <Icon name="lock" size={15} />
          {pay === "going" ? t("pay.taking") : t("pay.now")}
        </button>
        {failed && canSwitch && (
          <button className="jn-gi jk-btn-ghost" onClick={() => void instead()} disabled={busy} aria-busy={switching} style={{ padding: "13px 19px", fontSize: "var(--text-md)", borderRadius: "var(--radius-control)" }}>
            <Icon name="wallet" size={15} />
            {t(brought ? "door.instead" : "pay.instead")}
          </button>
        )}
      </div>
      {pay === "busy" ? (
        <span role="status" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-bold)", lineHeight: 1.5, color: "var(--warn)" }}>
          {t(brought ? "door.instead.busy" : "pay.instead.busy")}
        </span>
      ) : (
        <span style={{ fontSize: "calc(var(--text-xs) + 0.5px)", color: "var(--fg-subtle)" }}>{t("pay.now.sub")}</span>
      )}
    </div>
  );
}

export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="jn-view jk-shell">
      <div className="jn-404">
        <span className="jk-mono jn-404-num" aria-hidden="true">
          404
        </span>
        <h1 className="jn-404-title">{t("notFound.title")}</h1>
        <p className="jn-404-text">{t("notFound.body")}</p>
        <div className="jn-404-presses">
          <button className="jn-btn jk-btn-primary jn-404-menu" onClick={() => goDiner("menu")}>
            <Icon name="utensils" size={16} />
            {t("home.cta.menu")}
          </button>
          <button className="jn-gi jk-btn-ghost jn-404-home" onClick={() => goDiner("home")}>
            <Icon name="home" size={16} />
            {t("notFound.home")}
          </button>
        </div>
      </div>
    </div>
  );
}
