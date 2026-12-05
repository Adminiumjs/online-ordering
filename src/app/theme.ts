/**
 * THE OWNER'S THEME LAYER OVER THE CHOSEN SKIN, AS THE SETTINGS ROW KEEPS IT.
 *
 * Every part is a column of the kitchen's one settings row, empty until a
 * manager sets it in the kitchen's Skin pane (or on the dashboard's Kitchen
 * settings form), so a kitchen that never sets one shows its skin exactly as
 * it is:
 *
 *   accent, accent_dark,            each colour a light value and an optional
 *   accent_2, accent_2_dark,        dark one (`#rrggbb`), held to AA by the
 *   page_bg, page_bg_dark,          kit's `holdOwnerTheme` over the worn
 *   surface_bg, surface_bg_dark     skin before a diner sees it (`brand.ts`)
 *   heading_face, text_face         a face from the worn skin's own list
 *   shape                           square, soft or round
 *   home_sections                   the home page's six sections in the
 *                                   owner's order, a hidden one marked `-`:
 *                                   `hero,featured,strip,-sections,hours,findus`
 *   announcement_on                 false hides the line; empty shows it while
 *                                   it is written
 *   announcement_text               one line of the owner's plain text
 *   announcement_link(_label)       a page of the kitchen's by its route id
 *                                   (`menu`), or an `https:` or
 *                                   `mailto:` address, and its words
 *   footer_contact                  the footer's own lines, one a line, in
 *                                   place of the © line
 *   footer_links                    the kitchen's pages elsewhere, one a line:
 *                                   a network's name and its `https:` address
 *
 * Read here, the same way for a saved row and for a skin preview's unsaved
 * values (`preview.ts`), and written by the kitchen's pane through the same
 * checks: what cannot be read is what a diner never sees. An install a
 * release behind serves none of these columns: every reader below takes
 * a missing column as empty.
 *
 * Pure: the order page and the kitchen's screens both import it.
 */
import { checkTarget, isShape, parseHex, sectionOrder, type OwnerTheme, type Shape } from "@adminiumjs/skin-kit";
import type { PreviewShape } from "@adminiumjs/skin-kit/preview";

import { isFaceId, isSkinId } from "../diner/skins/looks.ts";

// ── the columns ─────────────────────────────────────────────────────────────

export const COLOURS = ["accent", "accent2", "bg", "surface"] as const;
export type Colour = (typeof COLOURS)[number];
export type Theme = "light" | "dark";

/** Each colour's two settings columns. */
export const COLOUR_COLUMNS: Readonly<Record<Colour, Readonly<Record<Theme, string>>>> = {
  accent: { light: "accent", dark: "accent_dark" },
  accent2: { light: "accent_2", dark: "accent_2_dark" },
  bg: { light: "page_bg", dark: "page_bg_dark" },
  surface: { light: "surface_bg", dark: "surface_bg_dark" },
};

/** Every column the theme layer reads, besides the skin (`skin`) and the line under the name (`tagline`). */
export const THEME_COLUMNS = [
  ...COLOURS.flatMap((c) => [COLOUR_COLUMNS[c].light, COLOUR_COLUMNS[c].dark]),
  "heading_face",
  "text_face",
  "shape",
  "home_sections",
  "announcement_on",
  "announcement_text",
  "announcement_link",
  "announcement_link_label",
  "footer_contact",
  "footer_links",
] as const;
export type ThemeColumn = (typeof THEME_COLUMNS)[number];

/** The columns this release adds to the settings row (the accent pair, the line under the name and the skin came before). */
export const NEW_THEME_COLUMNS = THEME_COLUMNS.filter((c) => c !== "accent" && c !== "accent_dark");

/** How long each word column may be: the manifest's `maxLength`, and the pane's. */
export const MAX = { tagline: 60, announcementText: 160, announcementLink: 300, announcementLabel: 40, contactLine: 80, contactLines: 4, link: 300, links: 6, sections: 120, contact: 400, linksColumn: 1000 } as const;

// ── reading a row ───────────────────────────────────────────────────────────

const words = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

