/**
 * The Skin pane's draft, without drawing: read from the row, every field a
 * change, what can't be saved named, what "Make it live" writes (only what
 * changed, only what the install's row has), what Preview hands an order page
 * tab.
 */
import { describe, expect, it } from "vitest";

import { changedParts, columnsOf, draftOf, hasProblems, previewOf, problemsOf, saveOf, takes, withSkin, type SkinDraft } from "./skinDraft.ts";
import { THEME_COLUMNS } from "./theme.ts";

/** A settings row as an updated install has it: every column there, empty. */
const ROW: Record<string, unknown> = { id: 1, venue_name: "Juniper Kitchen", skin: null, tagline: null, ...Object.fromEntries(THEME_COLUMNS.map((c) => [c, null])) };
const ALL = takes(ROW);

const edit = (patch: Partial<SkinDraft>, from = draftOf(ROW)): SkinDraft => ({ ...from, ...patch });

describe("the draft", () => {
  it("reads an empty row as the skin's own, nothing changed and nothing to fix", () => {
    const d = draftOf(ROW);
    expect([d.skin, d.tagline, d.shape, d.headingFace, d.annOn, d.annLinkKind, d.contact, d.links]).toEqual(["kitchen", "", "", "", true, "", [], []]);
    expect(d.sections.map((s) => s.section)).toEqual(["hero", "strip", "featured", "sections", "hours", "findus"]);
    expect(changedParts(d, d)).toEqual([]);
    expect(hasProblems(problemsOf(d))).toBe(false);
    expect(saveOf(d, d, ALL)).toEqual({});
  });

  it("reads what was saved back as it was typed", () => {
    const row = { ...ROW, skin: "board", tagline: "Bowls by the station", accent: "#7a2e1f", shape: "round", heading_face: "oswald", home_sections: "featured,-strip", announcement_on: false, announcement_text: "Closed for a wedding Saturday", announcement_link: "https://juniper.example/x", announcement_link_label: "Why", footer_contact: "A\nB", footer_links: "Instagram https://instagram.com/juniper" };
    const d = draftOf(row);
    expect([d.skin, d.tagline, d.colours.accent.light, d.shape, d.headingFace, d.annOn, d.annLinkKind, d.annAddress, d.contact, d.links]).toEqual(["board", "Bowls by the station", "#7a2e1f", "round", "oswald", false, "address", "https://juniper.example/x", ["A", "B"], [{ network: "Instagram", url: "https://instagram.com/juniper" }]]);
    expect(d.sections.filter((s) => !s.shown).map((s) => s.section)).toEqual(["strip"]);
    expect(draftOf({ ...ROW, announcement_link: "find-us" }).annLinkKind).toBe("find-us");
    // The draft writes back exactly what was saved: nothing changes on a save of nothing.
    expect(saveOf(d, draftOf(row), ALL)).toEqual({});
  });
});

describe("every field marks the pane changed", () => {
  const base = draftOf(ROW);
  const cases: [string, Partial<SkinDraft>][] = [
    ["skin", { skin: "soft" }],
    ["tagline", { tagline: "Bowls" }],
    ["colours", { colours: { ...base.colours, bg: { light: "#fff8e6", dark: "" } } }],
    ["colours", { colours: { ...base.colours, accent: { light: "not a colour", dark: "" } } }],
    ["faces", { headingFace: "serif" }],
    ["shape", { shape: "square" }],
    ["sections", { sections: [...base.sections].reverse() }],
    ["sections", { sections: base.sections.map((s) => (s.section === "strip" ? { ...s, shown: false } : s)) }],
    ["announcement", { annOn: false }],
    ["announcement", { annText: "Hello" }],
    ["announcement", { annLinkKind: "address", annAddress: "javascript:x" }],
    ["announcement", { annLabel: "Words" }],
    ["footer", { contact: ["Ring the bell"] }],
    ["footer", { links: [{ network: "Instagram", url: "" }] }],
  ];
  for (const [part, patch] of cases) it(`${part}: ${JSON.stringify(patch).slice(0, 60)}`, () => expect(changedParts(edit(patch), base)).toEqual([part]));
});

