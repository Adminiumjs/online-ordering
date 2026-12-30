/**
 * Orders brought to the door, in the kitchen: the tag and the address on a
 * card, what looks wrong with a delivery, the orders that are with the driver
 * (above the columns until each is closed), putting an address right, and a
 * manager's delivery settings with the areas.
 *
 * Rounds, vans and drivers are Deliveries'; what it says of an order's stop is
 * said here in one line. An order to deliver is worked from its own `way`, so
 * one that is open when Deliveries is taken away is still finished by hand.
 */
import { useId, useState } from "react";

import { ConfirmDialog } from "../components/Confirm.tsx";
import { Icon } from "../components/Icon.tsx";
import { Modal } from "../components/Modal.tsx";
import { Switch } from "../components/Switch.tsx";
import type { OrderWithLines } from "../data/ports.ts";
import type { Row } from "../data/wire.ts";
import { useNow } from "../data/sources.ts";
import { useI18n, type MessageKey, type TFunction } from "../i18n/index.tsx";
import { addressLine, areaOfRow, codesOf, covers, isDelivery, STAGE, stageOf } from "../lib/delivery.ts";
import type { Formatter } from "../lib/format.ts";
import { mailable } from "../lib/plainText.ts";
import { vatInside } from "../lib/vat.ts";
import { addressDraftOf, closeNotDelivered, dayOf, isManager, kToday, NO_CARD, owed, saveAddressDraft, saveArea, saveDelivery, useKitchen, type AreaValues } from "../state/kitchen.ts";
import { toast } from "../state/ui.ts";
import { useKFmt } from "./fmt.ts";
import { sayRefused } from "./moves.ts";

/** The states in which the food is not at the door yet: the address may still be put right. */
const OPEN = ["placed", "confirmed", "preparing", "ready", "on_way"];
export const isOpenDelivery = (o: Row): boolean => isDelivery(o) && OPEN.includes(String(o["status"]));

export function DeliveryTag() {
  const { t } = useI18n();
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 999, background: "var(--accent-soft)", color: "var(--accent-ink)", fontSize: 10.5, fontWeight: 800 }}>
      <Icon name="truck" size={11} />
      {t("kdoor.tag")}
    </span>
  );
}

/** What looks wrong with a delivery: a postcode its area does not cover, a sum below what the area asks for. Said, never stopped. */
export function cautions(t: TFunction, fmt: Formatter, o: Row, areaRows: readonly Row[]): string[] {
  if (!isOpenDelivery(o)) return [];
  const out: string[] = [];
  const area = areaRows.find((row) => Number(row.id) === Number(o["area_id"]));
  const code = String(o["postcode"] ?? "").trim();
  const name = String(o["area_name"] ?? "");
  if (area !== undefined && code !== "" && areaOfRow(area).postcodes !== "" && !covers(areaOfRow(area), code)) out.push(t("kdoor.warn.foreign", { postcode: `\u2068${code}\u2069`, area: name }));
  if (area !== undefined && code === "" && areaOfRow(area).postcodes !== "" && addressLine(o) !== "") out.push(t("kdoor.warn.noCode", { area: name }));
  if (Number(o["under_least"] ?? 0) === 1) out.push(t("kdoor.warn.least", { area: name, least: fmt.money(o["area_least"]) }));
  return out;
}

/** The driver handed over what the kitchen had taken back or cancelled meanwhile: nowhere else would it be seen. */
export function handedAnyway(t: TFunction, fmt: Formatter, o: Row): string | null {
  if (!isDelivery(o) || stageOf(o) !== STAGE.delivered || ["on_way", "delivered"].includes(String(o["status"]))) return null;
  const at = o["delivery_ended_at"];
  return at ? t("kdoor.warn.handed", { time: fmt.time(String(at)) }) : t("kdoor.warn.handedSome");
}

