/**
 * A guest's points, where they look for them: the card on their own page
 * (what they have, what it gets them, when it ends, every point there was),
 * joining with a press of their own, and at checkout the reward they hold, or
 * the points that would be one.
 *
 * Drawn only where Offers & gift cards keeps a program for the kitchen: with
 * none, nothing here shows. The rewards' names are the owner's words; what a
 * reward takes off, Adminium says, as with any code.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";

import { ConfirmDialog } from "../components/Confirm.tsx";
import { Icon } from "../components/Icon.tsx";
import { PointsMark, UndoMark } from "../components/PointsMark.tsx";
import { Modal } from "../components/Modal.tsx";
import { useI18n } from "../i18n/index.tsx";
import { Rich } from "../i18n/rich.tsx";
import { beside, keptAfterLeaving, type HeldReward, type PointsEntry, type PointsReward } from "../data/points.ts";
import { sources } from "../data/sources.ts";
import { venueDay } from "../lib/venueTime.ts";
import { useAccount } from "../state/account.ts";
import { applyReward, freshQuote, removeReward, useDiner, type CodeError } from "../state/diner.ts";
import { answerAsk, askPoints, doPoints, offerFor, openPoints, orderBrings, standing, usePoints } from "../state/points.ts";
import { goDiner } from "../state/ui.ts";
import { useFmt } from "../app/venue.ts";

/** An owner's words inside a line of ours: kept in their own direction. */
const Own = ({ children }: { children: ReactNode }) => (
  <strong>
    <bdi>{children}</bdi>
  </strong>
);

function useCount(): (n: number) => string {
  const { t } = useI18n();
  const fmt = useFmt();
  return (n) => t("points.count", { count: fmt.number(n) }, n);
}

/** How points are collected, in one sentence of the page's own. */
function RateLine({ best }: { best: PointsReward | null }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const count = useCount();
  const rules = usePoints((s) => s.program!.rules);
  return (
    <p className="jn-pts-line">
      {rules.by === "order" ? t("points.rate.order", { points: count(rules.each) }) : t("points.rate.money", { points: count(rules.each), amount: fmt.money(1) })}
      {rules.from > 0 && <> {t("points.rate.from", { amount: fmt.money(rules.from) })}</>}
      {best !== null && (
        <>
          {" "}
          <Rich text={t("points.worth", { points: count(best.points) })} parts={{ reward: <Own>{best.name}</Own> }} />
        </>
      )}
    </p>
  );
}

/**
 * Not a member: what the program is, and the one press that joins. An account alone joins nobody. Not drawn while the
 * owner has written no terms: there is nothing to say yes to, and Offers takes no member.
 */
function JoinCard() {
  const { t, locale } = useI18n();
  const fmt = useFmt();
  const program = usePoints((s) => s.program!);
  const busy = usePoints((s) => s.busy);
  const failed = usePoints((s) => s.failed);
  const person = useAccount((s) => s.person);
  return (
    <section className="jn-pts" aria-labelledby="jn-pts-h">
      <div className="jn-pts-join">
        <PointsMark size={22} />
        <div>
          <h2 id="jn-pts-h" className="jn-pts-title">{t("points.join.title")}</h2>
          <RateLine best={program.rewards.find((one) => one.here) ?? null} />
        </div>
      </div>
      <button className="jn-btn jk-btn-primary jn-pts-wide" disabled={busy} aria-busy={busy} onClick={() => void doPoints({ kind: "join", name: person?.name ?? null, language: locale })}>
        {t("points.join")}
      </button>
      {failed && <Failed />}
      <p className="jn-pts-small">
        <Rich text={t("points.join.yes")} parts={{ terms: <button className="jn-pts-inline" onClick={() => openPoints("terms")}>{t("points.join.terms")}</button> }} />{" "}
        {t("points.ends", { count: fmt.number(program.rules.months) }, program.rules.months)} {t("points.join.leave")}
      </p>
      <p className="jn-pts-small">{t("points.join.counter")}</p>
    </section>
  );
}

function Failed() {
  const { t } = useI18n();
  return (
    <span role="alert" className="jk-error" style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)" }}>
      <Icon name="alert-circle" size={13} />
      {t("points.failed")}
    </span>
  );
}

