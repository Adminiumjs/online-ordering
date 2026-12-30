/**
 * Home: the open hero (or the closed one, and why), today's card, how pickup
 * works, where to find the kitchen, the featured dishes, the sections, the
 * week's hours and the way in, in the owner's order. Every word about this kitchen is its own
 * settings; every time is on its clock. Each part is a slot (`skin/`): this
 * screen makes its props, the look in force draws it (the kitchen's own,
 * `skin/kitchen.tsx`, unless a skin is worn).
 */
import { HomeReviews } from "./reviews.tsx";
import { Fragment, type ReactNode } from "react";

import { Icon } from "../components/Icon.tsx";
import { useI18n } from "../i18n/index.tsx";
import { addDays, minutesOf, WEEKDAY_KEYS } from "../lib/venueTime.ts";
import type { Row } from "../data/wire.ts";
import { drives, loadDiner, useDiner } from "../state/diner.ts";
import { useFmt, useVenue } from "../app/venue.ts";
import type { HomeSection } from "../app/theme.ts";
import { A_MONDAY, pictureOf, useDishItem, useHoursRows } from "./skin/build.ts";
import { FeaturedHead } from "./skin/kitchen.tsx";
import type { SlotInput } from "./skin/props.ts";
import { Slot } from "./skin/slot.tsx";
import { useLaw } from "./law.tsx";
import { useDay, type DayFacts } from "./useDay.ts";

const NO_ROWS: readonly Row[] = [];

/**
 * The home page's sections in the owner's order (Kitchen settings › Skin), each shown or hidden; the kitchen's own
 * order while none is set. While the kitchen is closed the page draws only its hero, its hours and finding it. A
 * hidden hero leaves an unseen heading naming the kitchen, so the page still starts with its name.
 */
export function Home() {
  const { t } = useI18n();
  const day = useDay();
  const venue = useVenue();
  const load = useDiner((s) => s.load);
  const openHero = day.state === "open" || day.state === "later";
  const parts: Partial<Record<HomeSection, ReactNode>> = {
    hero: openHero ? <OpenHero day={day} /> : <ClosedHero day={day} />,
    ...(openHero ? { strip: <StripPart day={day} />, featured: <Featured load={load} />, sections: <Sections /> } : {}),
    // The anchors the nav and the footer scroll to are the page's, round the slot: a look's drawing never has to carry them.
    hours: (
      <div id="jn-hours" className="jn-anchor">
        <Hours day={day} />
      </div>
    ),
    findus: (
      <div id="jn-findus" className="jn-anchor">
        <FindUs day={day} />
      </div>
    ),
  };
  return (
    <div className="jn-view">
      {venue.sections.includes("hero") ? null : <h1 className="jn-sr">{venue.name === "" ? t("shell.nav.home") : venue.name}</h1>}
      {venue.sections.map((section) => (parts[section] === undefined ? null : <Fragment key={section}>{parts[section]}</Fragment>))}
      {/* What diners said, once the kitchen has published a review: the page's own, outside every slot. */}
      <HomeReviews />
    </div>
  );
}

/** The hero's second press: today's hours, or where the kitchen is while the hours are hidden, or ordering again. */
function useSecond(): SlotInput<"home.hero">["second"] {
  const { t } = useI18n();
  const shown = useVenue().sections;
  if (shown.includes("hours")) return { label: t("home.todayHours"), to: "hours" };
  if (shown.includes("findus")) return { label: t("shell.nav.findUs"), to: "find-us" };
  return { label: t("shell.nav.orders"), to: "orders" };
}

function OpenHero({ day }: { day: DayFacts }) {
  const { t } = useI18n();
  const venue = useVenue();
  const fmt = useFmt();
  const menu = useDiner((s) => s.data?.menu ?? null);
  const second = useSecond();
  const both = useDiner(() => drives());
  const dishes = menu?.dishes.filter((d) => d.online) ?? [];
  const plants = dishes.length > 0 && dishes.filter((d) => d.tags.includes("V")).length * 4 >= dishes.length;
  const facts: SlotInput<"home.hero">["facts"] = [
    { icon: "timer", label: t("home.fact.ready", { minutes: fmt.number(day.notice) }) },
    { icon: "shopping-bag", label: t(both ? "home.both.fact" : "home.fact.pickup") },
    ...(plants ? [{ icon: "leaf" as const, label: t("home.fact.plants") }] : []),
  ];
  const cta = !day.online ? t("home.cta.menu") : day.state === "later" ? t("home.cta.today") : t("home.cta.build");
  const next = day.firstFreeToday !== null ? fmt.wall(day.today, day.firstFreeToday) : day.nextOpen !== null && day.nextFirst !== null ? fmt.wall(day.nextOpen, day.nextFirst) : "";
  const hero: SlotInput<"home.hero"> = {
    open: true,
    eyebrow: t(both ? "home.both.eyebrow" : "home.eyebrow"),
    title: venue.headline ?? t("home.headline"),
    text: venue.intro ?? t("home.intro"),
    own: { title: venue.headline !== null, text: venue.intro !== null },
    first: { label: cta, to: "menu" },
    second,
    badge: day.online ? { label: t("home.badge.next"), value: next, phone: false } : { label: t("home.badge.paused"), value: venue.phone ?? "", phone: true },
    facts,
    next: null,
    picture: pictureOf(venue.photos.hero),
  };
  return <Slot id="home.hero" props={hero} />;
}