export function Cautions({ order }: { order: OrderWithLines }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  const areaRows = useKitchen((s) => s.areaRows);
  const handed = handedAnyway(t, fmt, order.order);
  const all = [...(handed === null ? [] : [handed]), ...cautions(t, fmt, order.order, areaRows)];
  if (all.length === 0) return null;
  return (
    <div role="note" style={{ display: "flex", flexDirection: "column", gap: 4, marginBlockEnd: 11, padding: "9px 11px", borderRadius: 10, background: "var(--warn-soft)", color: "var(--warn)", fontSize: 12, fontWeight: 700, lineHeight: 1.45 }}>
      {all.map((one) => (
        <span key={one} style={{ display: "flex", gap: 7 }}>
          <Icon name="triangle-alert" size={13} style={{ marginBlockStart: 2 }} />
          <span>{one}</span>
        </span>
      ))}
    </div>
  );
}

/** Where a card's order goes: its area, its address, when it is to be at the door, and how far its round is. */
export function DoorLine({ order }: { order: OrderWithLines }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  const o = order.order;
  const where = addressLine(o);
  const stop = o["status"] === "ready" ? stopWord(t, fmt, o) : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBlockEnd: 11, fontSize: 12, lineHeight: 1.45, color: "var(--fg-muted)" }}>
      <span style={{ display: "flex", gap: 7 }}>
        <Icon name="map-pin" size={13} style={{ marginBlockStart: 2, color: "var(--accent-ink)" }} />
        <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
          <bdi style={{ fontWeight: 800, color: "var(--fg)" }}>{String(o["area_name"] ?? "")}</bdi>
          {where !== "" && (
            <>
              {" "}· <bdi>{where}</bdi>
            </>
          )}
        </span>
      </span>
      {stop !== null && (
        <span data-stop={String(stageOf(o) ?? "")} style={{ display: "flex", gap: 7, fontWeight: 700 }}>
          <Icon name="truck" size={13} style={{ marginBlockStart: 2 }} />
          {stop}
        </span>
      )}
    </div>
  );
}

/** What Deliveries says of a stop that has not left yet; null while it said nothing. */
export function stopWord(t: TFunction, fmt: Formatter, o: Row): string | null {
  const stage = stageOf(o);
  // On a round the office has not let out yet, it is on a round all the same.
  if (stage === 1 && o["delivery_state"] !== "planned") return t("kdoor.stop.waiting");
  if (stage !== 1 && stage !== 2) return null;
  return o["window_from"] && o["window_to"] ? t("kdoor.stop.window", { from: fmt.time(String(o["window_from"])), to: fmt.time(String(o["window_to"])) }) : t("kdoor.stop.planned");
}

const WHY = ["nobody_there", "refused", "wrong_address", "damaged", "no_access", "out_of_time", "called_back"];
/** Why a delivery failed: one of Deliveries' own reasons in the reader's language, or the kitchen's own words as they are. */
export function whyWord(t: TFunction, note: unknown): string {
  const said = String(note ?? "").trim();
  return WHY.includes(said) ? t(`kdoor.why.${said}` as MessageKey) : said;
}

/** The orders that are not on the columns any more, or should not be there still: with the driver, or left from a day before. */
export function roadOrders(orders: readonly OrderWithLines[], today: string): OrderWithLines[] {
  return orders
    .filter((o) => isDelivery(o.order) && (o.order["status"] === "on_way" || (o.order["status"] === "ready" && dayOf(o) < today)))
    .sort((a, b) => Date.parse(String(a.order["deliver_at"] ?? a.order["pickup_at"])) - Date.parse(String(b.order["deliver_at"] ?? b.order["pickup_at"])));
}

/** With the driver: one row each, until it is written down as delivered or not. */
export function OnTheRoad() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const now = useNow();
  const orders = useKitchen((s) => s.orders);
  const list = roadOrders(orders, kToday(now));
  if (list.length === 0) return null;
  return (
    <section aria-label={t("kdoor.road.title")} style={{ marginBlockEnd: "clamp(12px,1.6vw,18px)", padding: "4px 14px 6px", borderRadius: 14, background: "var(--surface)", border: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9, paddingBlock: 9 }}>
        <Icon name="truck" size={15} style={{ color: "var(--accent-ink)" }} />
        <h2 style={{ margin: 0, fontSize: 13.5, fontWeight: 800, letterSpacing: "-.02em" }}>{t("kdoor.road.title")}</h2>
        <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: 12, fontWeight: 600, color: "var(--fg-muted)" }}>
          {fmt.number(list.length)}
        </span>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {list.map((order) => (
          <RoadRow key={order.order.id} order={order} />
        ))}
      </ul>
    </section>
  );
}

