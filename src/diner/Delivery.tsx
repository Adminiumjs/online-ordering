/**
 * An order brought to the door, at checkout: which way it goes out, where to,
 * and what the way costs and takes. All of it is drawn only while the kitchen
 * delivers (`deliveryOffered`); without, the page is the pickup page it was.
 *
 * The area is found by the postcode; an area the kitchen keeps without
 * postcodes is picked by its name. What the way costs is said here as the
 * area says it, and charged as Adminium's quote says it.
 */
import { useId, useRef, type CSSProperties, type ReactNode } from "react";

import { useFmt, useVenue } from "../app/venue.ts";
import { Icon } from "../components/Icon.tsx";
import type { Row } from "../data/wire.ts";
import { useI18n } from "../i18n/index.tsx";
import { addressLine, atDoor, doorOf, namedAreas, type Area, type DoorWay } from "../lib/delivery.ts";
import { instantOf, type Day } from "../lib/venueTime.ts";
import { useAccount } from "../state/account.ts";
import { belowLeast, chosenArea, delivering, deliveryOffered, freshQuote, goodsOf, NO_ADDRESS, setKeepAddress, setTo, setToArea, setWay, touchTo, useDiner, type DoorAddress } from "../state/diner.ts";

export const LINE_MAX = 120;
export const POSTCODE_MAX = 16;
export const TOWN_MAX = 80;
export const DOOR_NOTE_MAX = 140;

export interface Door {
  /** This order is to be brought. */
  on: boolean;
  area: Area | null;
  /** What the driver takes. */
  takes: DoorWay;
}

export function useDoor(): Door {
  const on = useDiner(() => delivering());
  const area = useDiner((s) => chosenArea(s));
  const takes = useDiner((s) => doorOf(s.data?.settings));
  return { on, area: on ? area : null, takes };
}

/** A time of the kitchen's as the page says it: when the order is ready or, for one that is brought, when it is at the door. */
export function useShownTime(): (day: Day, time: string) => string {
  const fmt = useFmt();
  const { area } = useDoor();
  return (day, time) => (area === null ? fmt.wall(day, time) : fmt.time(atDoor(instantOf(day, time, fmt.zone), area.minutes)));
}

/** What is said of paying at the door, by what the driver takes. */
export const DOOR_PAY = { none: "door.pay.only", cash: "door.pay.cash", card: "door.pay.card", either: "door.pay.either" } as const;
export const DOOR_BY = { none: "door.nothing", cash: "door.way.cash", card: "door.way.card", either: "confirm.cashOrCard" } as const;

/** Why an order that is to be brought cannot be sent yet; null when nothing of its delivery is missing. */
export function useDoorBlock(): string | null {
  const { t } = useI18n();
  const fmt = useFmt();
  const door = useDoor();
  const s = useDiner();
  if (!door.on) return null;
  if (s.form.phone.trim() === "") return t("door.block.phone");
  if (s.to.line1.trim() === "") return t("door.block.address");
  if (s.fieldErrors.door !== undefined) return t("door.note.plain");
  if (door.area === null) {
    if (namedAreas(s.data?.areas ?? []).length > 0) return t("door.block.area");
    return s.to.postcode.trim() === "" ? t("door.block.postcode") : t("door.block.notThere");
  }
  const least = belowLeast();
  const quote = freshQuote();
  if (least !== null && quote !== null) return t("door.block.least", { more: fmt.money(least - goodsOf(quote.data)), area: door.area.name, least: fmt.money(least) });
  return null;
}

const card: CSSProperties = { padding: 22, borderRadius: "calc(var(--radius-card) - 2px)", background: "var(--surface)", border: "1px solid var(--border)" };