/** A reward they swapped for and have not used: with its last day, and both ways on from it. */
function HeldCard({ held, member }: { held: HeldReward; member: boolean }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const count = useCount();
  return (
    <section className="jn-pts jn-pts-held" aria-label={held.name}>
      <div className="jn-pts-join">
        <Icon name="ticket" size={20} />
        <div>
          <h2 className="jn-pts-title is-small">
            <bdi>{held.name}</bdi>
          </h2>
          <p className="jn-pts-small">
            {[
              ...(held.until === null ? [] : [t("points.goodUntil", { day: fmt.dayYear(held.until) })]),
              ...(held.minSpend > 0 ? [t("points.minSpend", { amount: fmt.money(held.minSpend) })] : []),
              ...(held.here ? [] : [t("points.counterOnly")]),
            ].join(" · ")}
          </p>
        </div>
      </div>
      <div className="jn-pts-actions">
        {held.here && (
          <button className="jn-btn jk-btn-primary" onClick={() => goDiner("menu")}>
            {t("points.order")}
          </button>
        )}
        {/* Whoever left keeps a reward, and has no points left for it to go back to. */}
        {member && (
          <button className="jn-gi jn-pts-ghost" onClick={() => askPoints({ kind: "undo", held })} aria-label={t("points.undo.aria", { reward: held.name, points: count(held.points) })}>
            <UndoMark size={15} />
            {t("points.undo")}
          </button>
        )}
      </div>
    </section>
  );
}

function RewardRow({ reward, points }: { reward: PointsReward; points: number }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const count = useCount();
  const enough = points >= reward.points;
  return (
    <li className="jn-pts-row">
      <Icon name={reward.worth === "thing" ? "gift" : "banknote"} size={17} />
      <span>
        <strong>
          <bdi>{reward.name}</bdi>
        </strong>
        <small>
          {count(reward.points)}
          {enough ? !reward.here && <> · {t("points.enough")}</> : <> · {t("points.toGo", { points: fmt.number(reward.points - points) })}</>}
        </small>
      </span>
      {reward.here && enough && (
        <button className="jn-btn jk-btn-sm is-primary" onClick={() => askPoints({ kind: "swap", reward, use: false })} aria-label={t("points.swap.aria", { reward: reward.name, points: count(reward.points) })}>
          {t("points.swap")}
        </button>
      )}
    </li>
  );
}

function MemberCard() {
  const { t } = useI18n();
  const fmt = useFmt();
  const count = useCount();
  const program = usePoints((s) => s.program!);
  const mine = usePoints((s) => s.mine!);
  const { points, open, best, next } = standing(mine, program);
  const here = program.rewards.filter((one) => one.here);
  const counter = program.rewards.filter((one) => !one.here);
  return (
    <section className="jn-pts" aria-labelledby="jn-pts-h">
      <div className="jn-pts-head">
        <div>
          <h2 id="jn-pts-h" className="jk-kicker">{t("points.yours")}</h2>
          <span className="jn-pts-big">{fmt.number(points)}</span>
        </div>
        {mine.member!.level !== null && (
          <span className="jn-pts-level">
            <PointsMark size={13} />
            <bdi>{mine.member!.level}</bdi>
          </span>
        )}
      </div>
      {open > 0 && <p className="jn-pts-line">{t("points.open", { points: count(open) })}</p>}
      {best !== null ? (
        <p className="jn-pts-line">
          {points - best.points > 0 ? (
            <Rich text={t("points.best", { points: count(points - best.points) })} parts={{ reward: <Own>{best.name}</Own> }} />
          ) : (
            <Rich text={t("points.bestExact")} parts={{ reward: <Own>{best.name}</Own> }} />
          )}
        </p>
      ) : next !== null ? (
        <p className="jn-pts-line">
          <Rich text={t("points.next", { points: count(next.points - mine.member!.balance) })} parts={{ reward: <Own>{next.name}</Own> }} />
        </p>
      ) : (
        <RateLine best={null} />
      )}
      {here.length > 0 && (
        <>
          <h3 className="jn-pts-sub">{t("points.get")}</h3>
          <ul className="jn-pts-list">{here.map((one) => <RewardRow key={one.id} reward={one} points={mine.member!.balance} />)}</ul>
        </>
      )}
      {counter.length > 0 && (
        <>
          <h3 className="jn-pts-sub is-quiet">{t("points.counter")}</h3>
          <ul className="jn-pts-list">{counter.map((one) => <RewardRow key={one.id} reward={one} points={mine.member!.balance} />)}</ul>
        </>
      )}
      {mine.months.length > 0 && (
        <div className="jn-pts-part">
          <h3 className="jn-pts-sub">{t("points.when")}</h3>
          <dl className="jn-pts-ends">
            {mine.months.map((one) => (
              <div key={one.id}>
                <dt>{one.endsOn === null ? "" : fmt.dayYear(one.endsOn)}</dt>
                <dd>{fmt.number(one.points)}</dd>
              </div>
            ))}
          </dl>
          <p className="jn-pts-small">{t("points.when.note", { count: fmt.number(program.rules.warnDays) }, program.rules.warnDays)}</p>
        </div>
      )}
      <div className="jn-pts-part jn-pts-links">
        <button className="jn-nav jk-link" onClick={() => openPoints("entries")}>{t("points.every")}</button>
        {program.rules.terms !== null && <button className="jn-nav jk-link" onClick={() => openPoints("terms")}>{t("points.terms")}</button>}
        <button className="jn-nav jk-link" onClick={() => askPoints({ kind: "leave" })}>{t("points.leave")}</button>
      </div>
    </section>
  );
}