function RoadRow({ order }: { order: OrderWithLines }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  const o = order.order;
  const number = String(o["number"]);
  const stage = stageOf(o);
  const failed = stage === 5;
  const there = stage === 4;
  const said = there
    ? t("kdoor.road.delivered", { time: fmt.time(String(o["delivery_ended_at"] ?? o["on_way_at"])) })
    : failed
      ? `${o["again_on"] ? t("kdoor.road.again", { date: fmt.dayShort(String(o["again_on"]).slice(0, 10)) }) : t("kdoor.road.failed")}${o["delivery_note"] ? ` · ${whyWord(t, o["delivery_note"])}` : ""}`
      : o["status"] === "ready"
        ? t("kdoor.road.ready", { time: `${fmt.dayShort(dayOf(order))}, ${fmt.time(String(o["ready_at"] ?? o["pickup_at"]))}` })
        : t("kdoor.road.since", { time: fmt.time(String(o["on_way_at"] ?? o["pickup_at"])) });
  const left = owed(o);
  return (
    <li data-road={number} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", paddingBlock: 9, borderBlockStart: "1px solid var(--border)", fontSize: 13 }}>
      <button className="jn-nav" onClick={() => useKitchen.setState({ ticket: o.id })} aria-label={t("kitchen.openTicketShort", { number })} style={{ display: "inline-flex", alignItems: "baseline", gap: 8, border: "none", background: "transparent", padding: 0, color: "var(--fg)", cursor: "pointer", fontFamily: "inherit", fontSize: 13 }}>
        <span className="jk-mono" style={{ fontSize: 14, fontWeight: 600 }}>
          {t("confirm.number", { number })}
        </span>
        <bdi style={{ fontWeight: 700 }}>{String(o["name"] ?? "")}</bdi>
      </button>
      <bdi style={{ color: "var(--fg-muted)" }}>{String(o["area_name"] ?? "")}</bdi>
      <span style={{ flex: "1 1 180px", minWidth: 0, fontWeight: 700, color: failed ? "var(--danger)" : there ? "var(--warn)" : "var(--fg-muted)" }}>{said}</span>
      {left > 0 && <span className="jk-mono" style={{ fontWeight: 600 }}>{fmt.money(left)}</span>}
      <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>
        {!there && o["status"] === "on_way" && (
          <button className={failed ? "jn-btn jk-btn-sm is-primary" : "jn-gi jk-btn-sm"} onClick={() => useKitchen.setState({ askNotDelivered: o.id })} style={{ height: 36, paddingInline: 12, borderRadius: 10 }}>
            {t("kdoor.btn.not")}
          </button>
        )}
        <button className={failed ? "jn-gi jk-btn-sm" : "jn-btn jk-btn-sm is-primary"} onClick={() => useKitchen.setState({ handoff: { id: o.id, paid: null, busy: false, card: NO_CARD } })} style={{ height: 36, paddingInline: 13, borderRadius: 10 }}>
          <Icon name="check" size={14} />
          {t(there && left > 0 ? "kdoor.btn.howPaid" : "kdoor.btn.delivered")}
        </button>
      </span>
    </li>
  );
}

/** "Close as not delivered?" */
export function NotDeliveredDialog() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const id = useKitchen((s) => s.askNotDelivered);
  const order = useKitchen((s) => s.orders.find((o) => o.order.id === s.askNotDelivered));
  const [busy, setBusy] = useState(false);
  if (id === null || order === undefined) return null;
  const number = String(order.order["number"]);
  const close = () => useKitchen.setState({ askNotDelivered: null });
  const go = async () => {
    setBusy(true);
    const result = await closeNotDelivered(id);
    setBusy(false);
    close();
    if (result.ok) toast(t("kdoor.not.done", { number }), "warn");
    else sayRefused(t, fmt, result, number, String(order.order["name"] ?? ""));
  };
  return (
    <ConfirmDialog
      title={t("kdoor.not.title", { number })}
      body={t(mailable(order.order["email"]) ? "kdoor.not.body" : "kdoor.not.bodyCall")}
      onClose={close}
      buttons={[
        { id: "not", label: t("kdoor.not.yes"), kind: "danger", busy, onClick: () => void go() },
        { id: "keep", label: t("kdoor.not.keep"), kind: "ghost", onClick: close },
      ]}
    />
  );
}

