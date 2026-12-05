/**
 * THE SLOTS' PROPS, MADE FROM WHAT THE PAGE ALREADY READS.
 *
 * Each hook turns the kitchen's settings, its week, its menu and the page's
 * state into the props one slot is given (`props.ts`): words already in the
 * diner's language, figures already formatted, links as route ids. A look sees
 * these and nothing else.
 */
import { useFmt, useVenue } from "../../app/venue.ts";
import { useI18n } from "../../i18n/index.tsx";
import { weekRows } from "../../lib/day.ts";
import type { Dish } from "../../lib/menu.ts";
import { addDays, WEEKDAY_KEYS, weekdayOf, type Day } from "../../lib/venueTime.ts";
import type { Row } from "../../data/wire.ts";
import { useDiner } from "../../state/diner.ts";
import { pageName, useLegal, writtenPages } from "../../state/legal.ts";
import { needsBuilding, useDishTags, usePortions, usePriceLabel, useSoldOutWords } from "../dish.tsx";
import type { DayFacts } from "../useDay.ts";
import type { Brand, DishItem, HoursRow, Image, Link, SlotInput } from "./props.ts";
import { pageRoute, type RouteId } from "./routes.ts";
import { useOwnerPages } from "../OwnerPage.tsx";
import { useBehindGate } from "../Gate.tsx";

const NO_ROWS: readonly Row[] = [];

/** A Monday, to name the weekdays in the reader's language. */
export const A_MONDAY: Day = "2026-07-27";

/** A photo setting as a picture prop: decorative (the words beside it say what it shows). */
export const pictureOf = (url: string | null): Image => (url === null ? null : { url, alt: "" });

/** The kitchen as its chrome shows it. */
export function useBrand(): Brand {
  const venue = useVenue();
  // No logo yet: Adminium serves at most four pictures on the settings row, and the kitchen's four photos take them.
  return { name: venue.name, logo: null, tagline: venue.tagline };
}

/** The week's hours, a row per run of days with the same hours, today marked (and closed for its reason, when it is). */
export function useHoursRows(day: DayFacts): HoursRow[] {
  const { t } = useI18n();
  const fmt = useFmt();
  const hours = useDiner((s) => s.data?.hours) ?? NO_ROWS;
  const name = (i: number) => fmt.weekday(addDays(A_MONDAY, i));
  const todayIndex = WEEKDAY_KEYS.indexOf(weekdayOf(day.today));
  return weekRows(hours).map((r) => {
    const today = todayIndex >= r.from && todayIndex <= r.to;
    const closure = today ? day.hours.closure : null;
    const days = r.from === r.to ? name(r.from) : t("hours.range", { from: name(r.from), to: name(r.to) });
    const value =
      closure !== null
        ? closure.reason === null
          ? t("home.closed")
          : t("hours.closedFor", { reason: closure.reason })
        : r.open
          ? t("home.hoursRange", { from: fmt.wall(day.today, r.opens), to: fmt.wall(day.today, r.closes) })
          : t("home.closed");
    return { days, hours: value, figure: closure === null, today };
  });
}

/**
 * The owner's one line above the header (contract 1.2), or null while none is set. A link to a home page section the
 * owner hid is left out: it would scroll to nothing.
 */
export function useAnnouncement(): SlotInput<"announcement"> | null {
  const venue = useVenue();
  const behind = useBehindGate();
  const a = venue.announcement;
  // Behind a customer surface's gate the owner's line says nothing the gate keeps shut.
  if (a === null || behind) return null;
  const hidden = (a.link?.to === "hours" && !venue.sections.includes("hours")) || (a.link?.to === "find-us" && !venue.sections.includes("findus"));
  return { text: a.text, link: hidden ? null : a.link };
}

/**
 * The footer: the kitchen's name and words, its two columns of links (a home page section the owner hid left out; the
 * kitchen's pages after its own places; none behind a customer surface's gate), the © line, the legal pages' links, and the owner's own lines and links
 * elsewhere (contract 1.2).
 */
export function useFooter(day: DayFacts): SlotInput<"footer"> {
  const { t, locale } = useI18n();
  const legal = useLegal((s) => s.legal);
  const venue = useVenue();
  const fmt = useFmt();
  const brand = useBrand();
  const offers = useDiner((d) => d.data?.offers === true);
  const hours = useHoursRows(day);
  const pages = useOwnerPages();
  // Behind a customer surface's gate the footer links nothing the gate keeps shut (the legal band stays).
  const behind = useBehindGate();
  const link = (label: string, to: RouteId): Link => ({ label, to });
  return {
    brand,
    about: venue.about,
    order: behind ? [] : [
      link(t("shell.footer.menu"), "menu"),
      link(t("shell.footer.cart"), "cart"),
      link(t("shell.nav.orders"), "orders"),
      link(t("shell.nav.track"), "track"),
      // Only where gift cards are taken.
      ...(offers ? [link(t("card.title"), "gift-card")] : []),
    ],
    kitchen: behind ? [] : [
      ...(venue.sections.includes("hours") ? [link(t("shell.nav.hours"), "hours")] : []),
      ...(venue.sections.includes("findus") ? [link(t("shell.nav.findUs"), "find-us")] : []),
      link(t("shell.nav.large"), "large"),
      ...pages.map((p) => link(p.title, pageRoute(p.address))),
    ],
    hours,
    line: t("shell.footer.copyright", { year: fmt.year(day.now), name: venue.name }),
    // The legal pages the kitchen has written, as the band after the footer links them (read-only for a skin).
    legal: writtenPages(legal).map((page) => link(pageName(page, locale), page)),
    lines: venue.contact,
    social: venue.social.map((l) => ({ label: l.network, to: l.to })),
  };
}

/** A dish as its card shows it, on the day the diner is ordering for. */
export function useDishItem(day: Day, today: Day): (dish: Dish) => DishItem {
  const { t } = useI18n();
  const portions = usePortions(day);
  const price = usePriceLabel();
  const tagsOf = useDishTags();
  const soldWords = useSoldOutWords();
  return (dish) => {
    const p = portions(dish);
    const label = price(dish);
    const row = tagsOf(dish, p.soldOut ? null : p.left, day, today);
    return {
      name: dish.name,
      to: `dish:${String(dish.id)}`,
      price: label,
      desc: dish.description,
      hue: dish.hue,
      icon: dish.icon,
      photo: pictureOf(dish.image),
      tags: row.tags,
      left: row.left,
      soldOut: p.soldOut ? soldWords(day, today) : null,
      build: needsBuilding(dish),
      // The kitchen's own mark (a look's "Popular" sticker draws only on one); false where the door does not serve it.
      popular: dish.popular,
      aria: p.soldOut ? t("dish.ariaSoldOut", { name: dish.name }) : t("dish.aria", { name: dish.name, price: label }),
    };
  };
}