/** The points on a signed-in guest's own page. Nothing where the kitchen has no program. */
export function PointsCard() {
  const { t } = useI18n();
  const count = useCount();
  const program = usePoints((s) => s.program);
  const mine = usePoints((s) => s.mine);
  const done = usePoints((s) => s.done);
  if (program === null || mine === null) return null;
  const words = done === null ? null : done === "swapped" ? t("points.done.swapped", { points: count(Math.max(0, mine.member?.balance ?? 0)) }) : done === "undone" ? t("points.done.undone") : done === "joined" ? t("points.done.joined") : t(done === "left" ? "points.done.left" : "points.done.leftKept");
  return (
    <div className="jn-pts-stack">
      {/* Always there, so a reader hears it change. */}
      <div role="status">
        {words !== null && (
          <div className="jk-notice jn-pts-done">
            <Icon name="check-circle-2" size={17} />
            <span>{words}</span>
          </div>
        )}
      </div>
      {mine.held.map((one) => <HeldCard key={one.id} held={one} member={mine.member !== null} />)}
      {mine.member !== null ? <MemberCard /> : program.rules.terms !== null && <JoinCard />}
      <PointsDialogs />
    </div>
  );
}

/** What a line of points is, in the guest's words; one this app has no word for is the kitchen's doing. */
const KIND = {
  earn: "points.kind.earn",
  return: "points.kind.return",
  swap: "points.kind.swap",
  undo: "points.kind.undo",
  adjust: "points.kind.adjust",
  end: "points.kind.end",
  bring: "points.kind.bring",
  leave: "points.kind.leave",
} as const;

/** The questions, every point there was, and the program's terms. */
function PointsDialogs() {
  const ask = usePoints((s) => s.ask);
  const open = usePoints((s) => s.open);
  return (
    <>
      {ask !== null && <Ask />}
      {open !== null && <Sheet which={open} />}
    </>
  );
}