/** The ticket's own part: where to, the note for the driver, and the press that puts the address right. */
export function TicketAddress({ order }: { order: OrderWithLines }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  const o = order.order;
  const where = addressLine(o);
  const stop = o["status"] === "ready" ? stopWord(t, fmt, o) : null;
  return (
    <div style={{ marginBlockStart: 12, display: "flex", flexDirection: "column", gap: 5, padding: "14px 15px", borderRadius: 13, background: "var(--surface-2)", border: "1px solid var(--border)", minWidth: 0 }}>
      <span className="jk-kicker">{t("kdoor.address")}</span>
      <span style={{ fontSize: 14.5, fontWeight: 800, letterSpacing: "-.02em", overflowWrap: "anywhere" }}>
        <bdi>{where === "" ? t("kdoor.address.gone") : where}</bdi>
      </span>
      {o["door_note"] ? <span style={{ fontSize: 12.5, color: "var(--fg-muted)", overflowWrap: "anywhere" }}><bdi>{String(o["door_note"])}</bdi></span> : null}
      <span style={{ fontSize: 12, color: "var(--fg-muted)" }}>
        <bdi>{String(o["area_name"] ?? "")}</bdi> · {t("kdoor.fee")} <span className="jk-mono">{fmt.money(o["delivery_fee"])}</span>
        {stop !== null && <> · {stop}</>}
      </span>
      {isOpenDelivery(o) && (
        <button className="jn-gi jk-btn-sm" onClick={() => useKitchen.setState({ addressDraft: addressDraftOf(o) })} style={{ alignSelf: "flex-start", marginBlockStart: 4, height: 32, paddingInline: 11, borderRadius: 9 }}>
          <Icon name="pencil" size={13} />
          {t("kdoor.address.fix")}
        </button>
      )}
    </div>
  );
}

const box = (bad = false) => ({ width: "100%", height: 42, paddingInline: 13, borderRadius: 11, border: `1px solid ${bad ? "var(--danger)" : "var(--border-strong)"}`, background: "var(--surface-2)", color: "var(--fg)", fontSize: 14, fontWeight: 600 }) as const;
const labelStyle = { display: "block", fontSize: 12.5, fontWeight: 700, marginBlockEnd: 7 } as const;

export function AddressSheet() {
  const { t } = useI18n();
  const draft = useKitchen((s) => s.addressDraft);
  const titleId = useId();
  if (draft === null) return null;
  const close = () => useKitchen.setState({ addressDraft: null });
  const edit = (patch: Partial<typeof draft>) => useKitchen.setState({ addressDraft: { ...draft, ...patch } });
  const go = async () => {
    const ok = await saveAddressDraft();
    toast(t(ok ? "kdoor.address.saved" : "kdoor.address.failed"), ok ? "ok" : "warn");
  };
  const fields = [
    { id: "line1", label: t("kdoor.line1"), max: 120, wide: true },
    { id: "line2", label: t("kdoor.line2"), max: 120, wide: true },
    { id: "postcode", label: t("kdoor.postcode"), max: 16, wide: false },
    { id: "town", label: t("kdoor.town"), max: 80, wide: false },
    { id: "note", label: t("kdoor.note"), max: 140, wide: true },
  ] as const;
  return (
    <Modal labelledBy={titleId} width={460} z={600} onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void go();
        }}
        style={{ display: "flex", flexDirection: "column", minHeight: 0 }}
      >
        <div style={{ padding: "22px 22px 6px", overflowY: "auto" }}>
          <h2 id={titleId} style={{ margin: 0, fontSize: 21, fontWeight: 800, letterSpacing: "-.03em" }}>
            {t("kdoor.address.fix")}
          </h2>
          <p style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.55, color: "var(--fg-muted)" }}>{t("kdoor.address.note")}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 13, marginBlockStart: 16 }}>
            {fields.map((f) => (
              <div key={f.id} style={f.wide ? { gridColumn: "1/-1" } : {}}>
                <label htmlFor={`jn-ka-${f.id}`} style={labelStyle}>
                  {f.label}
                </label>
                <input id={`jn-ka-${f.id}`} className="jn-fld" value={draft[f.id]} maxLength={f.max} onChange={(e) => edit({ [f.id]: e.target.value })} style={box()} />
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, padding: "16px 22px 20px", marginBlockStart: 14, borderBlockStart: "1px solid var(--border)", background: "var(--surface-2)" }}>
          <button type="button" className="jn-gi jk-btn-ghost" onClick={close} style={{ height: 46, padding: "0 18px", borderRadius: 12, fontSize: 14 }}>
            {t("kpay.cancel")}
          </button>
          <button type="submit" className="jn-btn jk-btn-primary" disabled={draft.busy || draft.line1.trim() === ""} aria-busy={draft.busy} style={{ flex: 1, height: 46, borderRadius: 12, fontSize: 14 }}>
            {t("kdoor.address.save")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── a manager's: delivery, and the areas ─────────────────────────────────────

const yes = (value: unknown): boolean => value === true || value === 1;

function Line({ title, hint, on, disabled, onToggle }: { title: string; hint: string | null; on: boolean; disabled: boolean; onToggle: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: "-.015em" }}>{title}</span>
        {hint !== null && <span style={{ fontSize: 13, lineHeight: 1.55, color: "var(--fg-muted)" }}>{hint}</span>}
      </span>
      <Switch on={on} label={title} disabled={disabled} onToggle={onToggle} />
    </div>
  );
}

