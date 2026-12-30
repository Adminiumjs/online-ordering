/**
 * Every language says every string, and says it with the same pieces:
 * the same placeholders as English, one plural form per plural category of the
 * language (as `Intl` names them, in CLDR's order: what Adminium checks a `|`
 * word against), and no string left in English unless it is the same word
 * there too (a cognate or a sample address, named below — a new one fails
 * until named).
 */
import { describe, expect, it } from "vitest";

import { pluralOrder } from "./index.tsx";
import { LOCALE_TAGS, type ShippedTag } from "./locales.ts";
import { MESSAGES } from "./messages/index.ts";

/** How many `|` forms a language's plural strings carry: one per plural category `Intl` names for it. */
const FORMS: Record<ShippedTag, number> = { "en-US": 2, "de-DE": 2, "fr-FR": 3, "da-DK": 2, "cs-CZ": 4, "zh-CN": 1, "zh-TW": 1, "ar-EG": 6 };

it("names as many plural forms per language as Intl does", () => {
  for (const tag of LOCALE_TAGS) expect(pluralOrder(tag).length, tag).toBe(FORMS[tag]);
});

/** Strings that are the same word in English and in the language (a skin's own name, "Skin", "Text", "Link", "Surface"). */
const SAME_AS_ENGLISH: Partial<Record<ShippedTag, string[]>> = {
  "de-DE": ["shell.nav.dialog", "sheet.optional", "co.optional", "co.name", "kitchen.live", "kitchen.chip.start", "kpay.online", "kpay.chip", "kskin.tab", "kskin.name.soft", "kskin.name.poster", "kskin.text", "kskin.link", "kdoor.area.name"],
  "fr-FR": ["shell.nav.dialog", "totals.total", "co.phone", "kitchen.slots.pause", "kitchen.ticket.lines", "kitchen.phoneOrder.note", "kskin.name.soft", "kskin.name.poster", "kskin.c.surface", "rv.page.pageN", "kdoor.area.summary", "kdoor.phone.areaOption"],
  "cs-CZ": ["shell.nav.menu", "kpay.online", "kpay.chip", "kskin.name.soft", "kskin.name.poster", "kskin.text", "kdoor.area.summary", "kdoor.phone.areaOption"],
  "da-DK": ["shell.nav.dialog", "totals.subtotal", "large.sent.ref", "kitchen.live", "kitchen.btn.start", "kitchen.chip.start", "kitchen.slots.pause", "kitchen.phoneOrder.note", "kpay.online", "kpay.chip", "kskin.tab", "kskin.part.skin", "kskin.name.soft", "kskin.name.poster", "kskin.link"],
  "zh-CN": ["co.email.placeholder", "kskin.name.soft", "kskin.name.poster"],
  "zh-TW": ["co.email.placeholder", "kskin.name.soft", "kskin.name.poster"],
  "ar-EG": ["co.email.placeholder", "kskin.name.soft", "kskin.name.poster"],
};

const EN: Readonly<Record<string, string>> = MESSAGES["en-US"];
const params = (text: string) => new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!));

describe.each(LOCALE_TAGS.filter((t) => t !== "en-US"))("%s", (tag) => {
  const bundle: Readonly<Record<string, string>> = MESSAGES[tag];

  it("carries every English key", () => {
    expect(Object.keys(EN).filter((k) => bundle[k] === undefined || bundle[k] === "")).toEqual([]);
  });

  it("uses English's placeholders and no others", () => {
    const wrong: string[] = [];
    for (const [key, en] of Object.entries(EN)) {
      const text = bundle[key] ?? "";
      const want = params(en);
      const got = params(text);
      // A plural form may say its number in words ("عنصر واحد"), so {count} may be missing.
      for (const p of want) if (p !== "count" && !got.has(p)) wrong.push(`${key}: no {${p}}`);
      for (const p of got) if (!want.has(p)) wrong.push(`${key}: {${p}} is not English's`);
    }
    expect(wrong).toEqual([]);
  });

  it("writes one plural form per plural category of the language", () => {
    const wrong = Object.keys(EN)
      .filter((key) => EN[key]!.includes("|"))
      .filter((key) => (bundle[key] ?? "").split("|").length !== FORMS[tag]);
    expect(wrong).toEqual([]);
  });

  it("leaves nothing in English but the named same words", () => {
    const same = Object.keys(EN).filter((k) => bundle[k] === EN[k] && /\p{L}/u.test(EN[k]!.replace(/\{\w+\}/g, "")));
    expect(same.sort()).toEqual([...(SAME_AS_ENGLISH[tag] ?? [])].sort());
  });
});

/** Labels that sit side by side and must never read the same. */
const SIDE_BY_SIDE = [
  ["kitchen.tab.queue", "kitchen.tab.slots", "kitchen.tab.shelf", "kitchen.tab.menu", "kitchen.tab.hours"],
  ["shell.nav.home", "shell.nav.menu", "shell.nav.hours", "shell.nav.findUs", "shell.nav.orders", "shell.nav.track", "shell.nav.large"],
] as const;

describe.each(LOCALE_TAGS)("%s: side-by-side labels", (tag) => {
  it("are all different", () => {
    for (const group of SIDE_BY_SIDE) {
      const words = group.map((key) => (MESSAGES[tag] as Readonly<Record<string, string>>)[key]);
      expect(new Set(words).size, group.join(", ")).toBe(group.length);
    }
  });
});
