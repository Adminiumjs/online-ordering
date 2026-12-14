/**
 * The order page's side of the reviews module: its words, the home page's block, the full reviews page (`/reviews`)
 * and the review e-mail's page (`/review#<code>`).
 *
 * The module is the same in every app (`../reviews-module/`); what is the kitchen's is here: the words (written out
 * key by key, so the word files know where each is shown), and the kitchen's switch: `reviews_public` off, no review
 * shows anywhere on the order page, and the review page promises the review stays with the kitchen; on, it promises
 * what the kitchen's mode does (`reviews_publish`: read first, or on the page now), and the thanks say what Adminium
 * did with it. One kitchen, so no "thing" filter: its reviews are the app's (the home block reads the app's totals,
 * and a key that can't read them answers 404: no block).
 */
import { useCallback, useMemo } from "react";

import { useVenue } from "../app/venue.ts";
import { sources } from "../data/sources.ts";
import { ApiError } from "../data/wire.ts";
import { useI18n } from "../i18n/index.tsx";
import type { MessageKey } from "../i18n/messages/index.ts";
import { promiseOf, ReviewForm, reviewLinkFromHash, ReviewsBlock, ReviewsPage, type RvKey, type RvSent, type RvWords } from "../reviews-module/index.ts";
import "../reviews-module/reviews.css";
import { goDiner } from "../state/ui.ts";

/** Each of the module's words, by the order page's key for it. */
export const RV_WORDS: Record<RvKey, MessageKey> = {
  "block.title": "rv.block.title",
  "block.count": "rv.block.count",
  "block.seeAll": "rv.block.seeAll",
  "stars.label": "rv.stars.label",
  "stars.count": "rv.stars.count",
  "page.title": "rv.page.title",
  "page.stars": "rv.page.stars",
  "page.allStars": "rv.page.allStars",
  "page.thing": "rv.page.thing",
  "page.allThings": "rv.page.allThings",
  "page.noMatch": "rv.page.noMatch",
  "page.newer": "rv.page.newer",
  "page.older": "rv.page.older",
  "page.pages": "rv.page.pages",
  "page.pageN": "rv.page.pageN",
  "page.shown": "rv.page.shown",
  "page.takenDown": "rv.page.takenDown",
  "card.reply": "rv.card.reply",
  "form.title": "rv.form.title",
  "form.rating": "rv.form.rating",
  "form.star": "rv.form.star",
  "form.errStars": "rv.form.errStars",
  "form.titleLabel": "rv.form.titleLabel",
  "form.body": "rv.form.body",
  "form.errAddress": "rv.form.errAddress",
  "form.sentAs": "rv.form.sentAs",
  "form.promisePrivate": "rv.form.promisePrivate",
  "form.promiseChecked": "rv.form.promiseChecked",
  "form.promiseNow": "rv.form.promiseNow",
  "form.mayShow": "rv.form.mayShow",
  "form.notTicked": "rv.form.notTicked",
  "form.nameLegend": "rv.form.nameLegend",
  "form.send": "rv.form.send",
  "form.failed": "rv.form.failed",
  "form.takeDown": "rv.form.takeDown",
  "thanks.title": "rv.thanks.title",
  "thanks.published": "rv.thanks.published",
  "thanks.waiting": "rv.thanks.waiting",
  "thanks.elsewhere": "rv.thanks.elsewhere",
  "thanks.back": "rv.thanks.back",
  "already.title": "rv.already.title",
  "expired.title": "rv.expired.title",
  loading: "rv.loading",
};

function useRvWords(): RvWords {
  const { t } = useI18n();
  return useCallback<RvWords>((key, vars, count) => t(RV_WORDS[key], vars as Record<string, string | number> | undefined, count), [t]);
}

/** A link of the module's inside the order page: its own navigation takes the click. */
const goTo = (href: string) => goDiner(new URL(href, window.location.href).pathname.endsWith("/reviews") ? "reviews" : "home");

/** The order page's door, the same one for every screen. */
const useSource = () => useMemo(() => sources().diner.reviewSource(), []);

/** The home page's reviews: nothing until the kitchen has a published one, nothing while it shows none. */
export function HomeReviews() {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const venue = useVenue();
  const source = useSource();
  if (!venue.reviewsPublic) return null;
  // In the page's own width, as every home section is: the block sits outside the looks' slots, so no look gives it one.
  return (
    <div className="jk-shell jn-reviews">
      <ReviewsBlock source={source} about={null} words={words} locale={locale} howChecked={t("rv.note")} fallbackName={t("rv.aDiner")} business={venue.name} allHref="reviews" go={goTo} />
    </div>
  );
}

/** `/reviews`: every published review of the kitchen. */
export function ReviewsScreen() {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const venue = useVenue();
  const source = useSource();
  return <div className="jn-view jk-shell jn-reviews">{venue.reviewsPublic ? <ReviewsPage source={source} words={words} locale={locale} things={[]} howChecked={t("rv.note")} fallbackName={t("rv.aDiner")} business={venue.name} /> : null}</div>;
}

/** `/review#<code>&star=4`: the review e-mail's link. Nothing is saved until the review is sent (mail scanners follow links). */
export function ReviewLinkScreen() {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const venue = useVenue();
  const { token, star } = useMemo(() => reviewLinkFromHash(typeof window === "undefined" ? "" : window.location.hash), []);
  const load = useCallback(async () => (token === null ? null : sources().diner.readReviewLink(token)), [token]);
  const send = useCallback(
    async (review: RvSent) => {
      if (token === null) throw new Error("no link");
      try {
        return await sources().diner.sendReviewLink(token, review);
      } catch (error) {
        // The module reads a refusal by its code (an address in the words: `PUBLIC_WRITE_REJECTED`).
        throw error instanceof ApiError ? Object.assign(new Error(error.message), { code: error.code }) : error;
      }
    },
    [token],
  );
  return (
    <ReviewForm
      load={load}
      send={send}
      words={words}
      promise={promiseOf(venue.reviewsPublic, venue.reviewsMode)}
      locale={locale}
      fallbackName={t("rv.aDiner")}
      contactEmail={venue.email}
      elsewhere={venue.reviewLink}
      homeHref="./"
      go={() => goDiner("home")}
      chosen={star}
    />
  );
}