/** What stands on the Hours page while Deliveries is there. Managers change it; everyone in the kitchen sees it. */
export function DeliverySettings() {
  const { t } = useI18n();
  const settings = useKitchen((s) => s.settings);
  const rows = useKitchen((s) => s.areaRows);
  const online = useKitchen((s) => s.payments.on);
  const [open, setOpen] = useState<number | "new" | null>(null);
  const manager = isManager();
  const on = yes(settings?.["delivery_on"]);
  const [cash, card] = [yes(settings?.["door_cash"]), yes(settings?.["door_card"])];
  const live = rows.some((row) => yes(row["active"]));
  const payable = online || cash || card;
  // What stands in the way of switching it on; once it is on, of switching off what makes it work.
  const missing = !live ? t("kdoor.set.needArea") : !payable ? t("kdoor.set.needPay") : null;
  const save = (values: Parameters<typeof saveDelivery>[0], said?: string) => void saveDelivery(values).then((ok) => toast(ok ? (said ?? t("kitchen.hours.saved")) : t("kitchen.hours.saveFailed"), ok ? "ok" : "warn"));
  const takes = (column: "door_cash" | "door_card", now: boolean, other: boolean) => {
    if (now && on && !other && !online) toast(t("kdoor.set.needPay"), "warn");
    else save({ [column]: !now });
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, marginBlockStart: 14 }}>
      <Line
        title={t("kdoor.set.on")}
        hint={!on && missing !== null ? missing : t("kdoor.set.onHint")}
        on={on}
        disabled={!manager || (!on && missing !== null)}
        onToggle={() => save({ delivery_on: !on }, t(on ? "kdoor.set.turnedOff" : "kdoor.set.turnedOn"))}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ fontSize: 14.5, fontWeight: 800, letterSpacing: "-.02em" }}>{t("kdoor.set.takes")}</span>
          <span style={{ fontSize: 13, lineHeight: 1.55, color: "var(--fg-muted)" }}>{t("kdoor.set.takesHint")}</span>
        </span>
        <Line title={t("kitchen.handoff.cash")} hint={null} on={cash} disabled={!manager} onToggle={() => takes("door_cash", cash, card)} />
        <Line title={t("kitchen.handoff.card")} hint={null} on={card} disabled={!manager} onToggle={() => takes("door_card", card, cash)} />
      </div>
      {/* Where the prices include VAT the fee includes it too: nothing to choose. */}
      {settings !== null && !vatInside(settings) && <Line title={t("kdoor.set.taxFee")} hint={t("kdoor.set.taxFeeHint")} on={settings["tax_on_fee"] !== false && settings["tax_on_fee"] !== 0} disabled={!manager} onToggle={() => save({ tax_on_fee: settings["tax_on_fee"] === false || settings["tax_on_fee"] === 0 })} />}
      <div>
        <span style={{ display: "block", fontSize: 14.5, fontWeight: 800, letterSpacing: "-.02em" }}>{t("kdoor.set.areas")}</span>
        <span style={{ display: "block", marginBlockStart: 4, fontSize: 13, lineHeight: 1.55, color: "var(--fg-muted)" }}>{t("kdoor.set.areasHint")}</span>
        <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0 }}>
          {rows.length === 0 && <li style={{ paddingBlock: 10, fontSize: 13, color: "var(--fg-subtle)" }}>{t("kdoor.set.none")}</li>}
          {rows.map((row) => (
            <li key={row.id} style={{ borderBlockEnd: "1px solid var(--border)" }}>{open === row.id ? <AreaForm key={row.id} row={row} onDone={() => setOpen(null)} /> : <AreaLine row={row} manager={manager} onEdit={() => setOpen(Number(row.id))} />}</li>
          ))}
        </ul>
        {manager &&
          (open === "new" ? (
            <AreaForm row={null} onDone={() => setOpen(null)} />
          ) : (
            <button className="jn-btn jk-btn-sm is-primary" onClick={() => setOpen("new")} style={{ marginBlockStart: 14 }}>
              <Icon name="plus" size={14} />
              {t("kdoor.set.add")}
            </button>
          ))}
      </div>
    </div>
  );
}