/** A strict `#rrggbb` value as typed (`#abc` and no `#` are read too); null for anything else. */
export const hexOf = (v: unknown): string | null => (typeof v === "string" ? parseHex(v.trim()) : null);

/** The owner's theme as the kit reads it, from the settings row: each null where the skin decides. */
export function ownerThemeOf(settings: Readonly<Record<string, unknown>>): OwnerTheme {
  const c = (colour: Colour, theme: Theme) => hexOf(settings[COLOUR_COLUMNS[colour][theme]]);
  return {
    accent: c("accent", "light"),
    accentDark: c("accent", "dark"),
    accent2: c("accent2", "light"),
    accent2Dark: c("accent2", "dark"),
    bg: c("bg", "light"),
    bgDark: c("bg", "dark"),
    surface: c("surface", "light"),
    surfaceDark: c("surface", "dark"),
    headingFace: words(settings["heading_face"]),
    textFace: words(settings["text_face"]),
    shape: isShape(settings["shape"]) ? (settings["shape"] as Shape) : null,
  };
}

// ── the home page's sections ────────────────────────────────────────────────

/**
 * The home page's sections, in the kitchen's own order: the hero (open or closed), the strip of today, how pick-up
 * works and where the kitchen is, the featured dishes, the menu's sections, the week's hours and finding the kitchen.
 * While the kitchen is closed the page draws only the hero, the hours and finding it, in the owner's order.
 */