describe("what can't be saved", () => {
  it("names a colour that is no hex, an announcement address or words that are missing, a footer link that is no https:", () => {
    const base = draftOf(ROW);
    const p = problemsOf(edit({ colours: { ...base.colours, surface: { light: "#ffffff", dark: "blue" } }, annLinkKind: "address", annAddress: "http://juniper.example", links: [{ network: "Instagram", url: "instagram.com/juniper" }, { network: "Facebook", url: "https://facebook.com/juniper" }] }));
    expect(p).toEqual({ colours: [{ colour: "surface", theme: "dark" }], annAddress: true, annLabel: false, links: [0] });
    expect(problemsOf(edit({ annLinkKind: "menu" })).annLabel).toBe(true);
    expect(problemsOf(edit({ annLinkKind: "menu", annLabel: "The menu" })).annLabel).toBe(false);
    expect(problemsOf(edit({ annLinkKind: "address", annAddress: "mailto:hello@juniper.example", annLabel: "Write" }))).toEqual({ colours: [], annAddress: false, annLabel: false, links: [] });
    // A short hex is a colour; an empty dark value is the skin's own.
    expect(problemsOf(edit({ colours: { ...base.colours, accent: { light: "#0a0", dark: "" } } })).colours).toEqual([]);
  });
});

describe("Make it live", () => {
  it("writes only what changed, as the columns keep it", () => {
    const base = draftOf(ROW);
    const d = edit({ skin: "poster", tagline: "  Bowls  and pizza ", colours: { ...base.colours, accent: { light: "#0D9488", dark: "" } }, shape: "round", sections: [...base.sections].reverse(), annText: " Summer  bowls ", annLinkKind: "menu", annLabel: "See the menu", contact: ["  +1 555 0142 ", ""], links: [{ network: "Instagram", url: "https://instagram.com/juniper" }] });
    expect(saveOf(d, base, ALL)).toEqual({
      skin: "poster",
      tagline: "Bowls and pizza",
      accent: "#0d9488",
      shape: "round",
      home_sections: "findus,hours,sections,featured,strip,hero",
      announcement_text: "Summer bowls",
      announcement_link: "menu",
      announcement_link_label: "See the menu",
      footer_contact: "+1 555 0142",
      footer_links: "Instagram https://instagram.com/juniper",
    });
  });

  it("writes nothing the install's row does not have", () => {
    // An install on 0.3.4: none of the look's columns (the tagline, the accent pair and the skin came after).
    const old = { id: 1, venue_name: "Juniper Kitchen" };
    expect(takes(old).size).toBe(0);
    // One that has the line, the accent pair and the skin but not the theme: only those are written.
    const mid = { ...old, skin: null, tagline: null, accent: null, accent_dark: null };
    const cols = takes(mid);
    expect([...cols].sort()).toEqual(["accent", "accent_dark", "skin", "tagline"]);
    const base = draftOf(mid);
    expect(saveOf(edit({ skin: "board", shape: "round", annText: "Hi", colours: { ...base.colours, accent: { light: "#ff6600", dark: "" } } }, base), base, cols)).toEqual({ skin: "board", accent: "#ff6600" });
  });

  it("switches a face the new skin doesn't offer back to its own", () => {
    const d = withSkin(edit({ skin: "soft", headingFace: "pacifico", textFace: "nunito" }), "board");
    expect([d.headingFace, d.textFace]).toEqual(["", ""]);
    expect(withSkin(edit({ headingFace: "serif" }), "poster").headingFace).toBe("serif");
    // A heading-only face is never the text.
    expect(columnsOf(edit({ skin: "board", textFace: "oswald" }))["text_face"]).toBeNull();
  });
});

describe("Preview", () => {
  it("hands the order page tab every column the install has, as the draft stands", () => {
    const base = draftOf(ROW);
    const values = previewOf(edit({ skin: "board", annText: "Open late Thursday" }), ALL);
    expect(Object.keys(values.settings).sort()).toEqual(["skin", "tagline", ...THEME_COLUMNS].sort());
    expect(values.settings["skin"]).toBe("board");
    expect(values.settings["announcement_text"]).toBe("Open late Thursday");
    expect(values.lists).toEqual({});
    expect(Object.keys(previewOf(base, takes({ skin: null })).settings)).toEqual(["skin"]);
    expect(columnsOf(base)["skin"]).toBeNull();
  });
});