function AreaLine({ row, manager, onEdit }: { row: Row; manager: boolean; onEdit: () => void }) {
  const { t } = useI18n();
  const fmt = useKFmt();
  const area = areaOfRow(row);
  const active = yes(row["active"]);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", paddingBlock: 10 }}>
      <span style={{ flex: "1 1 180px", minWidth: 0, display: "flex", flexDirection: "column", gap: 2, opacity: active ? 1 : 0.6 }}>
        <span style={{ fontSize: 14, fontWeight: 700 }}>
          <bdi>{area.name}</bdi>
        </span>
        <span className={area.postcodes === "" ? undefined : "jk-mono"} style={{ fontSize: 12.5, color: "var(--fg-muted)", overflowWrap: "anywhere" }}>
          {area.postcodes === "" ? t("kdoor.set.byName") : <bdi dir="ltr">{area.postcodes}</bdi>}
        </span>
      </span>
      <span className="jk-mono" style={{ fontSize: 12.5, fontWeight: 600, color: "var(--fg-muted)" }}>
        {t("kdoor.area.summary", { fee: fmt.money(area.fee), minutes: fmt.number(area.minutes) })}
      </span>
      {manager && (
        <button className="jn-gi jk-iconbtn is-sm" onClick={onEdit} aria-label={t("kdoor.set.edit", { area: area.name })} title={t("kdoor.set.edit", { area: area.name })}>
          <Icon name="pencil" size={14} />
        </button>
      )}
      <Switch on={active} label={t("kdoor.set.inUse", { area: area.name })} disabled={!manager} onToggle={() => void saveArea(row.id, { active: !active }).then((ok) => toast(ok ? t("kdoor.area.saved", { area: area.name }) : t("kitchen.hours.saveFailed"), ok ? "ok" : "warn"))} />
    </div>
  );
}

/** What was typed as money: "3,50" and "3.50" are the same; null for nothing typed, undefined for what is no amount. */
export function moneyTyped(text: string): string | null | undefined {
  const said = text.trim().replace(",", ".");
  if (said === "") return null;
  return /^\d{1,7}(\.\d{1,3})?$/.test(said) ? said : undefined;
}

