/**
 * Checkout: who is picking up, the pickup time, how they pay (at the
 * counter — or, once the kitchen takes payments online, now on the pay page,
 * chosen beside it), the order's summary with Adminium's totals, and "Place
 * order" — then the refusals a place can meet: a changed price, a dish just
 * sold out, a time just taken, online orders switched off, the item limit.
 *
 * Paying now hands the diner to Adminium's pay page ("Taking you to the
 * secure payment page…"): the page never asks for a card, and the amount is
 * the order's own. With payments off the screen reads exactly as it always has.
 */
import { useEffect, useId, useRef } from "react";

import { Icon } from "../components/Icon.tsx";
import { Modal, useNarrow } from "../components/Modal.tsx";
import { useI18n } from "../i18n/index.tsx";
import { Rich } from "../i18n/rich.tsx";
import { EMAIL } from "../lib/format.ts";
import { optionsText } from "../lib/menu.ts";
import { asciiDigits, telHref } from "../lib/format.ts";
import {
  acceptNewPrice,
  cartCount,
  closeSoldOut,
  delivering,
  dismissPriceChanged,
  freshQuote,
  paysNow,
  placeOrder,
  readPayments,
  rulesOf,
  setField,
  setOptIn,
  setNoReview,
  reviewsAsked,
  setPay,
  takeOff,
  textBoxShown,
  textsOffered,
  touch,
  useDiner,
  validPick,
  type Placed,
} from "../state/diner.ts";
import type { DoorWay } from "../lib/delivery.ts";
import { sources } from "../data/sources.ts";
import { goPay, openTrack, showWithoutLink, useTrack } from "../state/track.ts";
import { goDiner, toast } from "../state/ui.ts";
import { useFmt, useVenue } from "../app/venue.ts";
import { Bdi } from "../components/Bdi.tsx";
import { PickupCard } from "./Cart.tsx";
import { Totals, useLineAmount, useLineStates } from "./cartParts.tsx";
import { OfferFields, PriceMoved } from "./offerParts.tsx";
import { BringsLine, CheckoutPoints } from "./Points.tsx";
import { Tile } from "./dish.tsx";
import { AddressCard, DOOR_PAY, useDoor, useDoorBlock, useShownTime, WayChoice } from "./Delivery.tsx";
import { useDay } from "./useDay.ts";
import { TextBox } from "./TextBox.tsx";
import { textReadable } from "../lib/textPhone.ts";
import { BeforeOrder, ContractButton, EuLines } from "./law.tsx";
import { ReadFirst, StepsFold, TermsMoved } from "./Legal.tsx";

export const NAME_MAX = 80;
export const EMAIL_MAX = 254;
export const PHONE_MAX = 32;
export const ORDER_NOTE_MAX = 140;

export function phoneBad(phone: string): boolean {
  const s = phone.trim();
  if (s === "") return false;
  return !/^[0-9+()\-.\s]+$/.test(s) || s.replace(/[^0-9]/g, "").length < 6;
}

/**
 * After a place: the order's own page, by its link, or its facts when the
 * answer was a replay. Placed to pay now with the pay page ready: to it
 * first. With none (the kitchen could not take the payment just then), the
 * order's page offers to pay again, or at pickup.
 */
export async function followPlaced(placed: Placed): Promise<void> {
  if (placed.payUrl !== undefined && placed.payUrl !== null) {
    useDiner.setState({ taking: true });
    try {
      await goPay(placed.payUrl, { id: placed.id, token: placed.token });
    } finally {
      useDiner.setState({ taking: false });
    }
    if (sources().diner.demoPay !== undefined) {
      window.location.hash = placed.token ?? "";
      goDiner("track");
    }
    return;
  }
  // Placed to pay now, and the kitchen could not take the payment just then: its page offers to try again, or to pay at pickup.
  if (placed.payUrl === null && placed.token !== null) {
    window.location.hash = placed.token;
    goDiner("track");
    await openTrack(placed.token);
    useTrack.setState({ pay: "refused" });
    return;
  }
  if (placed.token !== null) {
    window.location.hash = placed.token;
    goDiner("track");
    await openTrack(placed.token, true);
  } else {
    showWithoutLink();
    goDiner("track");
  }
}

