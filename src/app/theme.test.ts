/**
 * The owner's theme layer as the settings row keeps it: read the same way for a
 * saved row, a preview's values and a row a release behind (no column at all).
 */
import { describe, expect, it } from "vitest";

import { buildManifest } from "../manifest/build.ts";
import { SETTINGS_SELECT } from "../manifest/public.ts";
import { announcementOf, announcementTarget, contactLinesOf, footerLinksOf, footerLinksText, HOME_SECTIONS, NEW_THEME_COLUMNS, ownerThemeOf, sectionsOf, sectionsText, shownSections, socialTarget, THEME_COLUMNS } from "./theme.ts";

describe("the theme layer's columns", () => {
  it("are settings columns, every one empty by default and served to the order page", () => {
    const manifest = buildManifest() as { requiredSchema: { tables: { ref: string; columns: { ref: string; nullable?: boolean; default?: unknown; label?: Record<string, string> }[] }[] } };
    const settings = manifest.requiredSchema.tables.find((t) => t.ref === "settings")!.columns;
    for (const column of THEME_COLUMNS) {
      const col = settings.find((c) => c.ref === column);
      expect(col, column).toBeDefined();
      expect([col!.nullable, col!.default], column).toEqual([true, undefined]);
      // Readable in all eight languages.
      expect(Object.keys(col!.label ?? {}).sort(), column).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
      expect(SETTINGS_SELECT, column).toContain(column);
    }
    expect(NEW_THEME_COLUMNS).not.toContain("accent");
  });
});

describe("a row a release behind", () => {
  it("reads as no theme at all", () => {
    expect(Object.values(ownerThemeOf({})).every((v) => v === null)).toBe(true);
    expect(shownSections(undefined)).toEqual([...HOME_SECTIONS]);
    expect(announcementOf({})).toBeNull();
    expect([contactLinesOf(undefined), footerLinksOf(undefined)]).toEqual([[], []]);
  });
});

describe("the home page's sections", () => {
  it("are every section once, in the owner's order, the rest after in the kitchen's", () => {
    expect(sectionsOf("featured,-strip,hero")).toEqual([
      { section: "featured", shown: true },
      { section: "strip", shown: false },
      { section: "hero", shown: true },
      { section: "sections", shown: true },
      { section: "hours", shown: true },
      { section: "findus", shown: true },
    ]);
    expect(shownSections("featured,-strip,hero")).toEqual(["featured", "hero", "sections", "hours", "findus"]);
    // Junk, repeats and unknown sections are left out.
    expect(shownSections(" hero , hero, -nope, <b>, -findus,,")).toEqual(["hero", "strip", "featured", "sections", "hours"]);
  });

  it("are kept as a short line, or nothing while they are the kitchen's own", () => {
    expect(sectionsText(sectionsOf(""))).toBeNull();
    expect(sectionsText(sectionsOf("hero,strip,featured,sections,hours,findus"))).toBeNull();
    expect(sectionsText(sectionsOf("featured,-strip"))).toBe("featured,-strip,hero,sections,hours,findus");
    expect(sectionsOf(sectionsText(sectionsOf("findus,-hero"))!)).toEqual(sectionsOf("findus,-hero"));
  });
});

describe("the announcement", () => {
  it("is one line of the owner's words while written and not switched off", () => {
    expect(announcementOf({ announcement_text: "  Bowls for\nthe summer  " })).toEqual({ text: "Bowls for the summer", link: null });
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: false })).toBeNull();
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: 0 })).toBeNull();
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: 1 })).toEqual({ text: "Closed Monday", link: null });
    expect(announcementOf({ announcement_text: "   ", announcement_on: true })).toBeNull();
  });

  it("links one of the kitchen's pages, or an https: or mailto: address, with words, and nothing else", () => {
    const with_ = (link: string, label = "The menu") => announcementOf({ announcement_text: "Summer bowls", announcement_link: link, announcement_link_label: label })?.link ?? null;
    expect(with_("menu")).toEqual({ label: "The menu", to: "menu" });
    expect(with_("https://juniper.example/summer")).toEqual({ label: "The menu", to: "https://juniper.example/summer" });
    expect(with_("mailto:hello@juniper.example")).toEqual({ label: "The menu", to: "mailto:hello@juniper.example" });
    // Never checkout, an order, the gift card's balance (the footer's alone) or anything that is no page of the list.
    for (const bad of ["javascript:alert(1)", "//evil.example", "http://juniper.example", "terms", "checkout", "cart", "gift-card", "/menu", "data:text/html,x"]) expect(with_(bad), bad).toBeNull();
    expect(with_("menu", "  ")).toBeNull();
    expect(announcementTarget("find-us")).toBe("find-us");
  });
});

describe("the footer's own lines", () => {
  it("keeps four contact lines, plain words each", () => {
    expect(contactLinesOf("112 Junction Ave\n\n  Riverside   \nA\nB\nC")).toEqual(["112 Junction Ave", "Riverside", "A", "B"]);
  });

  it("keeps a known network and an https: address per line, and nothing else", () => {
    const typed = ["Instagram https://instagram.com/juniper", "Mastodon https://mastodon.social/@juniper", "Facebook http://facebook.com/juniper", "MySpace https://myspace.com/juniper", "Pinterest javascript:alert(1)", "LinkedIn", "Instagram   https://instagram.com/second"].join("\n");
    expect(footerLinksOf(typed)).toEqual([
      { network: "Instagram", to: "https://instagram.com/juniper" },
      { network: "Mastodon", to: "https://mastodon.social/@juniper" },
      { network: "Instagram", to: "https://instagram.com/second" },
    ]);
    expect(socialTarget("mailto:a@b.example")).toBeNull();
    expect(footerLinksText([{ network: "Instagram", url: " https://instagram.com/juniper " }, { network: "Facebook", url: "" }])).toBe("Instagram https://instagram.com/juniper");
    expect(footerLinksText([])).toBeNull();
  });
});