function AreaForm({ row, onDone }: { row: Row | null; onDone: () => void }) {
  const { t } = useI18n();
  const count = useKitchen((s) => s.areaRows.length);
  const id = useId();
  const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
  const shown = (value: unknown) => (value === null || value === undefined || value === "" ? "" : String(Number(value)));
  const [draft, setDraft] = useState({ name: text(row?.["name"]), postcodes: text(row?.["postcodes"]), fee: shown(row?.["fee"]), free_from: shown(row?.["free_from"]), least: shown(row?.["least"]), minutes: shown(row?.["minutes"] ?? 30) });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const odd = codesOf(draft.postcodes).odd;
  const minutes = Number(draft.minutes);
  const errors: Partial<Record<keyof typeof draft, string>> = {
    ...(draft.name.trim() === "" ? { name: t("kdoor.area.errName") } : {}),
    ...(odd.length > 0 ? { postcodes: t("kdoor.area.errCodes", { odd: `\u2068${odd.join(", ")}\u2069` }) } : {}),
    ...Object.fromEntries((["fee", "free_from", "least"] as const).filter((one) => moneyTyped(draft[one]) === undefined).map((one) => [one, t("kdoor.area.errMoney")])),
    ...(!/^\d+$/.test(draft.minutes.trim()) || minutes < 5 || minutes > 240 ? { minutes: t("kdoor.area.errMinutes") } : {}),
  };
  const fields: { id: keyof typeof draft; label: string; max: number; wide: boolean; mode: "text" | "decimal" | "numeric" }[] = [
    { id: "name", label: t("kdoor.area.name"), max: 80, wide: true, mode: "text" },
    { id: "postcodes", label: t("kdoor.area.postcodes"), max: 500, wide: true, mode: "text" },
    { id: "fee", label: t("kdoor.area.fee"), max: 10, wide: false, mode: "decimal" },
    { id: "free_from", label: t("kdoor.area.freeFrom"), max: 10, wide: false, mode: "decimal" },
    { id: "least", label: t("kdoor.area.least"), max: 10, wide: false, mode: "decimal" },
    { id: "minutes", label: t("kdoor.area.minutes"), max: 3, wide: false, mode: "numeric" },
  ];
  const go = async () => {
    setTried(true);
    if (Object.keys(errors).length > 0) return;
    const values: AreaValues = {
      name: draft.name.trim(),
      postcodes: draft.postcodes.trim() === "" ? null : draft.postcodes.trim(),
      fee: moneyTyped(draft.fee) ?? "0",
      free_from: moneyTyped(draft.free_from) ?? null,
      least: moneyTyped(draft.least) ?? null,
      minutes,
      ...(row === null ? { position: count + 1, active: true } : {}),
    };
    setBusy(true);
    const ok = await saveArea(row === null ? null : row.id, values);
    setBusy(false);
    toast(ok ? t("kdoor.area.saved", { area: String(values.name) }) : t("kitchen.hours.saveFailed"), ok ? "ok" : "warn");
    if (ok) onDone();
  };
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
      style={{ marginBlock: 12, padding: 14, borderRadius: 14, background: "var(--surface-2)", border: "1px solid var(--border)" }}
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 12 }}>
        {fields.map((f) => {
          const bad = tried && errors[f.id] !== undefined;
          return (
            <div key={f.id} style={f.wide ? { gridColumn: "1/-1" } : {}}>
              <label htmlFor={`${id}-${f.id}`} style={labelStyle}>
                {f.label}
              </label>
              <input
                id={`${id}-${f.id}`}
                className={f.id === "name" ? "jn-fld" : "jn-fld jk-mono"}
                {...(f.id === "name" ? {} : { dir: "ltr" })}
                inputMode={f.mode}
                maxLength={f.max}
                value={draft[f.id]}
                onChange={(e) => setDraft({ ...draft, [f.id]: e.target.value })}
                aria-invalid={bad}
                aria-describedby={bad ? `${id}-${f.id}-msg` : undefined}
                style={{ ...box(bad), background: "var(--surface)" }}
              />
              {bad && (
                <span id={`${id}-${f.id}-msg`} role="alert" style={{ display: "block", marginBlockStart: 6, fontSize: 12, fontWeight: 600, color: "var(--danger)" }}>
                  {errors[f.id]}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 10, marginBlockStart: 14 }}>
        <button type="submit" className="jn-btn jk-btn-sm is-primary" disabled={busy} aria-busy={busy}>
          {t("kdoor.area.save")}
        </button>
        <button type="button" className="jn-gi jk-btn-sm" onClick={onDone}>
          {t("kpay.cancel")}
        </button>
      </div>
    </form>
  );
}
