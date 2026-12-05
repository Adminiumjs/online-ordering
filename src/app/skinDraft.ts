/**
 * THE SKIN PANE'S DRAFT: the kitchen's skin, the line under its name and the
 * owner's theme over the skin, as the kitchen's Skin pane edits them, read
 * from the settings row and turned back into what "Make it live" writes and
 * what Preview hands an order page tab. Pure, so it is tested without
 * drawing.
 *
 * Nothing here decides how the order page draws: it reads what is saved
 * through the theme layer (`theme.ts`, `brand.ts`), which holds
 * every colour and checks every face and link again. What the pane refuses to
 * save is what could not be shown at all: a colour that is no hex value, an
 * announcement link the page would not draw or that has no words, a footer
 * link that is no `https:` address. EVERY FIELD MARKS THE PANE CHANGED, and
 * any field that can't be saved keeps "Make it live" off with the bar naming
 * it.
 *
 * An install a release behind has none of these columns (a server hands every
 * install the newest page): the pane edits only the columns the row has, and
 * writes only those.
 */
import { allowedFace, isShape, type OwnerTheme } from "@adminiumjs/skin-kit";
import type { PreviewValues } from "@adminiumjs/skin-kit/preview";

import {
  announcementTarget,
  COLOUR_COLUMNS,
  COLOURS,
  contactLinesOf,
  footerLinksText,
  footerLinksTyped,
  hexOf,
  isNetwork,
  MAX,
  NETWORKS,
  ownerThemeOf,
  sectionsOf,
  sectionsText,
  socialTarget,
  THEME_COLUMNS,
  type Colour,
  type SectionRow,
  type Theme,
} from "./theme.ts";
import { FACE_CATALOGUE, isSkinId, LOOKS, type SkinId } from "../diner/skins/looks.ts";

export interface SkinDraft {
  skin: SkinId;
  /** The line under the kitchen's name. */
  tagline: string;
  colours: Record<Colour, Record<Theme, string>>;
  /** A face's id, or "" for the skin's own. */
  headingFace: string;
  textFace: string;
  /** A shape, or "" for the skin's own corners. */
  shape: string;
  sections: SectionRow[];
  annOn: boolean;
  annText: string;
  /** "" no link, a route id of the kitchen's (`menu`), or "address" for an address typed below. */
  annLinkKind: string;
  annAddress: string;
  annLabel: string;
  contact: string[];
  links: { network: string; url: string }[];
}

const words = (v: unknown): string => (typeof v === "string" ? v : "");
const flag = (v: unknown, otherwise: boolean) => (v === null || v === undefined ? otherwise : v === true || v === 1 || v === "1" || v === "true");

/** The announcement's link as the pane shows it: one of the kitchen's pages, or an address. */
function linkParts(raw: unknown): { kind: string; address: string } {
  const typed = words(raw).trim();
  if (typed === "") return { kind: "", address: "" };
  if (/^[a-z-]+$/.test(typed) && announcementTarget(typed) === typed) return { kind: typed, address: "" };
  return { kind: "address", address: typed };
}

/** The draft as saved. */
export function draftOf(settings: Readonly<Record<string, unknown>>): SkinDraft {
  const colours = Object.fromEntries(COLOURS.map((c) => [c, { light: words(settings[COLOUR_COLUMNS[c].light]), dark: words(settings[COLOUR_COLUMNS[c].dark]) }])) as SkinDraft["colours"];
  const link = linkParts(settings["announcement_link"]);
  return {
    skin: isSkinId(settings["skin"]) ? settings["skin"] : "kitchen",
    tagline: words(settings["tagline"]),
    colours,
    headingFace: words(settings["heading_face"]),
    textFace: words(settings["text_face"]),
    shape: isShape(settings["shape"]) ? (settings["shape"] as string) : "",
    sections: sectionsOf(settings["home_sections"]),
    annOn: flag(settings["announcement_on"], true),
    annText: words(settings["announcement_text"]),
    annLinkKind: link.kind,
    annAddress: link.address,
    annLabel: words(settings["announcement_link_label"]),
    contact: contactLinesOf(settings["footer_contact"]),
    links: footerLinksTyped(settings["footer_links"]).slice(0, MAX.links),
  };
}

/** What the install's settings row can take: the columns it has (an install a release behind has none of these). */
export function takes(settings: Readonly<Record<string, unknown>>): ReadonlySet<string> {
  return new Set(["skin", "tagline", ...THEME_COLUMNS].filter((column) => Object.hasOwn(settings, column)));
}

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

/** The announcement's link as the column keeps it. */
export const annLinkOf = (d: SkinDraft): string | null => (d.annLinkKind === "" ? null : d.annLinkKind === "address" ? orNull(d.annAddress) : d.annLinkKind);

