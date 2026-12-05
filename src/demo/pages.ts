/**
 * Juniper Kitchen's "Our story", a Landing page its owner made on the
 * dashboard and switched live: what the order page's own read (`_pages/`)
 * would answer for it while the Landing pages add-on is attached, as the
 * kit's served page document. In the Landing blocks a page on the order page
 * may hold: no form, and no picture (the demo carries none). "Catering" is a
 * draft: its address is the order page's own 404, as any page that isn't live.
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
  v: 1,
  title: "Our story",
  description: "How a wood oven on Junction Ave became Juniper Kitchen.",
  language: "en-US",
  blocks: [
    {
      id: "hero",
      kind: "hero",
      heading: "Our story",
      text: "How one wood oven on Junction Ave became a kitchen the whole street orders from.",
    },
    { id: "start", kind: "heading", text: "It started with the oven" },
    {
      id: "start-text",
      kind: "text",
      text: "In 2014 we found a bakery's old wood oven behind a shuttered shop on the corner of 3rd, and built a kitchen around it.\n\nThe bowls came a year later, for the regulars who wanted lunch that wasn't pizza. We still cook both in the same oven.",
    },
    {
      id: "how",
      kind: "features",
      title: "How we cook",
      items: [
        { icon: "leaf", heading: "From the market", text: "Greens and grains from the Saturday market, prepped the morning they're served." },
        { icon: "clock", heading: "Ready on time", text: "Pick a time and your order is out of the oven as you walk in." },
        { icon: "heart", heading: "Made to order", text: "Every bowl is built the way you asked, every pizza stretched by hand." },
      ],
    },
    { id: "said", kind: "quote", text: "I order on the bus and it's waiting when I get off.", who: "Dana, a Tuesday regular" },
    {
      id: "asked",
      kind: "questions",
      title: "Questions diners ask",
      items: [
        { question: "Can I order for tomorrow?", answer: "Yes. Choose tomorrow on the menu and pick a time from when we open." },
        { question: "Do you cater?", answer: "For forty or more, send a large order and we call you back to plan it." },
      ],
    },
  ],
};

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: ADDRESS, title: STORY.title, language: STORY.language ?? "" }];
}

/** A live page by its address, as the read answers it: null for any other (the draft, "catering", is one of those). */
export function demoPage(address: string): ServedPage | null {
  return address === ADDRESS ? structuredClone(STORY) : null;
}