function useBlock(): string | null {
  const { t } = useI18n();
  const fmt = useFmt();
  const day = useDay();
  const s = useDiner();
  const { states } = useLineStates();
  const door = useDoor();
  const doorBlock = useDoorBlock();
  const f = s.form;
  const rules = rulesOf();
  const lines = [...states.values()];
  if (s.cart.length === 0) return t("co.block.empty");
  if (!day.online) return t("sheet.offline");
  if (f.name.trim().length < 2) return t(door.on ? "door.block.name" : "co.block.name");
  if (!EMAIL.test(f.email.trim())) return t("co.block.email");
  if (phoneBad(f.phone)) return t("co.block.phone");
  if (lines.some((l) => l.sold)) return t("co.block.sold");
  if (lines.some((l) => l.gone !== null || l.options || l.note)) return t("co.block.gone");
  if (s.fieldErrors.note !== undefined) return t("co.name.plain");
  if (s.fieldErrors.name !== undefined) return t("co.block.name");
  if (s.fieldErrors.email !== undefined) return t("co.block.email");
  if (s.fieldErrors.phone !== undefined) return t("co.block.phone");
  const over = lines.find((l) => l.over !== null || l.fewer);
  if (over !== undefined) return t("co.block.over", { name: over.dish?.name ?? "" });
  if (cartCount(s.cart) > rules.maxItems) return t("sheet.full", { max: fmt.number(rules.maxItems) });
  if (doorBlock !== null) return doorBlock;
  if (validPick(day.now) === null) return t("co.block.time");
  if (s.quote?.state === "err") return t("co.block.prices");
  // Its price is on its way, or a code, a card or a reward is being put on it.
  if (freshQuote() === null || s.checking !== null) return t("totals.checking");
  return null;
}

function Field({ id, label, optional, hint, error, warn = null, children, after }: { id: string; label: string; optional?: boolean; hint: string; error: string | null; warn?: string | null; children: React.ReactNode; after?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div>
      <label htmlFor={id} style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-bold)", marginBlockEnd: 7 }}>
        {label}
        {optional === true && <span style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg-subtle)" }}> {t("co.optional")}</span>}
      </label>
      {children}
      {error !== null ? (
        <span id={`${id}-msg`} role="alert" style={{ display: "flex", alignItems: "center", gap: 6, marginBlockStart: 7, fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)", color: "var(--danger)" }}>
          <Icon name="alert-circle" size={13} />
          {error}
        </span>
      ) : warn !== null ? (
        // Asked, never refused: the order goes as it is.
        <span id={`${id}-msg`} aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 6, marginBlockStart: 7, fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)", color: "var(--warn)" }}>
          <Icon name="triangle-alert" size={13} />
          {warn}
        </span>
      ) : (
        <span id={`${id}-msg`} aria-live="polite" style={{ display: "block", marginBlockStart: 7, fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-subtle)" }}>
          {hint}
        </span>
      )}
      {after}
    </div>
  );
}

const fieldStyle = (bad: boolean): React.CSSProperties => ({ width: "100%", padding: "13px 15px", borderRadius: "var(--radius-control)", border: `1px solid ${bad ? "var(--danger)" : "var(--border-control)"}`, background: "var(--surface-2)", color: "var(--fg)", fontSize: "calc(var(--text-md) + 0.5px)", fontWeight: "var(--weight-semibold)" });

