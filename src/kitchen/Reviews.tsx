/**
 * Reviews: what diners said after a pickup, as Forms & surveys keeps it, a manager's to read and move: waiting,
 * published, hidden. Publish; hide with one of Forms' fixed reasons (never for its stars); answer with a reply shown
 * under it as the kitchen's; and, for the Super Admin and the Admin alone, delete one for good with a reason from the
 * same list. Under each waiting review, what Adminium's filter found: the hold itself in "publish at once, hold
 * flagged ones", advice in "check each first". Below them, the kitchen's settings: asking diners for a review, showing
 * reviews on the order page, and how new reviews go out (the reviews module's staff parts draw the mode, the note,
 * the filter's words and Delete).
 *
 * While the order page shows no reviews (`reviews_public` off) nothing is published, and a review taken then is
 * marked by Adminium and never published; one sent before the update, before the switch last went on
 * (`reviews_public_since`), was promised to stay with the kitchen too. While the kitchen asks nobody (`reviews_on`
 * off, as every install starts: the settings row is the owner's own), a card says where to turn it on; while it still
 * checks each review first and nobody has answered it, a one-time note offers to publish at once.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "../components/Icon.tsx";
import { Switch } from "../components/Switch.tsx";
import type { HideReason, ReviewChange, ReviewSettings } from "../data/ports.ts";
import { ApiError } from "../data/wire.ts";
import type { Row } from "../data/wire.ts";
import { sources } from "../data/sources.ts";
import { useI18n } from "../i18n/index.tsx";
import type { MessageKey } from "../i18n/messages/index.ts";
import { refreshAll, useKitchen } from "../state/kitchen.ts";
import { toast } from "../state/ui.ts";
import { venueDay } from "../lib/venueTime.ts";
import { keptPrivate, modeOf, RvDeleteButton, RvDeleteForm, RvHeldNote, RvModeChoice, RvModeNote, type RvHold, type RvParts, type RvReason, type RvStaffKey, type RvStaffWords } from "../reviews-module/index.ts";
// The module's own sheet: its staff parts (the mode, the notes, Delete) are laid out by it, in the kitchen's classes.
import "../reviews-module/reviews.css";
import { useKFmt } from "./fmt.ts";

export const HIDE_REASONS: Record<HideReason, MessageKey> = {
  abusive: "krv.reason.abusive",
  "names-someone": "krv.reason.namesSomeone",
  "not-about-us": "krv.reason.notAboutUs",
  "looks-fake": "krv.reason.looksFake",
  // Forms 1.0.34: the diner asked to have it taken down (the review page names the kitchen's address for it).
  "author-asked": "krv.reason.authorAsked",
};

type Tab = "waiting" | "published" | "hidden";

/** The module's staff words, by the kitchen's key: the hide reasons and Cancel are the tab's own. */
export const staffKeyOf = (key: RvStaffKey): MessageKey =>
  (key.startsWith("reason.") ? `krv.${key}` : key === "delete.cancel" ? "krv.cancel" : `krv.st.${key}`) as MessageKey;

/** The kitchen's own look for the module's staff parts. */
export const RV_PARTS: RvParts = { button: "jk-rv-btn", primary: "is-primary", danger: "is-danger", note: "jk-rv-note", warn: "jk-rv-warn", hint: "jk-hint", strong: "jk-label", title: "jk-label", error: "jk-error" };