/** Every column the draft writes, as it would be saved. */
export function columnsOf(d: SkinDraft): Record<string, string | boolean | null> {
  const out: Record<string, string | boolean | null> = { skin: d.skin === "kitchen" ? null : d.skin, tagline: orNull(d.tagline.replace(/\s+/g, " ")) };
  for (const colour of COLOURS) for (const theme of ["light", "dark"] as const) out[COLOUR_COLUMNS[colour][theme]] = hexOf(d.colours[colour][theme]);
  out["heading_face"] = allowedFace(LOOKS[d.skin].faces, "heading", d.headingFace, FACE_CATALOGUE);
  out["text_face"] = allowedFace(LOOKS[d.skin].faces, "text", d.textFace, FACE_CATALOGUE);
  out["shape"] = isShape(d.shape) ? d.shape : null;
  out["home_sections"] = sectionsText(d.sections);
  out["announcement_on"] = d.annOn ? null : false;
  out["announcement_text"] = orNull(d.annText.replace(/\s+/g, " "));
  out["announcement_link"] = annLinkOf(d);
  out["announcement_link_label"] = annLinkOf(d) === null ? null : orNull(d.annLabel.replace(/\s+/g, " "));
  const contact = d.contact.map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line !== "");
  out["footer_contact"] = contact.length === 0 ? null : contact.join("\n");
  out["footer_links"] = footerLinksText(d.links);
  return out;
}

/** The parts of the pane the bar counts as one change each. */
export const PARTS = ["skin", "tagline", "colours", "faces", "shape", "sections", "announcement", "footer"] as const;
export type Part = (typeof PARTS)[number];

function partOf(d: SkinDraft, part: Part): unknown {
  switch (part) {
    case "skin":
      return d.skin;
    case "tagline":
      return d.tagline;
    case "colours":
      return d.colours;
    case "faces":
      return [d.headingFace, d.textFace];
    case "shape":
      return d.shape;
    case "sections":
      return d.sections;
    case "announcement":
      return [d.annOn, d.annText, d.annLinkKind, d.annAddress, d.annLabel];
    case "footer":
      return [d.contact, d.links];
  }
}

/** The parts the owner changed: any field typed in, even one that can't be saved yet. */
export function changedParts(draft: SkinDraft, saved: SkinDraft): Part[] {
  return PARTS.filter((part) => JSON.stringify(partOf(draft, part)) !== JSON.stringify(partOf(saved, part)));
}

/** What cannot be saved as it stands, each field once (the line under the name is plain words, always savable). */
export interface Problems {
  colours: { colour: Colour; theme: Theme }[];
  /** The announcement's address is typed but would not be drawn. */
  annAddress: boolean;
  /** A link is chosen but has no words. */
  annLabel: boolean;
  /** The footer links (by place) whose address is no `https:` one, or whose network is none of the list. */
  links: number[];
}

export function problemsOf(d: SkinDraft): Problems {
  const colours = COLOURS.flatMap((colour) => (["light", "dark"] as const).filter((theme) => d.colours[colour][theme].trim() !== "" && hexOf(d.colours[colour][theme]) === null).map((theme) => ({ colour, theme })));
  const annAddress = d.annLinkKind === "address" && d.annAddress.trim() !== "" && (announcementTarget(d.annAddress) === null || !/^(https|mailto):/i.test(d.annAddress.trim()));
  const annLabel = annLinkOf(d) !== null && !annAddress && d.annLabel.trim() === "";
  const links = d.links.flatMap((link, i) => (link.url.trim() === "" ? [] : socialTarget(link.url) === null || !isNetwork(link.network) ? [i] : []));
  return { colours, annAddress, annLabel, links };
}

export const hasProblems = (p: Problems) => p.colours.length > 0 || p.annAddress || p.annLabel || p.links.length > 0;

/** What "Make it live" writes: the columns that changed, only those the install's row has. */
export function saveOf(d: SkinDraft, saved: SkinDraft, columns: ReadonlySet<string>): Record<string, string | boolean | null> {
  const now = columnsOf(d);
  const was = columnsOf(saved);
  return Object.fromEntries(Object.entries(now).filter(([k, v]) => columns.has(k) && was[k] !== v));
}

/** What Preview hands the order page tab: every column the install has, as the draft stands. */
export function previewOf(d: SkinDraft, columns: ReadonlySet<string>): PreviewValues {
  const all = columnsOf(d);
  return { settings: Object.fromEntries(Object.entries(all).filter(([k]) => columns.has(k))), lists: {} };
}

/** The owner's theme as the kit reads it, from the draft: what the thumbnails and "Shown as" are worked out from. */
export function ownerOf(d: SkinDraft): OwnerTheme {
  return ownerThemeOf(columnsOf(d));
}

/** A draft moved to another skin: a face that skin does not offer goes back to its own. */
export function withSkin(d: SkinDraft, skin: SkinId): SkinDraft {
  const keep = (use: "heading" | "text", face: string) => allowedFace(LOOKS[skin].faces, use, face, FACE_CATALOGUE) ?? "";
  return { ...d, skin, headingFace: keep("heading", d.headingFace), textFace: keep("text", d.textFace) };
}

export { NETWORKS };