function Ask() {
  const { t } = useI18n();
  const fmt = useFmt();
  const count = useCount();
  const ask = usePoints((s) => s.ask)!;
  const mine = usePoints((s) => s.mine);
  const busy = usePoints((s) => s.busy);
  const failed = usePoints((s) => s.failed);
  const net = useDiner(() => Number(freshQuote()?.data["net"] ?? 0));
  const balance = mine?.member?.balance ?? 0;
  const back = { id: "back", label: t("points.back"), kind: "ghost" as const, onClick: () => askPoints(null) };
  const yes = (label: string, kind: "primary" | "danger" = "primary") => ({ id: "yes", label, kind, busy, onClick: () => void answerAsk() });
  const why = failed ? (
    <div style={{ marginBlockStart: 10 }}>
      <Failed />
    </div>
  ) : null;
  if (ask.kind === "swap") {
    const { reward } = ask;
    // A reward worth more than the order: what is over is lost, said before the points go.
    const over = ask.use && reward.value !== null && net > 0 && reward.value > net ? reward.value - net : 0;
    return (
      <ConfirmDialog
        title={t("points.swap.title", { reward: reward.name })}
        body={
          <>
            {t("points.swap.body", { points: count(reward.points), left: count(balance - reward.points) })} {t("points.swap.days", { count: fmt.number(reward.days) }, reward.days)}
            {over > 0 && <> {t("points.swap.over", { amount: fmt.money(over) })}</>}
          </>
        }
        buttons={[yes(t("points.swap")), back]}
        onClose={() => askPoints(null)}
      >
        {why}
      </ConfirmDialog>
    );
  }
  if (ask.kind === "undo") {
    return (
      <ConfirmDialog title={t("points.undo.title", { reward: ask.held.name })} body={t("points.undo.body", { points: count(ask.held.points) })} buttons={[yes(t("points.undo")), back]} onClose={() => askPoints(null)}>
        {why}
      </ConfirmDialog>
    );
  }
  // Who owes points, or swapped some lately: what is kept of them after they leave, and for how long. Everyone else's goes at once.
  const keeps = keptAfterLeaving(mine, sources().clock.now());
  const kept = keeps === "year" ? t("points.leave.owes", { count: fmt.number(-balance) }, -balance) : keeps === "days" ? t("points.leave.used") : null;
  const leaving = balance > 0 ? t(keeps === null ? "points.leave.body" : "points.leave.body.kept", { points: count(balance) }) : balance < 0 ? t(keeps === null ? "points.leave.open" : "points.leave.open.kept") : t(keeps === null ? "points.leave.none" : "points.leave.none.kept");
  return (
    <ConfirmDialog
      title={t("points.leave.title")}
      body={
        <>
          {leaving}
          {kept !== null && <> {kept}</>}
        </>
      }
      buttons={[yes(t("points.leave.yes"), "danger"), back]}
      onClose={() => askPoints(null)}
    >
      {why}
    </ConfirmDialog>
  );
}

/** Beside a line of points: the reason the owner wrote, the order here, the reward, or where else it was. */
function Beside({ entry }: { entry: PointsEntry }) {
  const { t } = useI18n();
  const what = beside(entry);
  if (what === null) return null;
  return <> · {"order" in what ? t("points.at.order", { number: what.order }) : "place" in what ? t(what.place) : <bdi>{"said" in what ? what.said : what.reward}</bdi>}</>;
}