function StripPart({ day }: { day: DayFacts }) {
  const { t } = useI18n();
  const venue = useVenue();
  const fmt = useFmt();
  const hours = day.hours;
  const both = useDiner(() => drives());
  const strip: SlotInput<"home.strip"> = {
    today: {
      label: t("home.today", { date: fmt.dayLong(day.today) }),
      hours: hours.open ? t("home.hoursRange", { from: fmt.wall(day.today, hours.opens), to: fmt.wall(day.today, hours.closes) }) : t("home.closed"),
      rule: t("home.pickupEvery", { minutes: fmt.number(day.slotMinutes), time: fmt.wall(day.today, day.lastPickupToday) }) + (fmt.otherZone ? t("home.zoneSuffix", { zone: fmt.zoneName }) : ""),
      phone: !day.online ? venue.phone : null,
    },
    place: { street: venue.street, area: venue.area, picture: pictureOf(venue.photos.street) },
    steps: [t("home.how.1"), t("home.how.2"), t(both ? "home.both.3" : "home.how.3")],
    start: { label: t("home.how.start"), to: "menu" },
  };
  return <Slot id="home.strip" props={strip} />;
}

function Featured({ load }: { load: "busy" | "ok" | "err" }) {
  const { t } = useI18n();
  const menu = useDiner((s) => s.data?.menu ?? null);
  const day = useDay();
  const itemOf = useDishItem(day.today, day.today);
  const featured = menu?.dishes.filter((d) => d.featured && d.online) ?? [];
  const all = { label: t("home.featured.all"), to: "menu" } as const;
  // The VAT line is a host drawn as off outside EU mode: the slot is drawn again when the EU parts come or go.
  const eu = useLaw().eu;
  if (load === "ok") return featured.length === 0 ? null : <Slot key={eu ? "eu" : "plain"} id="home.featured" props={{ items: featured.map(itemOf), all }} />;
  // Loading, or the menu could not be read: the page's own, under the same heading.
  return (
    <section className="jk-shell">
      <div className="jn-feat">
        <FeaturedHead title={t("home.featured")} sub={t("home.featured.sub")} all={all} />
        {load === "busy" && (
          <div className="jn-feat-loading" role="status" aria-busy="true" aria-label={t("home.loading")}>
            {[1, 2, 3].map((n) => (
              <div className="jn-feat-skel" key={n}>
                <div className="jn-skel jn-feat-skel-pic" />
                <div className="jn-feat-skel-body">
                  <div className="jn-skel jn-feat-skel-line" />
                  <div className="jn-skel jn-feat-skel-line-2" />
                </div>
              </div>
            ))}
          </div>
        )}
        {load === "err" && <LoadFailed />}
      </div>
    </section>
  );
}

export function LoadFailed() {
  const { t } = useI18n();
  return (
    <div className="jn-failed" role="alert">
      <Icon name="wifi-off" size={18} style={{ color: "var(--fg-subtle)" }} />
      <span className="jn-failed-words">{t("home.loadError")}</span>
      <button className="jn-gi jk-btn-sm jn-failed-retry" onClick={() => void loadDiner()}>
        <Icon name="rotate-cw" size={14} />
        {t("shell.retry")}
      </button>
    </div>
  );
}

function Sections() {
  const { t } = useI18n();
  const fmt = useFmt();
  const menu = useDiner((s) => s.data?.menu ?? null);
  if (menu === null) return null;
  const items: SlotInput<"home.categories">["items"] = menu.categories
    .map((c) => ({ category: c, count: menu.dishes.filter((d) => d.categoryId === c.id && d.online && d.available).length }))
    .filter((c) => c.count > 0)
    .map(({ category, count }) => ({ name: category.name, to: `menu:${String(category.id)}`, count: fmt.number(count), countLine: t("home.sectionCount", { count: fmt.number(count) }, count), hue: category.hue, icon: category.icon }));
  if (items.length === 0) return null;
  return <Slot id="home.categories" props={{ items }} />;
}

