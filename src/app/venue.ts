/**
 * The kitchen's own facts and the page's formatter, for any screen: its name,
 * its words, its address, its phone, its photos — all its settings, read from
 * Adminium — and times, days and amounts in the reader's language on the
 * kitchen's clock.
 */
import { useI18n } from "../i18n/index.tsx";
import { sources } from "../data/sources.ts";
import { formatter, type Formatter } from "../lib/format.ts";
import { useDiner } from "../state/diner.ts";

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
  taxRate: number;
  /** A paid order cancelled in time is refunded by itself (the kitchen's switch; on when it is not said). */
  autoRefund: boolean;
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
    taxRate: Number(s["tax_rate"] ?? 0),
    autoRefund: s["auto_refund"] !== false && s["auto_refund"] !== 0,
  };
}

export function useVenue(): Venue {
  const settings = useDiner((s) => s.data?.settings);
  return venueOf(settings);
}

/** The formatter for the page's language, on the kitchen's clock and in its money. */
export function useFmt(): Formatter {
  const { locale } = useI18n();
  const data = useDiner((s) => s.data);
  const src = sources();
  return formatter(locale, data?.zone ?? src.zone, data?.currency ?? src.currency);
}