function useSay(): RvStaffWords {
  const { t } = useI18n();
  return useCallback<RvStaffWords>((key, vars, count) => t(staffKeyOf(key), vars as Record<string, string | number> | undefined, count), [t]);
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1";

/**
 * Whether a review may be published: the order page shows reviews, and it was sent after they last went on (an empty
 * stamp: on since the install). The safe side: a review from an earlier "on" spell loses Publish too.
 */
export function mayPublish(settings: Row | null, review: Row, hold?: RvHold): boolean {
  if (settings === null || settings["reviews_public"] === false || settings["reviews_public"] === 0) return false;
  // Taken while the page showed none: Adminium marked it, and refuses it.
  if (keptPrivate(hold)) return false;
  // A review Adminium keeps a note of was judged when it was taken; the stamp below is for the ones from before.
  if (hold !== undefined) return true;
  const since = text(settings["reviews_public_since"]);
  if (since === null) return true;
  const at = text(review["submitted_at"]);
  return at !== null && Date.parse(at) >= Date.parse(since);
}

/** A review's state, as the tab files it. */
export const stateOf = (review: Row): Tab => (review["state"] === "published" ? "published" : review["state"] === "hidden" ? "hidden" : "waiting");

const card = { padding: 20, borderRadius: 18, background: "var(--surface)", border: "1px solid var(--border)" } as const;
const muted = { fontSize: 13, lineHeight: 1.55, color: "var(--fg-muted)" } as const;
const button = (primary: boolean) =>
  ({ display: "inline-flex", alignItems: "center", gap: 6, height: 32, paddingInline: 12, borderRadius: 9, border: primary ? "none" : "1px solid var(--border)", background: primary ? "var(--accent)" : "var(--surface)", color: primary ? "var(--accent-fg)" : "var(--fg)", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }) as const;

export function ReviewsTab() {
  const { t } = useI18n();
  const fmt = useKFmt();
  const settings = useKitchen((s) => s.settings);
  const [rows, setRows] = useState<Row[] | null | undefined>(undefined);
  const [holds, setHolds] = useState<Map<string, RvHold>>(new Map());
  const [mayDelete, setMayDelete] = useState(false);
  const [noting, setNoting] = useState(false);
  const say = useSay();
  const [tab, setTab] = useState<Tab>("waiting");
  const read = useCallback(async () => {
    try {
      const got = await sources().kitchen.reviews();
      setRows(got);
      // Why each one not on the page waits: advice, a hold, or a review that can never go up.
      const ids = (got ?? []).filter((r) => stateOf(r) !== "published").map((r) => String(r.id));
      setHolds(await sources().kitchen.reviewHolds(ids));
    } catch {
      setRows(null);
    }
  }, []);
  useEffect(() => {
    void read();
    void sources()
      .kitchen.mayDeleteReviews()
      .then(setMayDelete, () => setMayDelete(false));
  }, [read]);
  const remove = async (review: Row, reason: RvReason): Promise<boolean> => {
    try {
      await sources().kitchen.deleteReview(review.id, reason);
      toast(t("krv.toast.deleted"), "ok");
      await read();
      return true;
    } catch (error) {
      toast(t(error instanceof ApiError && error.status === 403 ? "krv.deleteRefused" : "krv.saveFailed"), "warn");
      return false;
    }
  };
  const change = async (review: Row, values: ReviewChange, done: MessageKey): Promise<boolean> => {
    try {
      await sources().kitchen.setReview(review.id, values);
      toast(t(done), "ok");
      await read();
      return true;
    } catch {
      toast(t("krv.saveFailed"), "warn");
      return false;
    }
  };
  const list = (rows ?? []).filter((r) => stateOf(r) === tab);
  const tabs: { key: Tab; label: MessageKey }[] = [
    { key: "waiting", label: "krv.waiting" },
    { key: "published", label: "krv.published" },
    { key: "hidden", label: "krv.hidden" },
  ];
  return (
    <div style={{ maxWidth: 820, display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: "clamp(19px,2.4vw,24px)", fontWeight: 800, letterSpacing: "-.03em" }}>{t("krv.title")}</h2>
        <p style={{ margin: "9px 0 0", maxWidth: "60ch", ...muted, fontSize: 13.5, textWrap: "pretty" }}>{t("krv.intro")}</p>
      </div>
      {settings !== null && !yes(settings["reviews_on"]) && (
        <div role="note" style={{ ...card, display: "flex", gap: 12, background: "var(--accent-soft)", borderColor: "transparent" }}>
          <Icon name="mail" size={16} />
          <div>
            <div style={{ fontWeight: 800 }}>{t("krv.askCard.title")}</div>
            <p style={{ margin: "4px 0 0", ...muted, color: "var(--fg)" }}>
              {t("krv.askCard.body")}{" "}
              <a
                href="#jn-krv-settings"
                style={{ textDecoration: "underline" }}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById("jn-krv-settings")?.scrollIntoView({ block: "start" });
                  document.querySelector<HTMLElement>("#jn-krv-settings [role=switch]")?.focus();
                }}
              >
                {t("krv.askCard.go")}
              </a>
            </p>
          </div>
        </div>
      )}
      {needsModeNote(settings) && (
        <RvModeNote
          say={say}
          parts={RV_PARTS}
          busy={noting}
          onChoose={(chosen) => {
            setNoting(true);
            void saveSettings(modeChosen(chosen), t("krv.saved"), t("krv.saveFailed")).finally(() => setNoting(false));
          }}
        />
      )}
      {settings !== null && (settings["reviews_public"] === false || settings["reviews_public"] === 0) && (
        <p role="note" style={{ margin: 0, display: "flex", gap: 8, ...muted }}>
          <Icon name="info" size={15} />
          {t("krv.private")}
        </p>
      )}
      {rows === null ? (
        <p style={{ margin: 0, ...muted }}>{t("krv.none")}</p>
      ) : (
        <>
          <div role="tablist" aria-label={t("krv.title")} style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {tabs.map((b) => {
              const on = tab === b.key;
              return (
                <button key={b.key} type="button" role="tab" aria-selected={on} className="jn-chip" onClick={() => setTab(b.key)} style={{ display: "inline-flex", alignItems: "center", gap: 7, height: 32, paddingInline: 12, borderRadius: 9, border: "none", cursor: "pointer", fontSize: 12.5, fontWeight: 700, background: on ? "var(--fg)" : "transparent", color: on ? "var(--bg)" : "var(--fg-muted)" }}>
                  {t(b.label)}
                  <span className="jk-mono">{fmt.number((rows ?? []).filter((r) => stateOf(r) === b.key).length)}</span>
                </button>
              );
            })}
          </div>
          <div role="tabpanel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {rows !== undefined && list.length === 0 && <p style={{ margin: 0, ...muted }}>{t("krv.empty")}</p>}
            {list.map((r) => (
              <ReviewCard key={String(r.id)} review={r} settings={settings} hold={holds.get(String(r.id))} change={change} remove={mayDelete ? remove : null} />
            ))}
          </div>
        </>
      )}
      <ReviewSettingsCard />
    </div>
  );
}