function ClosedHero({ day }: { day: DayFacts }) {
  const { t } = useI18n();
  const venue = useVenue();
  const fmt = useFmt();
  const next = day.nextOpen;
  const nextHours = day.nextHours;
  const opens = next !== null && nextHours !== null ? fmt.wall(next, nextHours.opens) : "";
  const tomorrow = next !== null && next === day.tomorrow;
  const nextWord = next === null ? "" : tomorrow ? t("home.dayTomorrow") : fmt.dayLong(next);
  /** A pre-order is offered only for tomorrow, and only while online orders are on. */
  const preorder = tomorrow && day.online;
  const noneBody = venue.phone === null ? t("home.closed.body.noneNoPhone") : t("home.closed.body.none", { phone: `\u2066${venue.phone}\u2069` });
  /** Tomorrow is closed too: say when the kitchen is back, and offer no pre-order. */
  const later = next !== null && !tomorrow ? t("home.closed.body.tomorrowToo", { day: nextWord, time: opens }) : null;

  let badge: string;
  let title: string;
  let body: string;
  if (day.state === "closedToday") {
    badge = t("home.closed.badge.today");
    const reason = day.hours.closure?.reason ?? null;
    title = reason === null ? t("home.closed.title.todayPlain") : t("home.closed.title.today", { reason });
    body = next === null ? noneBody : (later ?? t("home.closed.body.back", { day: nextWord, time: opens }) + (preorder ? ` ${t("home.closed.body.preorderToo")}` : ""));
  } else if (day.state === "noSlots" && day.stopped) {
    badge = t("home.closed.badge.paused");
    title = t("home.closed.title.paused");
    body = venue.phone === null ? t("home.closed.body.paused") : t("home.closed.body.pausedCall", { phone: `\u2066${venue.phone}\u2069` });
  } else if (day.state === "noSlots") {
    badge = t("home.closed.badge.noSlots");
    title = t("home.closed.title.noSlots");
    body =
      next === null
        ? noneBody
        : later !== null
          ? later
          : t("home.closed.body.noSlots", { minutes: fmt.number(day.notice), time: fmt.wall(day.today, day.lastPickupToday), day: nextWord, opens });
  } else {
    badge = t("home.closed.badge.tonight");
    title = t("home.closed.title.tonight");
    body = next === null ? noneBody : (later ?? t("home.closed.body.back", { day: nextWord, time: opens }) + (preorder ? ` ${t("home.closed.body.buildNow")}` : ""));
  }

  const hero: SlotInput<"home.hero"> = {
    open: false,
    eyebrow: badge,
    title,
    text: body,
    own: { title: false, text: false },
    first: preorder ? { label: t("home.closed.cta"), to: "preorder" } : null,
    second: { label: t("home.closed.orderAgain"), to: "orders" },
    badge: opens !== "" ? { label: t("home.badge.opens"), value: opens, phone: false } : null,
    facts: [],
    next:
      next !== null && nextHours !== null
        ? { label: tomorrow ? t("home.closed.tomorrow") : fmt.weekday(next), hours: t("home.hoursRange", { from: opens, to: fmt.wall(next, nextHours.closes) }), first: t("home.closed.firstPickup", { date: fmt.dayLong(next), time: fmt.wall(next, day.nextFirst ?? nextHours.opens) }) }
        : null,
    picture: pictureOf(venue.photos.closed),
  };
  return <Slot id="home.hero" props={hero} />;
}

function Hours({ day }: { day: DayFacts }) {
  const { t } = useI18n();
  const venue = useVenue();
  const fmt = useFmt();
  const hours = useDiner((s) => s.data?.hours) ?? NO_ROWS;
  const rows = useHoursRows(day);
  const name = (i: number) => fmt.weekday(addDays(A_MONDAY, i));
  return (
    <Slot
      id="home.hours"
      props={{ rows, intro: hoursIntro(hours, name, t), rule: t("hours.rule", { minutes: fmt.number(day.slotMinutes) }), phone: venue.phone, zone: fmt.otherZone ? t("hours.zone", { zone: fmt.zoneName }) : null }}
    />
  );
}

/** "Open every day." / "Open every day — later on Friday and Saturday." / nothing for an irregular week. */
function hoursIntro(hours: readonly Record<string, unknown>[], name: (i: number) => string, t: ReturnType<typeof useI18n>["t"]): string {
  const week = WEEKDAY_KEYS.map((w) => hours.find((h) => h["weekday"] === w));
  if (week.some((h) => h === undefined || h["open"] === false)) return "";
  const closes = week.map((h) => minutesOf(String(h?.["closes"] ?? "00:00")));
  const tally = new Map<number, number>();
  for (const c of closes) tally.set(c, (tally.get(c) ?? 0) + 1);
  const usual = [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
  const later = closes.map((c, i) => (c > usual ? i : -1)).filter((i) => i >= 0);
  if (later.length === 0) return t("hours.everyDay");
  if (later.length === 1) return t("hours.laterOn1", { day: name(later[0]!) });
  if (later.length === 2) return t("hours.laterOn2", { day1: name(later[0]!), day2: name(later[1]!) });
  return t("hours.everyDay");
}

function FindUs({ day }: { day: DayFacts }) {
  const { t } = useI18n();
  const venue = useVenue();
  const fmt = useFmt();
  const hours = useDiner((s) => s.data?.hours) ?? NO_ROWS;
  const allOpen = hours.length === 7 && hours.every((h) => h["open"] !== false && h["opens"] === hours[0]?.["opens"]);
  const openLine = allOpen ? t("findUs.everyDay", { time: fmt.wall(day.today, String(hours[0]?.["opens"])) }) : day.hours.open ? t("findUs.from", { time: fmt.wall(day.today, day.hours.opens) }) : null;
  return <Slot id="home.findus" props={{ directions: venue.directions, address: venue.address === "" ? null : venue.address, openLine, phone: venue.phone, picture: pictureOf(venue.photos.store) }} />;
}