export function Checkout() {
  const { t, locale } = useI18n();
  const fmt = useFmt();
  const venue = useVenue();
  const narrow = useNarrow(860);
  const day = useDay();
  const s = useDiner();
  const fresh = useDiner(() => freshQuote());
  const { states } = useLineStates();
  const amount = useLineAmount();
  const block = useBlock();
  const reasonId = useId();
  const door = useDoor();
  const shown = useShownTime();
  const f = s.form;
  const nameErr = (s.touched.name === true && f.name.trim().length < 2) || s.fieldErrors.name !== undefined;
  const emailErr = (s.touched.email === true && !EMAIL.test(f.email.trim())) || s.fieldErrors.email !== undefined;
  const phoneMissing = door.on && s.touched.phone === true && f.phone.trim() === "";
  const phoneErr = phoneMissing || (f.phone.trim().length > 3 && phoneBad(f.phone)) || s.fieldErrors.phone !== undefined;
  // The box for texts ticked, for a number it can be for: the hint says the kitchen will text too.
  const texting = !door.on && f.textsOk && textsOffered(s.data) && textBoxShown(f.phone);
  const pick = validPick(day.now);
  const pickWord = pick === null ? t("co.pickATime") : t("co.pickup", { day: pick.day === day.today ? t("pick.today") : pick.day === day.tomorrow ? t("pick.tomorrow") : fmt.weekday(pick.day), time: shown(pick.day, pick.time) });
  const total = fresh === null ? null : fmt.money(fresh.data["total"]);
  // With a gift card on the order: what it leaves for the counter, as Adminium answered it. The total otherwise.
  const payment = fresh?.payment ?? null;
  const due = fresh === null ? null : payment === null ? total : fmt.money(payment.due);
  const cardPaysAll = payment !== null && Number(payment.due) <= 0;
  // Whether the kitchen takes payments online right now: asked again at checkout. Nothing changes while it says no.
  const payments = useDiner((x) => x.payments);
  const offerPay = payments?.online === true && fresh !== null && !cardPaysAll;
  const payNow = useDiner(() => paysNow());
  const taking = useDiner((x) => x.taking);
  useEffect(() => {
    void readPayments();
  }, []);
  const place = async () => {
    if (block !== null) return;
    const placed = await placeOrder(locale);
    if (placed !== null) await followPlaced(placed);
  };
  // While it hands the diner to the pay page the cart is already empty: the hand-off still shows.
  if (s.cart.length === 0 && !s.placing && !taking) {
    return (
      <div className="jn-view jk-shell">
        <div style={{ paddingBlock: "clamp(24px,4vw,42px) clamp(34px,5vw,62px)" }}>
          <h1 style={{ margin: "0 0 22px", fontSize: "clamp(calc(var(--text-2xl) + 4px), 4vw, calc(var(--text-3xl) + 6px))", fontWeight: "var(--weight-heavy)", letterSpacing: "-.038em" }}>{t("co.title")}</h1>
          <p style={{ margin: 0, fontSize: "var(--text-base)", color: "var(--fg-muted)" }}>{t("co.block.empty")}</p>
          <button className="jn-btn jk-btn-primary" onClick={() => goDiner("menu")} style={{ marginBlockStart: 18 }}>
            <Icon name="utensils" size={17} />
            {t("cart.browse")}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="jn-view jk-shell">
      <div style={{ paddingBlock: "clamp(24px,4vw,42px) clamp(34px,5vw,62px)" }}>
        <button className="jn-nav" onClick={() => goDiner("cart")} disabled={s.placing} style={{ display: "inline-flex", alignItems: "center", gap: 7, border: "none", background: "transparent", padding: 0, marginBlockEnd: 16, color: "var(--fg-muted)", fontSize: "var(--text-sm)", fontWeight: "var(--weight-bold)", cursor: "pointer" }}>
          <Icon name="arrow-left" size={15} className="jk-flip" />
          {t("co.back")}
        </button>
        <h1 style={{ margin: "0 0 22px", fontSize: "clamp(calc(var(--text-2xl) + 4px), 4vw, calc(var(--text-3xl) + 6px))", fontWeight: "var(--weight-heavy)", letterSpacing: "-.038em" }}>{t("co.title")}</h1>
        <div style={{ display: "grid", gridTemplateColumns: narrow ? "1fr" : "minmax(0,1fr) 340px", gap: "clamp(16px,2.5vw,28px)", alignItems: "start" }}>
          <fieldset disabled={s.placing} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
            <legend className="jn-sr">{t(door.on ? "door.legend" : "co.legend")}</legend>
            <WayChoice locked={s.clientKey !== null || s.placing || taking} />
            <div style={{ padding: 22, borderRadius: "calc(var(--radius-card) - 2px)", background: "var(--surface)", border: "1px solid var(--border)" }}>
              <span className="jk-cardlabel" style={{ gap: 8 }}>
                <Icon name="user-round" size={14} style={{ color: "var(--accent-ink)" }} />
                {t("co.details")}
              </span>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16, marginBlockStart: 16 }}>
                <Field id="jn-co-name" label={t("co.name")} hint={t("co.name.hint")} error={nameErr ? t(s.fieldErrors.name === "plain" ? "co.name.plain" : door.on ? "door.name.error" : "co.name.error") : null}>
                  <input id="jn-co-name" className="jn-fld" autoComplete="given-name" value={f.name} maxLength={NAME_MAX} onChange={(e) => setField("name", e.target.value)} onBlur={() => touch("name")} placeholder={t("co.name.placeholder")} aria-invalid={nameErr} aria-describedby="jn-co-name-msg" style={fieldStyle(nameErr)} />
                </Field>
                <Field id="jn-co-email" label={t("co.email")} hint={t("co.email.hint")} error={emailErr ? t("co.email.error") : null}>
                  <input id="jn-co-email" className="jn-fld" type="email" autoComplete="email" dir="ltr" value={f.email} maxLength={EMAIL_MAX} onChange={(e) => setField("email", e.target.value)} onBlur={() => touch("email")} placeholder={t("co.email.placeholder")} aria-invalid={emailErr} aria-describedby="jn-co-email-msg" style={fieldStyle(emailErr)} />
                </Field>
                <Field
                  id="jn-co-phone"
                  label={t("co.phone")}
                  optional={!door.on}
                  hint={door.on ? t("door.phone.hint") : texting ? t("co.phone.hint.texts") : t("co.phone.hint")}
                  error={phoneMissing ? t("door.phone.error") : phoneErr ? t("co.phone.error") : null}
                  warn={texting && !textReadable(f.phone) ? t("co.texts.check") : null}
                  after={door.on ? null : <TextBox />}
                >
                  <input id="jn-co-phone" className="jn-fld" type="tel" autoComplete="tel" dir="ltr" value={f.phone} maxLength={PHONE_MAX} onChange={(e) => setField("phone", asciiDigits(e.target.value))} onBlur={() => touch("phone")} placeholder={t("co.phone.placeholder")} aria-invalid={phoneErr} aria-describedby="jn-co-phone-msg" style={fieldStyle(phoneErr)} />
                </Field>
                <div style={{ gridColumn: "1/-1" }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 9, marginBlockEnd: 7 }}>
                    <label htmlFor="jn-co-note" style={{ fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-bold)" }}>
                      {t("co.note")}
                      <span style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg-subtle)" }}> {t("co.optional")}</span>
                    </label>
                    <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: "calc(var(--text-2xs) + 0.5px)", color: "var(--fg-subtle)" }}>
                      {t("sheet.count", { n: fmt.number(f.note.length), max: fmt.number(ORDER_NOTE_MAX) })}
                    </span>
                  </div>
                  <textarea id="jn-co-note" className="jn-fld" value={f.note} onChange={(e) => setField("note", e.target.value.slice(0, ORDER_NOTE_MAX))} maxLength={ORDER_NOTE_MAX} rows={2} placeholder={t("co.note.placeholder")} style={{ width: "100%", padding: "12px 14px", borderRadius: "var(--radius-block)", border: "1px solid var(--border-control)", background: "var(--surface-2)", color: "var(--fg)", fontSize: "calc(var(--text-md) + 0.5px)", lineHeight: 1.5, resize: "none" }} />
                </div>
                {/* The newsletter's yes: the diner's own, off until they tick it. These two sentences are the wording the consent log keeps. */}
                <div style={{ gridColumn: "1/-1", display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-semibold)", cursor: "pointer" }}>
                    <input id="jn-co-opt-in" type="checkbox" checked={f.optIn} onChange={(e) => setOptIn(e.target.checked)} aria-describedby="jn-co-opt-in-msg" style={{ inlineSize: 18, blockSize: 18, margin: 0, flexShrink: 0, accentColor: "var(--accent)", cursor: "pointer" }} />
                    <span>{t("co.optIn", { venue: venue.name })}</span>
                  </label>
                  <span id="jn-co-opt-in-msg" style={{ paddingInlineStart: 28, fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-subtle)" }}>
                    {t("co.optIn.note")}
                  </span>
                </div>
                {/* While the kitchen asks for reviews: the line that it will, and the diner's no for this order beside it. */}
                {reviewsAsked() && (
                  <div style={{ gridColumn: "1/-1", display: "flex", flexDirection: "column", gap: 4 }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-semibold)", cursor: "pointer" }}>
                      <input id="jn-co-no-review" type="checkbox" checked={f.noReview} onChange={(e) => setNoReview(e.target.checked)} aria-describedby="jn-co-no-review-msg" style={{ inlineSize: 18, blockSize: 18, margin: 0, flexShrink: 0, accentColor: "var(--accent)", cursor: "pointer" }} />
                      <span>{t("co.reviews.no")}</span>
                    </label>
                    <span id="jn-co-no-review-msg" style={{ paddingInlineStart: 28, fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-subtle)" }}>
                      {venue.email === null ? t("co.reviews.lineNoEmail") : t("co.reviews.line", { email: venue.email })}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <AddressCard />
            <PickupCard compact={false} />
            {offerPay ? (
              <PayChoice due={due ?? ""} takes={door.on ? door.takes : null} locked={s.clientKey !== null || s.placing || taking} />
            ) : (
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14, padding: "20px 22px", borderRadius: "calc(var(--radius-card) - 2px)", background: "var(--surface-2)", border: "1px solid var(--border)" }}>
              <span style={{ flex: "none", width: 38, height: 38, borderRadius: "calc(var(--radius-block) - 1px)", background: "var(--surface)", border: "1px solid var(--border)", color: "var(--fg-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="wallet" size={17} />
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.02em" }}>{t(door.on ? "door.pay" : "co.pay")}</span>
                <span style={{ fontSize: "calc(var(--text-sm) + 0.5px)", lineHeight: 1.55, color: "var(--fg-muted)" }}>
                  {due === null ? (
                    t(door.on ? "door.pay.checking" : "co.pay.checking")
                  ) : cardPaysAll ? (
                    t(door.on ? "door.pay.gift" : "co.pay.card")
                  ) : (
                    <Rich text={t(door.on ? DOOR_PAY[door.takes] : "co.pay.body")} parts={{ total: <span className="jk-mono" style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg)" }}>{due}</span> }} />
                  )}
                </span>
              </span>
            </div>
            )}
          </fieldset>

          <aside style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
            <div style={{ padding: 20, borderRadius: "calc(var(--radius-card) - 2px)", background: "var(--surface)", border: "1px solid var(--border)" }}>
              <span className="jk-kicker" style={{ display: "block", fontSize: "var(--text-2xs)" }}>{t("co.summary")}</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBlock: 14 }}>
                {s.cart.map((line, i) => {
                  const st = states.get(line.key)!;
                  const mods = st.dish === undefined ? "" : optionsText(st.dish, line.options);
                  return (
                    <div key={line.key} style={{ display: "flex", gap: 10, paddingInlineStart: 34, position: "relative" }}>
                      <span className="jk-mono" style={{ position: "absolute", insetInlineStart: 0, insetBlockStart: 1, minWidth: 26, height: 22, paddingInline: 6, borderRadius: "calc(var(--radius-block) - 5px)", background: "var(--surface-3)", color: "var(--fg-muted)", fontSize: "calc(var(--text-2xs) + 0.5px)", fontWeight: "var(--weight-semibold)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {t("co.qty", { qty: fmt.number(line.qty) })}
                      </span>
                      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                        <span style={{ fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-bold)", letterSpacing: "-.015em" }}>{st.dish?.name ?? st.gone?.name ?? ""}</span>
                        {mods !== "" && <span style={{ fontSize: "var(--text-xs)", lineHeight: 1.45, color: "var(--fg-subtle)", textWrap: "pretty" }}>{mods}</span>}
                        {line.note !== "" && (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: "var(--text-xs)", color: "var(--warn)", fontWeight: "var(--weight-semibold)" }}>
                            <Icon name="message-square" size={11} />
                            {line.note}
                          </span>
                        )}
                        {st.sold && <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-bold)", color: "var(--danger)" }}>{st.day === day.today ? t("cart.soldToday") : t("cart.soldFor", { day: fmt.weekday(st.day) })}</span>}
                        {st.over !== null && <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-bold)", color: "var(--warn)" }}>{t("cart.onlyLeftToday", { count: fmt.number(st.over) }, st.over)}</span>}
                        {st.gone !== null && <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-bold)", color: "var(--danger)" }}>{st.gone.name === "" ? t("cart.goneAny") : t("cart.gone", { name: st.gone.name })}</span>}
                      </span>
                      <span className="jk-mono" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)", whiteSpace: "nowrap" }}>{fmt.money(amount(line, i, st.dish))}</span>
                    </div>
                  );
                })}
              </div>
              <div style={{ paddingBlockStart: 14, borderBlockStart: "1px solid var(--border)" }}>
                <CheckoutPoints />
                <Totals gap={10} removable />
                <OfferFields />
                <BringsLine />
              </div>
              {/* No area yet: neither the place nor the time holds, so nothing is said of them. */}
              <div style={{ display: door.on && door.area === null ? "none" : "flex", alignItems: "center", gap: 9, marginBlockStart: 16, padding: "12px 14px", borderRadius: "var(--radius-block)", background: "var(--surface-2)", border: "1px solid var(--border)" }}>
                <Icon name={door.on ? "truck" : "map-pin"} size={15} style={{ color: "var(--accent-ink)" }} />
                <span style={{ fontSize: "calc(var(--text-xs) + 0.5px)", lineHeight: 1.45, color: "var(--fg-muted)" }}>
                  <Rich
                    text={t(door.on ? "door.strip" : "co.strip")}
                    parts={{
                      place: (
                        <strong style={{ color: "var(--fg)" }}>
                          <bdi>{door.on ? (s.to.line1.trim() === "" ? t("door.strip.somewhere") : s.to.line1.trim()) : venue.street !== "" ? venue.street : venue.name}</bdi>
                        </strong>
                      ),
                      time: <span className="jk-mono" style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg)" }}>{pickWord}</span>,
                    }}
                  />
                </span>
              </div>
              <PriceMoved />
              <PlaceError />
              <TermsMoved />
              {/* Directly above the order button: what is paid and how, in mono, and the EU's lines; above the total, how the
                  contract is made (folded to its title) and the pages to read first. */}
              <BeforeOrder
                label={payment === null || cardPaysAll ? t("totals.total") : payNow ? t("pay.leftToPay") : t(door.on ? "door.toPay" : "offers.toPay")}
                amount={payment === null || cardPaysAll ? total : due}
                how={fresh === null ? t("totals.checking") : cardPaysAll ? t("law.pay.card") : payNow ? t("law.pay.now") : t(door.on ? "door.law.pay" : "law.pay.pickup")}
              >
                <StepsFold />
                <ReadFirst />
              </BeforeOrder>
              {taking ? (
                <div role="status" style={{ width: "100%", marginBlockStart: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 52, padding: "8px 14px", borderRadius: "calc(var(--radius-block) + 1px)", background: "var(--surface-3)", color: "var(--fg)", fontSize: "var(--text-md)", fontWeight: "var(--weight-bold)", textAlign: "center" }}>
                  <span aria-hidden="true" style={{ flex: "none", width: 14, height: 14, borderRadius: "var(--radius-pill)", border: "2px solid currentColor", borderInlineEndColor: "transparent", animation: "jn-spin .75s linear infinite" }} />
                  {t("pay.taking")}
                </div>
              ) : (
              // "Order and pay", in every way an order is placed: never the amount (that stands just above).
              <ContractButton onClick={() => void place()} disabled={block !== null} busy={s.placing} payNow={payNow} describedBy={block !== null && !s.placing ? reasonId : undefined} size="full" />
              )}
              {block !== null && !s.placing && (
                <span id={reasonId} style={{ display: "flex", alignItems: "center", gap: 7, marginBlockStart: 11, fontSize: "calc(var(--text-xs) + 0.5px)", fontWeight: "var(--weight-semibold)", color: "var(--fg-subtle)" }}>
                  <Icon name="info" size={13} />
                  {block}
                </span>
              )}
            </div>
          </aside>
        </div>
      </div>
      <PriceChanged />
      <SoldOut />
    </div>
  );
}

/**
 * How the diner pays, once the kitchen takes payments online: now, on the
 * pay page (the default), or when they pick up, as today. One tab stop,
 * arrows move the choice. Locked while a press is unanswered, so a retry
 * lands on the same order.
 */
function PayChoice({ due, takes, locked }: { due: string; takes: DoorWay | null; locked: boolean }) {
  const { t } = useI18n();
  const wish = useDiner((s) => s.form.pay);
  // Brought, and the driver takes nothing: online is the one way.
  const pay = takes === "none" ? "now" : wish;
  const headId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const options = [
    { id: "now" as const, title: t("pay.now"), sub: t("pay.now.sub") },
    ...(takes === "none" ? [] : [{ id: "pickup" as const, title: t(takes === null ? "co.pay" : "door.pay"), sub: <Rich text={t(takes === null ? "co.pay.body" : DOOR_PAY[takes])} parts={{ total: <span className="jk-mono" style={{ fontWeight: "var(--weight-semibold)", color: "var(--fg)" }}>{due}</span> }} /> }]),
  ];
  const move = (from: number, by: number) => {
    const next = (from + by + options.length) % options.length;
    setPay(options[next]!.id);
    refs.current[next]?.focus();
  };
  return (
    <div style={{ padding: 22, borderRadius: "calc(var(--radius-card) - 2px)", background: "var(--surface)", border: "1px solid var(--border)" }}>
      <span id={headId} className="jk-cardlabel" style={{ gap: 8 }}>
        <Icon name="wallet" size={14} style={{ color: "var(--accent-ink)" }} />
        {t("pay.head")}
      </span>
      <div role="radiogroup" aria-labelledby={headId} style={{ display: "flex", flexDirection: "column", gap: 10, marginBlockStart: 14 }}>
        {options.map((o, i) => {
          const on = pay === o.id;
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
              onClick={() => setPay(o.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                  e.preventDefault();
                  move(i, 1);
                } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                  e.preventDefault();
                  move(i, -1);
                }
              }}
              style={{ display: "flex", alignItems: "flex-start", gap: 14, width: "100%", padding: 16, borderRadius: "calc(var(--radius-control) + 2px)", border: `1px solid ${on ? "var(--accent)" : "var(--border)"}`, background: on ? "var(--accent-soft)" : "var(--surface-2)", color: "var(--fg)", cursor: locked ? "not-allowed" : "pointer", textAlign: "start", fontFamily: "inherit" }}
            >
              <span aria-hidden="true" style={{ flex: "none", width: 20, height: 20, marginBlockStart: 1, borderRadius: "50%", border: on ? "6px solid var(--accent)" : "2px solid var(--border-control)", background: "var(--surface)" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                <span style={{ fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.02em" }}>{o.title}</span>
                <span style={{ fontSize: "calc(var(--text-sm) + 0.5px)", lineHeight: 1.55, color: "var(--fg-muted)", textWrap: "pretty" }}>{o.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Someone who manages payments, rehearsing the checkout here: only they see it, and the order is sample data. */
export function TestBand() {
  const { t } = useI18n();
  const test = useDiner((s) => s.payments?.test === true);
  if (!test) return null;
  return (
    <div role="note" style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "11px 16px", background: "var(--warn-soft)", color: "var(--warn)", fontSize: "var(--text-sm)", fontWeight: "var(--weight-bold)", lineHeight: 1.5 }}>
      <Icon name="flask-conical" size={15} style={{ flex: "none", marginBlockStart: 2 }} />
      <span>{t("pay.testBand")}</span>
    </div>
  );
}

function PlaceError() {
  const { t } = useI18n();
  const fmt = useFmt();
  const venue = useVenue();
  const error = useDiner((s) => s.placeError);
  if (error === null) return null;
  const warn = error === "toomany" || error === "busy" || error === "limit" || error === "pending" || error === "payOff" || error === "area";
  const phone = venue.phone;
  const call =
    phone === null ? (
      t("co.err.counter")
    ) : (
      <Rich
        text={t("co.err.call")}
        parts={{
          phone: (
            <a href={telHref(phone)} className="jk-mono" style={{ fontWeight: "var(--weight-bold)", color: "inherit", textDecoration: "underline", textUnderlineOffset: 2 }}>
              <Bdi>{phone}</Bdi>
            </a>
          ),
        }}
      />
    );
  const text =
    error === "stopped"
      ? t("co.err.stopped")
      : error === "toomany"
        ? t("sheet.full", { max: fmt.number(rulesOf().maxItems) })
        : error === "offline"
          ? t("co.err.offline")
          : error === "pending"
            ? t("co.err.pending")
          : error === "payOff"
            ? t(delivering() ? "door.payOff" : "pay.off")
          : error === "area"
            ? t("door.err.area")
          : error === "busy"
            ? t("co.err.busy")
            : error === "limit"
              ? t("co.err.limit")
              : t("co.err.failed");
  return (
    <div role="alert" style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBlockStart: 14, padding: "13px 15px", borderRadius: "var(--radius-block)", background: warn ? "var(--warn-soft)" : "var(--danger-soft)", color: warn ? "var(--warn)" : "var(--danger)", fontSize: "var(--text-sm)", fontWeight: "var(--weight-bold)", lineHeight: 1.5 }}>
      <Icon name="alert-circle" size={15} style={{ marginBlockStart: 2 }} />
      <span style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span>{text}</span>
        {(error === "stopped" || error === "limit") && <span>{call}</span>}
        {error === "toomany" && (
          <button className="jn-nav" onClick={() => goDiner("large")} style={{ alignSelf: "flex-start", border: "none", background: "transparent", padding: 0, color: "inherit", fontSize: "var(--text-sm)", fontWeight: "var(--weight-heavy)", cursor: "pointer", textDecoration: "underline" }}>
            {t("cart.large")}
          </button>
        )}
      </span>
    </div>
  );
}

function PriceChanged() {
  const { t, locale } = useI18n();
  const fmt = useFmt();
  const changed = useDiner((s) => s.priceChanged);
  const placing = useDiner((s) => s.placing);
  const payNow = useDiner(() => paysNow());
  const titleId = useId();
  if (changed === null) return null;
  const back = () => {
    dismissPriceChanged();
    goDiner("cart");
  };
  return (
    <Modal labelledBy={titleId} width={440} z={600} onClose={back}>
      <div className="jn-scroll" role="region" aria-labelledby={titleId} tabIndex={0} style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 24 }}>
        <span className="jk-kicker" style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <Icon name="tag" size={14} style={{ color: "var(--warn)" }} />
          {t("price.eyebrow")}
        </span>
        <h2 id={titleId} style={{ margin: "12px 0 0", fontSize: "calc(var(--text-xl) + 1px)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.03em", textWrap: "pretty" }}>
          {t("price.title")}
        </h2>
        {changed.lines.map((l, i) => (
          <div key={`${String(i)}-${l.name}`} style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBlockStart: 16, padding: "13px 15px", borderRadius: "calc(var(--radius-block) + 1px)", background: "var(--surface-2)", border: "1px solid var(--border)" }}>
            <span style={{ fontSize: "var(--text-md)", fontWeight: "var(--weight-bold)" }}>{l.name}</span>
            <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-semibold)" }}>
              <span style={{ color: "var(--fg-subtle)", textDecoration: "line-through" }}>{fmt.money(l.from)}</span> → {fmt.money(l.to)}
            </span>
          </div>
        ))}
        {/* The press below makes the contract: the EU's lines stand before it here too, the new total last. */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBlockStart: 16 }}>
          <EuLines />
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBlockStart: 14 }}>
          <span style={{ fontSize: "var(--text-md)", fontWeight: "var(--weight-heavy)" }}>{t("price.newTotal")}</span>
          <span className="jk-mono" style={{ marginInlineStart: "auto", fontSize: "calc(var(--text-xl) + 2px)", fontWeight: "var(--weight-semibold)" }}>{fmt.money(changed.total)}</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "16px 24px 22px", borderBlockStart: "1px solid var(--border)", background: "var(--surface-2)" }}>
        {/* The press at the new price makes the contract too: the same locked words, the new total in mono just above. */}
        <ContractButton
          onClick={() =>
            void acceptNewPrice(locale).then((placed) => {
              if (placed !== null) void followPlaced(placed);
            })
          }
          disabled={false}
          busy={placing}
          payNow={payNow}
          size="again"
        />
        <button className="jn-gi" onClick={back} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, height: 46, borderRadius: "var(--radius-control)", border: "1px solid var(--border-strong)", background: "var(--surface)", color: "var(--fg)", fontSize: "var(--text-md)", fontWeight: "var(--weight-bold)", cursor: "pointer" }}>
          {t("co.back")}
        </button>
      </div>
    </Modal>
  );
}