function Sheet({ which }: { which: "entries" | "terms" }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const titleId = useId();
  const terms = usePoints((s) => s.program?.rules.terms ?? "");
  const entries = usePoints((s) => s.mine?.entries ?? []);
  const word = (kind: string) => t(kind in KIND ? KIND[kind as keyof typeof KIND] : KIND.adjust);
  return (
    <Modal labelledBy={titleId} width={520} z={600} onClose={() => openPoints(null)}>
      <div className="jn-pts-sheet">
        <div className="jn-pts-sheet-head">
          <h2 id={titleId}>{which === "terms" ? t("points.terms.title") : t("points.every")}</h2>
          <button className="jn-gi jn-pts-x" onClick={() => openPoints(null)} aria-label={t("shell.close")}>
            <Icon name="x" size={17} />
          </button>
        </div>
        {which === "terms" ? (
          <div className="jn-pts-terms" dir="auto" tabIndex={0} role="region" aria-labelledby={titleId}>
            {terms}
          </div>
        ) : entries.length === 0 ? (
          <p className="jn-pts-line">{t("points.every.none")}</p>
        ) : (
          <ul className="jn-pts-entries" tabIndex={0} aria-labelledby={titleId}>
            {entries.map((one) => (
              <li key={one.id}>
                <span>
                  <strong>{word(one.kind)}</strong>
                  <small>
                    {fmt.dayYear(venueDay(one.at, fmt.zone))}
                    <Beside entry={one} />
                  </small>
                </span>
                <span className="jk-mono" dir="ltr">{one.points > 0 ? "+" : "−"}{fmt.number(Math.abs(one.points))}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

/** What a refused reward says at checkout. */
function RewardWords({ error }: { error: CodeError }) {
  const { t } = useI18n();
  const fmt = useFmt();
  if (error.kind === "minimum") return <>{t("points.err.minimum", { amount: fmt.money(error.amount) })}</>;
  if (error.kind === "items") return <>{t("points.err.items")}</>;
  if (error.kind === "busy") return <>{t("co.err.busy")}</>;
  return <>{error.kind === "off" ? t("points.err.off") : t("points.err.invalid")}</>;
}

/** At checkout, above the totals: a reward in hand to use here, or the points that would be one. */
export function CheckoutPoints() {
  const { t } = useI18n();
  const fmt = useFmt();
  const count = useCount();
  const program = usePoints((s) => s.program);
  const mine = usePoints((s) => s.mine);
  const used = useDiner((s) => s.reward);
  const error = useDiner((s) => s.rewardError);
  const checking = useDiner((s) => s.checking);
  const net = useDiner(() => Number(freshQuote()?.data["net"] ?? 0));
  const taken = useRef<HTMLButtonElement | null>(null);
  const was = useRef(used);
  useEffect(() => {
    // Taken off again: the button it came back as takes the focus the link had.
    if (was.current !== null && used === null) taken.current?.focus();
    was.current = used;
  }, [used]);
  if (program === null || mine === null) return null;
  const said = error !== null && (
    <span role="alert" className="jk-error" style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)" }}>
      <Icon name="alert-circle" size={13} />
      <span>
        <RewardWords error={error} />
      </span>
    </span>
  );
  const held = mine.held.find((one) => one.here);
  const offer = held === undefined ? offerFor(mine, program, net) : null;
  if (used !== null || (held === undefined && offer === null)) return <>{said}<PointsDialogs /></>;
  return (
    <div className={`jn-pts-offer${held === undefined ? "" : " is-held"}`}>
      <div className="jn-pts-join">
        {held === undefined ? <PointsMark size={19} /> : <Icon name="ticket" size={19} />}
        <div>
          <strong className="jn-pts-offer-h">
            {held === undefined ? t("points.co.have", { points: count(mine.member?.balance ?? 0) }) : <Rich text={t("points.co.reward")} parts={{ reward: <bdi>{held.name}</bdi> }} />}
          </strong>
          <span className="jn-pts-small">
            {held === undefined ? <Rich text={t("points.worth", { points: count(offer!.points) })} parts={{ reward: <bdi>{offer!.name}</bdi> }} /> : held.until !== null && t("points.goodUntil", { day: fmt.dayYear(held.until) })}
          </span>
        </div>
      </div>
      {held === undefined ? (
        <button ref={taken} className="jn-gi jn-pts-ghost jn-pts-wide" onClick={() => askPoints({ kind: "swap", reward: offer!, use: true })}>
          {t("points.co.swap")}
        </button>
      ) : (
        <button ref={taken} className="jn-btn jk-btn-primary jn-pts-wide" disabled={checking !== null} aria-busy={checking === "reward"} onClick={() => void applyReward(held)}>
          {checking === "reward" ? t("offers.checking") : t("points.co.use")}
        </button>
      )}
      {said}
      <PointsDialogs />
    </div>
  );
}

/** Under the totals: what the order brings once it is picked up. For members alone, on their own address. */
export function BringsLine() {
  const { t } = useI18n();
  const count = useCount();
  const program = usePoints((s) => s.program);
  const mine = usePoints((s) => s.mine);
  const person = useAccount((s) => s.person);
  const email = useDiner((s) => s.form.email);
  const net = useDiner(() => Number(freshQuote()?.data["net"] ?? 0));
  const points = orderBrings(mine, program, net, email, person?.email ?? null);
  if (points === 0) return null;
  return (
    <p className="jn-pts-brings">
      <PointsMark size={16} />
      <span>{t("points.co.brings", { points: count(points) })}</span>
    </p>
  );
}

/** The reward's own row among the totals: its name as the guest knows it, and the way to take it off. */
export function RewardOff({ name }: { name: string }) {
  const { t } = useI18n();
  return (
    <button
      className="jn-nav"
      onClick={() => removeReward()}
      aria-label={t("offers.remove.code", { name })}
      style={{ border: "none", background: "transparent", paddingBlock: 6, paddingInline: 6, marginBlock: -6, color: "var(--fg-subtle)", fontSize: "var(--text-xs)", fontWeight: "var(--weight-semibold)", textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}
    >
      {t("points.co.off")}
    </button>
  );
}
