/**
 * Juniper Kitchen's "Our story", a Landing page its owner made on the
 * dashboard and switched live: what the order page's own read (`_pages/`)
 * would answer for it while the Landing pages add-on is attached. It is in the
 * site page format, as a server with sites serves it (`?v=2`): a one-page site
 * document, its words in the page's one language. In what a page on the order
 * page may hold: no form, and no picture (the demo carries none). "Catering"
 * is a draft: its address is the order page's own 404, as any page that isn't
 * live.
 *
 * Served only when the demo is opened with `?pages=on` (the address it opened
 * with, read once), or when a States preset asks for it: the demo as an
 * install with no Landing pages add-on is the default, so the order page
 * looks as it always did.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { PageEntry, ServedPage } from "../app/pages.ts";

/** The address as the page opened: `?pages=on` must outlive anything that rewrites it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

let asked = new URLSearchParams(OPENED_WITH).get("pages") === "on";

/** Whether the demo serves its Landing pages (`?pages=on`, or a preset's). */
export const pagesAsked = (): boolean => asked;

/** A States preset's: the demo serves its Landing pages from now on. */
export function servePages(on = true): void {
  asked = on;
}

const ADDRESS = "our-story";

const STORY: ServedPage = {
  v: 2,
  rev: 0,
  defaultLanguage: "en-US",
  languages: ["en-US"],
  pages: [
    {
      id: "page",
      title: "page.title",
      description: "page.description",
      sections: [
        {
          id: "hero",
          kind: "section",
          children: [
            { id: "hero-1", kind: "text", as: "heading", level: 1, text: "b.hero.heading" },
            { id: "hero-2", kind: "text", as: "paragraph", text: "b.hero.text" },
          ],
          style: { padding: "xl" },
        },
        {
          id: "start",
          kind: "section",
          children: [{ id: "start-1", kind: "text", as: "heading", level: 2, text: "b.start.text" }],
        },
        {
          id: "start-text",
          kind: "section",
          children: [{ id: "start-text-1", kind: "text", as: "paragraph", text: "b.start-text.text" }],
        },
        {
          id: "how",
          kind: "section",
          children: [
            { id: "how-1", kind: "text", as: "heading", level: 2, text: "b.how.title" },
            {
              id: "how-2",
              kind: "grid",
              style: { columns: 3, gap: "l" },
              tablet: { columns: 2 },
              phone: { columns: 1 },
              children: [
                {
                  id: "how-6",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-3", kind: "icon", icon: "leaf" },
                    { id: "how-4", kind: "text", as: "heading", level: 3, text: "b.how.items.0.heading" },
                    { id: "how-5", kind: "text", as: "paragraph", text: "b.how.items.0.text" },
                  ],
                },
                {
                  id: "how-10",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-7", kind: "icon", icon: "clock" },
                    { id: "how-8", kind: "text", as: "heading", level: 3, text: "b.how.items.1.heading" },
                    { id: "how-9", kind: "text", as: "paragraph", text: "b.how.items.1.text" },
                  ],
                },
                {
                  id: "how-14",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-11", kind: "icon", icon: "heart" },
                    { id: "how-12", kind: "text", as: "heading", level: 3, text: "b.how.items.2.heading" },
                    { id: "how-13", kind: "text", as: "paragraph", text: "b.how.items.2.text" },
                  ],
                },
              ],
            },
          ],
          style: { background: "surface" },
        },
        {
          id: "said",
          kind: "section",
          children: [{ id: "said-1", kind: "quote", text: "b.said.text", who: "b.said.who" }],
        },
        {
          id: "asked",
          kind: "section",
          children: [
            { id: "asked-1", kind: "text", as: "heading", level: 2, text: "b.asked.title" },
            {
              id: "asked-2",
              kind: "disclosure",
              summary: "b.asked.items.0.question",
              children: [{ id: "asked-3", kind: "text", as: "paragraph", text: "b.asked.items.0.answer" }],
            },
            {
              id: "asked-4",
              kind: "disclosure",
              summary: "b.asked.items.1.question",
              children: [{ id: "asked-5", kind: "text", as: "paragraph", text: "b.asked.items.1.answer" }],
            },
          ],
        },
      ],
    },
  ],
  words: {
    "en-US": {
      "b.hero.heading": "Our story",
      "b.hero.text": "How one wood oven on Junction Ave became a kitchen the whole street orders from.",
      "b.start.text": "It started with the oven",
      "b.start-text.text": "In 2014 we found a bakery's old wood oven behind a shuttered shop on the corner of 3rd, and built a kitchen around it.\n\nThe bowls came a year later, for the regulars who wanted lunch that wasn't pizza. We still cook both in the same oven.",
      "b.how.title": "How we cook",
      "b.how.items.0.heading": "From the market",
      "b.how.items.0.text": "Greens and grains from the Saturday market, prepped the morning they're served.",
      "b.how.items.1.heading": "Ready on time",
      "b.how.items.1.text": "Pick a time and your order is out of the oven as you walk in.",
      "b.how.items.2.heading": "Made to order",
      "b.how.items.2.text": "Every bowl is built the way you asked, every pizza stretched by hand.",
      "b.said.text": "I order on the bus and it's waiting when I get off.",
      "b.said.who": "Dana, a Tuesday regular",
      "b.asked.title": "Questions diners ask",
      "b.asked.items.0.question": "Can I order for tomorrow?",
      "b.asked.items.0.answer": "Yes. Choose tomorrow on the menu and pick a time from when we open.",
      "b.asked.items.1.question": "Do you cater?",
      "b.asked.items.1.answer": "For forty or more, send a large order and we call you back to plan it.",
      "page.title": "Our story",
      "page.description": "How a wood oven on Junction Ave became Juniper Kitchen.",
    },
  },
};

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: ADDRESS, title: "Our story", language: "en-US" }];
}

/** A live page by its address, as the read answers it: null for any other (the draft, "catering", is one of those). */
export function demoPage(address: string): ServedPage | null {
  return address === ADDRESS ? structuredClone(STORY) : null;
}