function SoldOut() {
  const { t } = useI18n();
  const fmt = useFmt();
  const day = useDay();
  const sold = useDiner((s) => s.soldOut);
  const dish = useDiner((s) => (s.soldOut === null ? undefined : s.data?.menu.dish(s.soldOut.dishId)));
  const titleId = useId();
  if (sold === null) return null;
  const name = dish?.name ?? "";
  const today = sold.day === day.today;
  const title = sold.short
    ? sold.left === null
      ? today
        ? t("soldout.fewerToday", { name })
        : t("soldout.fewerFor", { name, day: fmt.weekday(sold.day) })
      : today
        ? t("soldout.shortToday", { name, count: fmt.number(sold.left) }, sold.left)
        : t("soldout.shortFor", { name, count: fmt.number(sold.left), day: fmt.weekday(sold.day) }, sold.left)
    : today
      ? t("soldout.titleToday", { name })
      : t("soldout.titleFor", { name, day: fmt.weekday(sold.day) });
  const drop = () => {
    takeOff(sold.dishId);
    toast(t("soldout.dropped", { name }), "warn");
  };
  return (
    <Modal labelledBy={titleId} width={460} z={600} onClose={closeSoldOut}>
      <div style={{ padding: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
          <Tile hue={dish?.hue ?? 20} icon={dish?.icon ?? "utensils"} photo={null} radius="calc(var(--radius-control) + 3px)" iconSize={26} style={{ width: 56, height: 56 }} />
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "6px 12px", borderRadius: "var(--radius-pill)", background: "var(--warn-soft)", color: "var(--warn)", fontSize: "calc(var(--text-2xs) - 0.5px)", fontWeight: "var(--weight-heavy)", letterSpacing: ".05em", textTransform: "uppercase" }}>
            <Icon name="alert-circle" size={12} />
            {sold.short ? t("soldout.badgeShort") : t("soldout.badge")}
          </span>
        </div>
        <h2 id={titleId} style={{ margin: "16px 0 0", fontSize: "calc(var(--text-xl) + 2px)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.032em", textWrap: "pretty" }}>
          {title}
        </h2>
        <p style={{ margin: "10px 0 0", fontSize: "var(--text-md)", lineHeight: 1.6, color: "var(--fg-muted)", textWrap: "pretty" }}>{sold.short ? t("soldout.shortBody") : today ? t("soldout.bodyToday") : t("soldout.bodyFor", { day: fmt.weekday(sold.day) })}</p>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "16px 24px 22px", borderBlockStart: "1px solid var(--border)", background: "var(--surface-2)" }}>
        <button
          className="jn-btn"
          onClick={() => {
            closeSoldOut();
            goDiner(sold.short ? "cart" : "menu", sold.short || dish?.categoryId == null ? {} : { category: dish.categoryId });
          }}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, height: 48, borderRadius: "var(--radius-control)", border: "none", background: "var(--accent)", color: "var(--accent-fg)", fontSize: "calc(var(--text-md) + 0.5px)", fontWeight: "var(--weight-heavy)", cursor: "pointer" }}
        >
          <Icon name={sold.short ? "pencil" : "utensils"} size={16} />
          {sold.short ? t("soldout.change") : t("cart.pickElse")}
        </button>
        <button className="jn-gi" onClick={drop} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, height: 46, borderRadius: "var(--radius-control)", border: "1px solid var(--border-strong)", background: "var(--surface)", color: "var(--fg)", fontSize: "var(--text-md)", fontWeight: "var(--weight-bold)", cursor: "pointer" }}>
          <Icon name="trash-2" size={15} />
          {t("cart.takeOff")}
        </button>
      </div>
    </Modal>
  );
}