export const HOME_SECTIONS = ["hero", "strip", "featured", "sections", "hours", "findus"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export interface SectionRow {
  section: HomeSection;
  shown: boolean;
}

/** The sections as the owner set them: every one once, in their order, each shown or not (the kit's `sectionOrder`). */
export function sectionsOf(raw: unknown): SectionRow[] {
  const rows = (typeof raw === "string" ? raw : "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map((part) => (part.startsWith("-") ? { section: part.slice(1).trim(), shown: false } : { section: part, shown: true }));
  return sectionOrder(HOME_SECTIONS, rows);
}

/** The sections as the column keeps them; null while they are the kitchen's own order, all shown. */
export function sectionsText(rows: readonly SectionRow[]): string | null {
  const all = sectionOrder(HOME_SECTIONS, rows);
  const own = all.every((row, i) => row.shown && row.section === HOME_SECTIONS[i]);
  return own ? null : all.map((row) => `${row.shown ? "" : "-"}${row.section}`).join(",");
}

/** The sections a diner's home page draws, top to bottom. */
export const shownSections = (raw: unknown): HomeSection[] => sectionsOf(raw).flatMap((row) => (row.shown ? [row.section] : []));

// ── the announcement ────────────────────────────────────────────────────────

/**
 * The routes an owner's announcement may link to, besides an `https:` or `mailto:` address: the menu, the diner's
 * orders, large orders, and the home page's hours and finding the kitchen (left out while that section is hidden).
 * Never the gift card's balance: that is linked from the footer alone, while gift cards are taken.
 */
export const ANNOUNCEMENT_ROUTES = ["menu", "orders", "large", "hours", "find-us"] as const;

/** The announcement's link as typed: a route id of the list above, or an `https:` or `mailto:` address the kit checked. */
export function announcementTarget(raw: unknown): string | null {
  const typed = words(raw);
  if (typed === null) return null;
  return checkTarget(typed, { routes: (to) => (ANNOUNCEMENT_ROUTES as readonly string[]).includes(to) });
}

export interface Announcement {
  text: string;
  /** Its link, words and a checked target; null for none. */
  link: { label: string; to: string } | null;
}

/** The announcement a diner sees: null while it is switched off or unwritten. A link with no words, or one that fails its check, is left out. */
export function announcementOf(settings: Readonly<Record<string, unknown>>): Announcement | null {
  const on = settings["announcement_on"];
  if (on === false || on === 0 || on === "0" || on === "false") return null;
  const text = words(settings["announcement_text"])?.replace(/\s+/g, " ") ?? null;
  if (text === null) return null;
  const to = announcementTarget(settings["announcement_link"]);
  const label = words(settings["announcement_link_label"])?.replace(/\s+/g, " ") ?? null;
  return { text, link: to === null || label === null ? null : { label, to } };
}

// ── the footer's own lines ──────────────────────────────────────────────────

/** The networks a footer link may name, each an `https:` address. */
export const NETWORKS = ["Instagram", "Facebook", "Pinterest", "LinkedIn", "Mastodon"] as const;
export type Network = (typeof NETWORKS)[number];
export const isNetwork = (v: unknown): v is Network => typeof v === "string" && (NETWORKS as readonly string[]).includes(v);

/** The footer's contact lines: plain words, one a line, at most four. */
export function contactLinesOf(raw: unknown): string[] {
  return (typeof raw === "string" ? raw : "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "")
    .slice(0, MAX.contactLines);
}

export interface FooterLink {
  network: Network;
  /** The address as the kit checked it: `https:` only. */
  to: string;
}

/** One footer link's address, checked: an `https:` one, as the browser writes it; null for anything else. */
export function socialTarget(raw: unknown): string | null {
  const typed = words(raw);
  if (typed === null) return null;
  const to = checkTarget(typed, { routes: [] });
  return to !== null && to.startsWith("https:") ? to : null;
}

/** The footer's links, as typed: one a line, the network's name, a space, the address. */
export function footerLinksTyped(raw: unknown): { network: string; url: string }[] {
  return (typeof raw === "string" ? raw : "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => {
      const at = line.search(/\s/);
      return at === -1 ? { network: "", url: line } : { network: line.slice(0, at), url: line.slice(at).trim() };
    });
}

/** The footer's links a diner sees: a known network and a checked `https:` address each, at most six; any other line is left out. */
export function footerLinksOf(raw: unknown): FooterLink[] {
  return footerLinksTyped(raw)
    .flatMap(({ network, url }) => {
      const to = socialTarget(url);
      return isNetwork(network) && to !== null ? [{ network, to }] : [];
    })
    .slice(0, MAX.links);
}

/** The footer's links as the column keeps them. */
export const footerLinksText = (links: readonly { network: string; url: string }[]): string | null => {
  const lines = links.filter((l) => l.url.trim() !== "").map((l) => `${l.network} ${l.url.trim()}`);
  return lines.length === 0 ? null : lines.join("\n");
};

// ── the skin preview ────────────────────────────────────────────────────────

/** Plain words within a length, or empty. */
const wordsUpTo = (max: number) => (v: string | boolean | null) => v === null || (typeof v === "string" && v.length <= max);

/**
 * What a skin preview may carry from the kitchen's Skin pane to an order page tab it opened (the kit's handshake,
 * `@adminiumjs/skin-kit/preview`), and each column's check: the same the page reads a saved row with, so a preview
 * can show nothing a saved skin could not. A column that fails is left as saved.
 */
export const PREVIEW_SHAPE: PreviewShape = {
  prefix: "ordering-skin-preview",
  columns: {
    skin: (v) => v === null || isSkinId(v),
    tagline: wordsUpTo(MAX.tagline),
    ...Object.fromEntries(COLOURS.flatMap((c) => [COLOUR_COLUMNS[c].light, COLOUR_COLUMNS[c].dark]).map((column) => [column, (v: string | boolean | null) => v === null || hexOf(v) !== null])),
    heading_face: (v) => v === null || isFaceId(v),
    text_face: (v) => v === null || isFaceId(v),
    shape: (v) => v === null || isShape(v),
    home_sections: (v) => v === null || (typeof v === "string" && v.length <= MAX.sections && /^[-a-z, ]*$/.test(v)),
    announcement_on: (v) => v === null || typeof v === "boolean",
    announcement_text: wordsUpTo(MAX.announcementText),
    announcement_link: (v) => v === null || (typeof v === "string" && v.length <= MAX.announcementLink && announcementTarget(v) !== null),
    announcement_link_label: wordsUpTo(MAX.announcementLabel),
    footer_contact: wordsUpTo(MAX.contact),
    footer_links: wordsUpTo(MAX.linksColumn),
  },
};

/** The columns a preview carries: the skin, the line under the name and the theme layer's. */
export const PREVIEW_COLUMNS = Object.keys(PREVIEW_SHAPE.columns);