function ReviewCard({
  review,
  settings,
  hold,
  change,
  remove,
}: {
  review: Row;
  settings: Row | null;
  hold: RvHold | undefined;
  change: (review: Row, values: ReviewChange, done: MessageKey) => Promise<boolean>;
  /** Delete, for the Super Admin and the Admin; null for everyone else. */
  remove: ((review: Row, reason: RvReason) => Promise<boolean>) | null;
}) {
  const { t, locale } = useI18n();
  const say = useSay();
  const [deleting, setDeleting] = useState(false);
  const deleteButton = useRef<HTMLDivElement>(null);
  const fmt = useKFmt();
  const [replying, setReplying] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [reason, setReason] = useState<HideReason>("abusive");
  const [draft, setDraft] = useState(text(review["reply"]) ?? "");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const replyButton = useRef<HTMLButtonElement>(null);
  const stars = Math.max(0, Math.min(5, Math.round(Number(review["stars"] ?? 0))));
  const state = stateOf(review);
  const hidden = text(review["hide_reason"]) as HideReason | null;
  const publishable = mayPublish(settings, review, hold);
  // Sent while the order page showed no reviews, before Adminium kept a note of it: promised to stay with the kitchen.
  const sentPrivate = hold === undefined && settings !== null && settings["reviews_public"] !== false && !publishable;
  const rid = `jn-krv-reply-${String(review.id)}`;
  const hid = `jn-krv-hide-${String(review.id)}`;
  const venue = text(settings?.["venue_name"]) ?? "";
  // The day it was sent on the kitchen's clock, not the stamp's UTC date (an evening review is that evening's).
  const sent = text(review["submitted_at"]);
  const run = async (work: () => Promise<boolean>) => {
    setBusy(true);
    try {
      return await work();
    } finally {
      setBusy(false);
    }
  };
  const close = () => {
    setReplying(false);
    setError(false);
    replyButton.current?.focus();
  };
  return (
    <article style={{ ...card, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span role="img" aria-label={t("krv.starsAria", { count: stars }, stars)} style={{ fontSize: 15, letterSpacing: 2, color: "var(--accent-ink)" }}>
          <span aria-hidden="true">{"★".repeat(stars)}</span>
          <span aria-hidden="true" style={{ color: "var(--fg-subtle)" }}>
            {"☆".repeat(5 - stars)}
          </span>
        </span>
        <span style={muted}>
          <bdi>{text(review["shown_name"]) ?? ""}</bdi>
          {sent === null || Number.isNaN(Date.parse(sent)) ? null : (
            <>
              {" · "}
              <span className="jk-mono">{fmt.dayShort(venueDay(sent, fmt.zone))}</span>
            </>
          )}
        </span>
      </div>
      {/* A diner's own words, in whatever language they wrote: each part reads its own direction. */}
      {text(review["title"]) !== null && (
        <div dir="auto" style={{ fontWeight: 800 }}>
          {text(review["title"])}
        </div>
      )}
      {text(review["body"]) !== null && (
        <p dir="auto" style={{ margin: 0, lineHeight: 1.6 }}>
          {text(review["body"])}
        </p>
      )}
      {state === "hidden" && hidden !== null && (
        <p style={{ margin: 0, display: "flex", gap: 8, ...muted }}>
          <Icon name="circle-slash" size={15} />
          {t("krv.hiddenWhy", { reason: t(HIDE_REASONS[hidden] ?? "krv.reason.abusive") })}
        </p>
      )}
      {sentPrivate && state !== "published" && (
        <p style={{ margin: 0, display: "flex", gap: 8, ...muted }}>
          <Icon name="info" size={15} />
          {t("krv.takenPrivate")}
        </p>
      )}
      {state !== "published" && <RvHeldNote hold={hold} say={say} locale={locale} parts={RV_PARTS} />}
      {text(review["reply"]) !== null && !replying && (
        <div style={{ paddingInlineStart: 12, borderInlineStart: "3px solid var(--border)" }}>
          <div className="jk-kicker">{t("krv.replyFrom", { venue })}</div>
          <div dir="auto">{text(review["reply"])}</div>
        </div>
      )}
      {replying && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }} onKeyDown={(e) => e.key === "Escape" && close()}>
          <label htmlFor={rid} style={{ fontWeight: 700, fontSize: 13 }}>
            {t("krv.yourReply")}
          </label>
          <textarea id={rid} className="jn-input" rows={3} autoFocus value={draft} aria-invalid={error} aria-describedby={error ? `${rid}-err` : undefined} onChange={(e) => setDraft(e.target.value)} />
          {error && (
            <span id={`${rid}-err`} role="alert" style={{ fontSize: 12.5, color: "var(--danger)" }}>
              {t("krv.errReply")}
            </span>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              disabled={busy}
              style={button(true)}
              onClick={() => {
                if (draft.trim() === "") {
                  setError(true);
                  return;
                }
                void run(async () => {
                  const ok = await change(review, { reply: draft.trim() }, "krv.toast.replied");
                  if (ok) close();
                  return ok;
                });
              }}
            >
              {t("krv.postReply")}
            </button>
            <button type="button" style={button(false)} onClick={close}>
              {t("krv.cancel")}
            </button>
          </div>
        </div>
      )}
      {hiding && (
        <fieldset style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          <legend style={{ fontWeight: 700, fontSize: 13 }}>{t("krv.hideWhy")}</legend>
          {(Object.keys(HIDE_REASONS) as HideReason[]).map((key) => (
            <label key={key} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13.5 }}>
              <input type="radio" name={hid} checked={reason === key} onChange={() => setReason(key)} />
              {t(HIDE_REASONS[key])}
            </label>
          ))}
          <p style={{ margin: 0, ...muted }}>{t("krv.hideNote")}</p>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" disabled={busy} style={button(true)} onClick={() => void run(async () => change(review, { state: "hidden", hide_reason: reason }, "krv.toast.hidden"))}>
              {t("krv.hide")}
            </button>
            <button type="button" style={button(false)} onClick={() => setHiding(false)}>
              {t("krv.cancel")}
            </button>
          </div>
        </fieldset>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {state !== "published" && publishable && (
          <button type="button" disabled={busy} style={button(true)} onClick={() => void run(async () => change(review, { state: "published" }, "krv.toast.published"))}>
            <Icon name="check" size={14} />
            {state === "hidden" ? t("krv.showAgain") : t("krv.publish")}
          </button>
        )}
        {state !== "hidden" && !hiding && (
          <button type="button" disabled={busy} style={button(false)} onClick={() => setHiding(true)}>
            <Icon name="circle-slash" size={14} />
            {t("krv.hide")}
          </button>
        )}
        <button ref={replyButton} type="button" style={button(false)} aria-expanded={replying} aria-controls={replying ? rid : undefined} onClick={() => setReplying(true)}>
          <Icon name="message-square" size={14} />
          {t("krv.reply")}
        </button>
        {remove !== null && !deleting && (
          <div ref={deleteButton} style={{ display: "contents" }}>
            <RvDeleteButton say={say} parts={RV_PARTS} busy={busy} onClick={() => setDeleting(true)} />
          </div>
        )}
      </div>
      {remove !== null && deleting && (
        <section aria-labelledby={`jn-krv-del-${String(review.id)}`} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <RvDeleteForm
            say={say}
            parts={RV_PARTS}
            busy={busy}
            heading="h3"
            headingId={`jn-krv-del-${String(review.id)}`}
            onCancel={() => {
              setDeleting(false);
              requestAnimationFrame(() => deleteButton.current?.querySelector("button")?.focus());
            }}
            onDelete={async (reason) => {
              await run(async () => remove(review, reason));
            }}
          />
        </section>
      )}
    </article>
  );
}

/** The kitchen's review settings saved, said in a toast, and read again everywhere. */
async function saveSettings(values: ReviewSettings, saved: string, failed: string): Promise<void> {
  try {
    await sources().kitchen.saveReviews(values);
    toast(saved, "ok");
  } catch {
    toast(failed, "warn");
  } finally {
    await refreshAll().catch(() => undefined);
  }
}

/** A mode chosen: it, and that the one-time note about it was answered (it never shows again). */
const modeChosen = (mode: ReviewSettings["reviews_publish"]): ReviewSettings => ({ reviews_publish: mode, reviews_publish_asked: new Date(sources().clock.now()).toISOString() });

/**
 * The one-time note: the kitchen still checks every review first (as it did before the update, and as every install
 * starts) and nobody has answered it yet. Either answer saves when it was given, and the note is gone.
 */
export function needsModeNote(settings: Row | null): boolean {
  return settings !== null && modeOf(settings["reviews_publish"]) === "check" && text(settings["reviews_publish_asked"]) === null;
}

/** The kitchen's switches, and how new reviews go out. */
function ReviewSettingsCard() {
  const { t } = useI18n();
  const say = useSay();
  const settings = useKitchen((s) => s.settings);
  const [busy, setBusy] = useState(false);
  const on = yes(settings?.["reviews_on"]);
  const shown = settings?.["reviews_public"] !== false && settings?.["reviews_public"] !== 0;
  const mode = modeOf(settings?.["reviews_publish"]);
  const save = async (values: ReviewSettings) => {
    setBusy(true);
    await saveSettings(values, t("krv.saved"), t("krv.saveFailed"));
    setBusy(false);
  };
  return (
    <section id="jn-krv-settings" aria-labelledby="jn-krv-settings-h" style={card}>
      <h3 id="jn-krv-settings-h" className="jk-kicker" style={{ margin: 0 }}>
        {t("krv.settings")}
      </h3>
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBlockStart: 14 }}>
        <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-.022em" }}>{t("krv.ask")}</span>
          <span style={muted}>{t("krv.askHint")}</span>
        </span>
        <Switch on={on} label={t("krv.ask")} onToggle={() => void save({ reviews_on: !on })} />
      </div>
      {on && text(settings?.["email"]) === null && (
        <p role="note" style={{ margin: "10px 0 0", display: "flex", gap: 8, ...muted }}>
          <Icon name="info" size={15} />
          {t("krv.noEmail")}
        </p>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBlockStart: 18 }}>
        <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-.022em" }}>{t("krv.public")}</span>
          <span style={muted}>{t("krv.publicHint")}</span>
        </span>
        <Switch on={shown} label={t("krv.public")} onToggle={() => void save({ reviews_public: !shown })} />
      </div>
      {!shown && (
        <p role="note" style={{ margin: "10px 0 0", display: "flex", gap: 8, ...muted }}>
          <Icon name="triangle-alert" size={15} />
          {t("krv.publicOff")}
        </p>
      )}
      <div style={{ marginBlockStart: 18 }}>
        <RvModeChoice value={mode} name="jn-krv-mode" say={say} parts={RV_PARTS} disabled={busy} onChange={(chosen) => void save(modeChosen(chosen))} />
      </div>
    </section>
  );
}