/** Pick up, or have it brought. One tab stop, arrows move the choice; locked while a press is unanswered. */
export function WayChoice({ locked }: { locked: boolean }) {
  const { t } = useI18n();
  const venue = useVenue();
  const offered = useDiner(() => deliveryOffered());
  const way = useDiner((s) => s.way);
  const headId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  if (!offered) return null;
  const options = [
    { id: "pickup" as const, icon: "shopping-bag" as const, title: t("way.pickup"), sub: venue.street !== "" ? venue.street : venue.name },
    { id: "delivery" as const, icon: "truck" as const, title: t("way.delivery"), sub: t("way.delivery.sub") },
  ];
  const pick = (id: "pickup" | "delivery") => {
    setWay(id);
    // Someone signed in starts from where it went last.
    const last = useAccount.getState().addresses[0];
    if (id === "delivery" && last !== undefined && useDiner.getState().to === NO_ADDRESS) setTo(addressOf(last));
  };
  const move = (from: number, by: number) => {
    const next = (from + by + options.length) % options.length;
    pick(options[next]!.id);
    refs.current[next]?.focus();
  };
  return (
    <div style={card}>
      <span id={headId} className="jk-cardlabel" style={{ gap: 8 }}>
        <Icon name="shopping-bag" size={14} style={{ color: "var(--accent-ink)" }} />
        {t("way.title")}
      </span>
      <div role="radiogroup" aria-labelledby={headId} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10, marginBlockStart: 14 }}>
        {options.map((o, i) => {
          const on = way === o.id;
          return (
            <button
              key={o.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              disabled={locked}
              onClick={() => pick(o.id)}
              onKeyDown={(e) => {
                const by = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
                if (by === undefined) return;
                e.preventDefault();
                move(i, by);
              }}
              style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 64, padding: "14px 16px", borderRadius: "calc(var(--radius-control) + 2px)", border: `1px solid ${on ? "var(--accent)" : "var(--border)"}`, background: on ? "var(--accent-soft)" : "var(--surface-2)", color: "var(--fg)", textAlign: "start", cursor: locked ? "default" : "pointer", fontFamily: "inherit" }}
            >
              <Icon name={o.icon} size={20} style={{ color: on ? "var(--accent-ink)" : "var(--fg-muted)" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
                <span style={{ fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.02em" }}>{o.title}</span>
                <span style={{ fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-muted)" }}>
                  <bdi>{o.sub}</bdi>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const addressOf = (row: Row): DoorAddress => ({
  line1: String(row["address_line1"] ?? ""),
  line2: String(row["address_line2"] ?? ""),
  postcode: String(row["postcode"] ?? ""),
  town: String(row["town"] ?? ""),
  note: String(row["door_note"] ?? ""),
});
const sameAs = (a: DoorAddress, b: DoorAddress) => (["line1", "line2", "postcode", "town"] as const).every((part) => a[part].trim().toLowerCase() === b[part].trim().toLowerCase());

const field = (bad: boolean): CSSProperties => ({ width: "100%", padding: "13px 15px", borderRadius: "var(--radius-control)", border: `1px solid ${bad ? "var(--danger)" : "var(--border-control)"}`, background: "var(--surface-2)", color: "var(--fg)", fontSize: "var(--text-base)", fontFamily: "inherit" });

function Labelled({ id, label, optional = false, error, hint = null, children }: { id: string; label: string; optional?: boolean; error: string | null; hint?: string | null; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-bold)", marginBlockEnd: 7 }}>
        {label}
        {optional && <span style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg-subtle)" }}> {t("co.optional")}</span>}
      </label>
      {children}
      {error !== null ? (
        <span id={`${id}-msg`} role="alert" style={{ display: "flex", alignItems: "center", gap: 6, marginBlockStart: 7, fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)", color: "var(--danger)" }}>
          <Icon name="alert-circle" size={13} />
          {error}
        </span>
      ) : (
        hint !== null && (
          <span id={`${id}-msg`} style={{ display: "block", marginBlockStart: 7, fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-subtle)" }}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

/** Where the order goes: a saved address or a typed one, its area by the postcode (or by name), and a note for the driver. */
export function AddressCard() {
  const { t } = useI18n();
  const fmt = useFmt();
  const door = useDoor();
  const to = useDiner((s) => s.to);
  const touched = useDiner((s) => s.toTouched);
  const areas = useDiner((s) => s.data?.areas);
  const picked = useDiner((s) => s.toArea);
  const keep = useDiner((s) => s.keepAddress);
  const plain = useDiner((s) => s.fieldErrors.door !== undefined);
  const saved = useAccount((s) => s.addresses);
  const person = useAccount((s) => s.person);
  if (!door.on) return null;
  const named = namedAreas(areas ?? []);
  const byCode = (areas ?? []).length > named.length;
  const code = to.postcode.trim();
  const line1Bad = touched.line1 === true && to.line1.trim() === "";
  const codeBad = byCode && named.length === 0 && touched.postcode === true && code === "";
  const known = saved.some((row) => sameAs(addressOf(row), to));
  const area = door.area;
  return (
    <div style={card}>
      <span className="jk-cardlabel" style={{ gap: 8 }}>
        <Icon name="map-pin" size={14} style={{ color: "var(--accent-ink)" }} />
        {t("door.title")}
      </span>
      {saved.length > 0 && (
        <div role="group" aria-label={t("door.saved")} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBlockStart: 14 }}>
          {saved.slice(0, 6).map((row) => {
            const on = sameAs(addressOf(row), to);
            return (
              <button key={row.id} type="button" className="jn-chip" aria-pressed={on} onClick={() => setTo(addressOf(row))} style={{ display: "inline-flex", alignItems: "center", gap: 7, minHeight: 38, maxWidth: "100%", paddingInline: 14, paddingBlock: 7, borderRadius: "calc(var(--radius-control) - 2px)", border: `1px solid ${on ? "var(--accent)" : "var(--border-strong)"}`, background: on ? "var(--accent-soft)" : "var(--surface)", color: on ? "var(--accent-ink)" : "var(--fg)", fontSize: "var(--text-sm)", fontWeight: "var(--weight-bold)", textAlign: "start", cursor: "pointer", fontFamily: "inherit" }}>
                <Icon name="home" size={13} />
                <bdi>{addressLine(row)}</bdi>
              </button>
            );
          })}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 16, marginBlockStart: 16 }}>
        <div style={{ gridColumn: "1/-1" }}>
          <Labelled id="jn-to-line1" label={t("door.line1")} error={line1Bad ? t("door.line1.error") : null}>
            <input id="jn-to-line1" className="jn-fld" autoComplete="address-line1" value={to.line1} maxLength={LINE_MAX} onChange={(e) => setTo({ line1: e.target.value })} onBlur={() => touchTo("line1")} aria-invalid={line1Bad} aria-describedby="jn-to-line1-msg" style={field(line1Bad)} />
          </Labelled>
        </div>
        <div style={{ gridColumn: "1/-1" }}>
          <Labelled id="jn-to-line2" label={t("door.line2")} optional error={null}>
            <input id="jn-to-line2" className="jn-fld" autoComplete="address-line2" value={to.line2} maxLength={LINE_MAX} onChange={(e) => setTo({ line2: e.target.value })} style={field(false)} />
          </Labelled>
        </div>
        <Labelled id="jn-to-postcode" label={t("door.postcode")} optional={!byCode || named.length > 0} error={codeBad ? t("door.postcode.error") : null} hint={byCode ? t("door.postcode.hint") : null}>
          <input id="jn-to-postcode" className="jn-fld jk-mono" autoComplete="postal-code" dir="ltr" value={to.postcode} maxLength={POSTCODE_MAX} onChange={(e) => setTo({ postcode: e.target.value })} onBlur={() => touchTo("postcode")} aria-invalid={codeBad} aria-describedby="jn-to-postcode-msg jn-to-area" style={field(codeBad)} />
        </Labelled>
        <Labelled id="jn-to-town" label={t("door.town")} optional error={null}>
          <input id="jn-to-town" className="jn-fld" autoComplete="address-level2" value={to.town} maxLength={TOWN_MAX} onChange={(e) => setTo({ town: e.target.value })} style={field(false)} />
        </Labelled>
        {named.length > 0 && (area === null || area.postcodes === "") && (
          <div style={{ gridColumn: "1/-1" }}>
            <Labelled id="jn-to-named" label={t("door.area.pick")} error={null}>
              <select id="jn-to-named" className="jn-fld" value={picked ?? ""} onChange={(e) => setToArea(e.target.value === "" ? null : Number(e.target.value))} style={field(false)}>
                <option value="">{t("door.block.area")}</option>
                {named.map((one) => (
                  <option key={one.id} value={one.id}>
                    {one.name}
                  </option>
                ))}
              </select>
            </Labelled>
          </div>
        )}
        <div style={{ gridColumn: "1/-1" }}>
          <Labelled id="jn-to-note" label={t("door.note")} optional error={plain ? t("door.note.plain") : null}>
            <input id="jn-to-note" className="jn-fld" value={to.note} maxLength={DOOR_NOTE_MAX} onChange={(e) => setTo({ note: e.target.value })} placeholder={t("door.note.placeholder")} aria-invalid={plain} aria-describedby="jn-to-note-msg" style={field(plain)} />
          </Labelled>
        </div>
      </div>
      {/* What the area says of the way: its fee, from when it is free, its least order; or that nobody drives there. */}
      <div id="jn-to-area" aria-live="polite">
        {area !== null ? (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBlockStart: 16, padding: "12px 14px", borderRadius: "var(--radius-block)", background: "var(--surface-2)", border: "1px solid var(--border)", fontSize: "calc(var(--text-sm) + 0.5px)", lineHeight: 1.5, color: "var(--fg-muted)" }}>
            <Icon name="truck" size={16} style={{ marginBlockStart: 2, color: "var(--accent-ink)" }} />
            <span>
              {t(area.fee > 0 ? "door.area" : "door.area.free", { area: area.name, fee: fmt.money(area.fee), minutes: fmt.number(area.minutes) })}
              {area.fee > 0 && area.freeFrom !== null && ` ${t("door.freeFrom", { amount: fmt.money(area.freeFrom) })}`}
              {area.least !== null && ` ${t("door.least", { area: area.name, least: fmt.money(area.least) })}`}
            </span>
          </div>
        ) : (
          code.length > 2 &&
          named.length === 0 && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBlockStart: 16, padding: "12px 14px", borderRadius: "var(--radius-block)", background: "var(--warn-soft)", color: "var(--warn)", fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-bold)", lineHeight: 1.5 }}>
              <Icon name="alert-circle" size={15} style={{ marginBlockStart: 2 }} />
              <span>{t("door.notThere", { postcode: `\u2068${code}\u2069` })}</span>
            </div>
          )
        )}
      </div>
      {person !== null && !known && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBlockStart: 16 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-semibold)", cursor: "pointer" }}>
            <input id="jn-to-keep" type="checkbox" checked={keep} onChange={(e) => setKeepAddress(e.target.checked)} aria-describedby="jn-to-keep-msg" style={{ inlineSize: 18, blockSize: 18, margin: 0, flexShrink: 0, accentColor: "var(--accent)", cursor: "pointer" }} />
            <span>{t("door.keep")}</span>
          </label>
          <span id="jn-to-keep-msg" style={{ paddingInlineStart: 28, fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-subtle)" }}>
            {t("door.keep.note")}
          </span>
        </div>
      )}
    </div>
  );
}
