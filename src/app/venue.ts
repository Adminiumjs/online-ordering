/**
 * The kitchen's own facts and the page's formatter, for any screen: its name,
 * its words, its address, its phone, its photos — all its settings, read from
 * Adminium — and times, days and amounts in the reader's language on the
 * kitchen's clock.
 */
import type { OwnerTheme } from "@adminiumjs/skin-kit";

import { useI18n } from "../i18n/index.tsx";
import { sources } from "../data/sources.ts";
import { formatter, type Formatter } from "../lib/format.ts";
import { useDiner } from "../state/diner.ts";
import { servedLook } from "../diner/skins/served.ts";
import { previewed, usePreview } from "./preview.ts";
import { announcementOf, contactLinesOf, footerLinksOf, ownerThemeOf, shownSections, type Announcement, type FooterLink, type HomeSection } from "./theme.ts";

export interface Venue {
  name: string;
  headline: string | null;
  intro: string | null;
  about: string | null;
  /** The address's first part ("112 Junction Ave") and the rest ("Riverside"). */
  street: string;
  town: string;
  address: string;
  area: string | null;
  directions: string | null;
  phone: string | null;
  photos: { hero: string | null; street: string | null; closed: string | null; store: string | null };
  /**
   * The kitchen's own look (`brand.ts`), each null where the page keeps its own: the line under its name, its accent
   * (#rrggbb, or anything typed: the hold ignores what is no colour) in light and dark. An install that serves none of
   * them (one from before) reads as the page's own.
   */
  tagline: string | null;
  accent: string | null;
  accentDark: string | null;
  /** The built-in skin the kitchen chose (`../diner/skins/`), as served; null for the kitchen's own (or an install that serves none). */
  skin: string | null;
  /**
   * The owner's theme over the skin (`theme.ts`; held by `brand.ts`), the home page's sections in the owner's order
   * (the hidden ones left out), the announcement, and the footer's own lines and links elsewhere. An install that
   * serves none of them reads as the skin's own: every colour, face and corner the skin's, every section in its place,
   * no announcement, the © line.
   */
  theme: OwnerTheme;
  sections: HomeSection[];
  announcement: Announcement | null;
  contact: string[];
  social: FooterLink[];
  taxRate: number;
  /** A paid order cancelled in time is refunded by itself (the kitchen's switch; on when it is not said). */
  autoRefund: boolean;
  /**
   * Review requests: whether the kitchen e-mails one after a pickup (`reviews_on`: the checkout's notice line and its
   * box show with it), whether its reviews show on the order page (`reviews_public`; an install that serves no switch
   * shows them), where a diner writes to say no (`email`), and its page on a review site (`review_link`).
   */
  reviewsOn: boolean;
  reviewsPublic: boolean;
  /** How a new review goes out (`reviews_publish`): what the review page promises. Unread, "check each first". */
  reviewsMode: string | null;
  email: string | null;
  reviewLink: string | null;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);

export function venueOf(settings: Record<string, unknown> | null | undefined): Venue {
  const s = settings ?? {};
  const address = text(s["address"]) ?? "";
  const comma = address.indexOf(",");
  return {
    name: text(s["venue_name"]) ?? "",
    headline: text(s["headline"]),
    intro: text(s["intro"]),
    about: text(s["about"]),
    street: comma < 0 ? address : address.slice(0, comma).trim(),
    town: comma < 0 ? "" : address.slice(comma + 1).trim(),
    address,
    area: text(s["area"]),
    directions: text(s["directions"]),
    phone: text(s["phone"]),
    photos: { hero: text(s["photo_hero"]), street: text(s["photo_street"]), closed: text(s["photo_closed"]), store: text(s["photo_store"]) },
    tagline: text(s["tagline"]),
    accent: text(s["accent"]),
    accentDark: text(s["accent_dark"]),
    skin: text(s["skin"]),
    theme: ownerThemeOf(s),
    sections: shownSections(s["home_sections"]),
    announcement: announcementOf(s),
    contact: contactLinesOf(s["footer_contact"]),
    social: footerLinksOf(s["footer_links"]),
    taxRate: Number(s["tax_rate"] ?? 0),
    autoRefund: s["auto_refund"] !== false && s["auto_refund"] !== 0,
    reviewsOn: s["reviews_on"] === true || s["reviews_on"] === 1,
    reviewsPublic: s["reviews_public"] !== false && s["reviews_public"] !== 0,
    reviewsMode: text(s["reviews_publish"]),
    email: text(s["email"]),
    reviewLink: text(s["review_link"]),
  };
}

/**
 * The kitchen as the order page draws it now: its saved settings, or a skin preview's unsaved values over them. A
 * served config's built-in skin (a preview or throwaway server's, `servedLook`) stands in for the saved choice for this
 * page load; a preview tab's unsaved skin still wins over it.
 */
export function useVenue(): Venue {
  const stored = useDiner((s) => s.data?.settings);
  const preview = usePreview();
  const look = servedLook();
  const settings = look === null ? stored : { ...stored, skin: look };
  return venueOf(preview === null ? settings : previewed(settings ?? {}, preview));
}

/** The formatter for the page's language, on the kitchen's clock and in its money. */
export function useFmt(): Formatter {
  const { locale } = useI18n();
  const data = useDiner((s) => s.data);
  const src = sources();
  return formatter(locale, data?.zone ?? src.zone, data?.currency ?? src.currency);
}
