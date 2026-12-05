# Declared diffs: what the skin seam moved on purpose

The baselines under `__screenshots__/linux/` are Online Ordering's order page as
it is in 0.3.4 (the default look). A later step that moves pixels on purpose is
listed here, with what moved and why; a state not listed as moved must still
match its baseline. Linux baselines are made again in the Playwright image
(`mcr.microsoft.com/playwright:v1.62.1-noble`) only for the steps below.

## 1. The skin seam's tokens: no pixel moved

The order page moved onto the shared token set (`src/styles/tokens.css`): every
radius, type size, weight, face and colour of `juniper.css` and of the diner's
inline styles (every style object in `src/diner`, `src/components` and
`DinerApp.tsx`, a dish tile's corner, the stepper's and the pick-up times'
size bags) now reads a token, and no colour is typed anywhere in those screens
(`src/styles/sheets.test.ts` guards it). One literal, one name, the same value:
a size or corner off a step is the step plus an offset
(`calc(var(--text-xs) + 0.5px)`), a heading's `clamp()` sits between two of
those, so no two values were merged. A dish tile's colours are the same
formula on the dish's own hue, now drawn by the tile's tokens (`--jn-tile`).
Proven on the Mac with a zero-tolerance compare against the A0 baselines
(`maxDiffPixels: 0`, `threshold: 0`): 124 of 127 identical; language-menu,
history-menu and find-refused differ in 25, 2 and 1 pixels by 1/255, the same
pixels in two runs (a colour rounded one step the other way). No baseline was
remade for it.

## 2. The order button is the skin kit's locked one: no move

Both presses that make an order ("Order and pay" under the total, however the
diner pays, and again in the prices-changed box) are the kit's `ContractButton`
(`kit-contract`, `data-kit-contract`), laid out by `juniper.css`
(`jn-order--full`, `--again`): blocked it greys out (`is-off`), busy it keeps
the accent and draws its ring before the words, never natively disabled. A
zero-tolerance compare of the 35 checkout, price, offer and gift-card states
against the A0 baselines: 34 identical, checkout-blocked differing in 3 pixels
by 1/255. No baseline remade for it. Each state now checks that every order
button carries the kit's class, sits outside every slot, says no figure
(`contractLabelProblem`) and is drawn in the kitchen's own face.

## 3. The default look's AA fixes (ruled for the skin seam): every state moved

| Where | Was | Now | Ratio |
|---|---|---|---|
| A control's own edge: the header's theme and phone-menu buttons, a sheet's or the drawer's Close, the footer's language button, every field (name, e-mail, phone, notes, a dish's note, the sign-in and gift-card codes, an offer code, the large-order fields and date), the pick-up times, the menu's and the large order's chips, the steppers, the pay choice's ring and a dish option's box when not chosen | `--border-strong` `#e2e2e8` (fields, times, chips, steppers, rings) or `--border` `#ececef` (icon buttons, the language button) / white 13% or 7% (dark) | `--border-control` `#84848f` / `#8b8b96` | 1.18–1.29 → 3.28–3.70 (light); 1.19–1.51 → 4.57–5.87 (dark) |

Kept on `--border-strong` (their words identify them, or they are no control):
text buttons, cards, a dish option's and the pay choice's outer card, the
dashed empty states, the guarantee box, a dialog's edge. The accent passes as
words already (`--accent-ink` `#be123c`, 5.0+ on every ground; the red
`#e11d48` is a fill and never words on this page), so no accent changed.

The header's theme button carries the control edge, so **all 127 states moved**
(a zero-tolerance compare: 127 of 127); 61 of them past the run's 0.2%
tolerance (every state with a field, a stepper or the pick-up times: the dish
sheets, the drawer, the cart, checkout and its prices, offers and gift card
states, the texts states, large orders, find at 390 in Arabic, cancelling at
390, the gift card's balance at 390, the menu at 390 in Arabic). The Mac's
baselines were remade from that run; the Linux ones in the Playwright image
(section 6).

## 4. The free screens on classes, the slots and their hosts: no move

The header, the phone menu, the banner when orders are off, the footer and its
language menu, the home page, the menu page and its dish cards, a dish's tags
and its sold-out veil, and the 404 moved their inline styles onto classes
(`src/diner/diner.css`: each element's static declarations, as they were, on
the same tokens; what changes with the page's state stays inline). The header,
the footer, the home page's hero, its strip of three cards, the featured
dishes, the sections, the hours, finding the kitchen and a dish's card are
slots (`src/diner/skin/`), each drawn by the kitchen's own look from its
props, element for element; the nav, the phone menu's button, the open pill,
the theme switch, the cart, the language menu and the VAT line are the page's
own hosts. A zero-tolerance compare against the AA-fix baselines (section 3):
127 of 127 identical. Each state now also checks that a rules screen's main
and every dialog carry no slot.

## 5. The kitchen's own look from its settings: no move

The settings row gains the line under the kitchen's name (`tagline`) and its
accent in each theme (`accent`, `accent_dark`), held to AA by the skin kit's
hold before they reach the page (`src/app/brand.ts`); the header and footer
draw the line under the name, and a logo in the initial's place, when they are
given one. The demo's kitchen sets none of them, so no state moved (the
browser run at the run's tolerance: 127 of 127). The logo waits for Adminium to
serve a fifth picture on the settings row (a public entry shows at most four,
and the four photos take them).

## 6. The Linux baselines, remade once for the AA fixes

All 127 Linux baselines remade in the Playwright image on the PC
(`--update-snapshots=all`, 127 passed), for section 3's control edges only:
sections 1, 2, 4 and 5 moved nothing. Two compare runs against them: 127
passed and 127 passed.

## 7. The kitchen's legal texts (LW): 47 states moved, 14 added

The demo's kitchen keeps sample legal texts with its Adminium (`src/demo/legal.ts`:
a legal notice, the terms and a privacy notice in English, each saying it is a
sample, published as version 1), so the order page draws what a kitchen that
wrote its texts draws:

| What | Where | Moved states |
|---|---|---|
| The legal band (`nav.jn-band[data-kit-band]`): the written pages' links after the footer, outside every slot | every screen, at the foot of the page | the whole home page (light, dark), and the states whose foot is in the viewport: language-menu, gift-balance, track-expired, not-found at 390 in Arabic |
| "How your contract is made", folded to its title, and "Before you order, read: Terms and conditions · Privacy", above the total before the order button (`Legal.tsx` `StepsFold`, `ReadFirst`) | checkout's summary column | every checkout state (checkout in light, dark, 390, 390 Arabic; checkout-form, -pickup, -blocked; checkout-eu in five looks, checkout-eu-plus; checking, placing; slot-filled, stopped, too-many, offline), every offer and gift-card state at checkout (offer-code, -applied ×2, -invalid, -signin, -min, -checking, -changed; gift-open, -applied ×2, -invalid, -full), the six texts states, and the overlays over checkout (price ×2, track-cancel at 390 over its page) |

Under the run's tolerance, remade with the rest and not counted above:
find-refused, price-eu, sold-out, track in dark (a few antialiased pixels).

New states (14): **legal-band** (dark 1280, 390, 390 Arabic: the band scrolled
into view), **legal-terms** (1280 light and dark, 390, 390 Arabic: the terms
page as a rules screen, the text through legal-kit's small Markdown, "How your
contract is made" open below it), **legal-notice**, **legal-missing** (a page
the kitchen has not written: "Juniper Kitchen has not written this page yet.",
only the written page in the band), **checkout-steps** (1280, 390 Arabic, 390
German: the fold opened by its own summary), **terms-moved** (1280, 390: the
kitchen published again three hours before the press, so nothing was ordered
and the page says so above the button with the pages to read). Axe: no new
violation (the band's links and the fold's summary are each at least 24 px
high; the moved line is `role=alert`).

## 8. The Linux baselines, remade for section 7

On the PC in the Playwright image (`offload-runner:pw1.62.1`): a compare before
(141 tests: 61 failed = the 47 moved states of section 7 + the 14 new ones; 80
passed), `--update-snapshots=all` (141 passed; 51 files changed, 14 added),
then a compare against them: 141 passed. The Mac's own set: 141 remade, then
141 passed.

## 9. The built-in skins (Soft, Poster, Menu Board): 111 states added, none moved

Three built-in skins a kitchen may wear instead of its own (Kitchen settings ›
Skin; the demo's `?skin=<id>`): Soft and Poster, the family's, and Menu Board,
Online Ordering's own. Each is shot over the same reduced table of 37 (the
`SKIN_TABLE` in the spec): the home page (1280 light and dark, whole; 390 light,
dark and Arabic), the phone menu (390, 390 Arabic: Soft keeps the theme switch
there), the closed home (1280, 390), orders paused, the home page with the EU
parts, the menu (1280 light and dark, 390, 390 Arabic), the menu with the EU
parts, a dish (1280, dark 390), the cart drawer, the cart and checkout (1280,
dark 390), the order button in German at 390 with the EU parts on, prices
changed, the confirmation and following an order (1280, dark 390), finding an
order, the diner's orders, large orders, the gift card's balance, the legal
band and the terms page (1280, dark 390), the 404. Every shot also asserts the
skin is worn (`html[data-skin]`), each order button is the kit's in the
kitchen's face and corners (12 or 13 px), and, under a skin, in the skin's
accent; axe with contrast and target size on, `ALLOWED` unchanged.

No state of the kitchen's own look moved (141 compared on the Mac and the PC).
Three changes made that so, each drawing the kitchen's own pixels as before:

| Change | Why | The kitchen's own |
|---|---|---|
| A box's corner (a note, the guarantee box, the summary's rows, a text box, the steps' fold, the moved line: 51 corners) reads `--radius-block` = `min(var(--radius-control), 14px)` instead of `--radius-control` | Soft's controls are pills (999 px): a box on the control's corner drew as an ellipse | 12 px under 14: the same corners |
| The order button's corners are the kitchen's own (`--jn-contract-radius` 13 px, 12 px when it asks again) | its shape is locked: a skin's corners never reach it | 13 / 12 px, as before |
| The nav's current place moved from an inline style to `.jn-head-link[aria-current="page"]` | a skin restyles it | the same colours |

## 10. The Linux baselines for section 9

On the PC in the Playwright image (`offload-runner:pw1.62.1`): a compare before
(252 tests: the 141 states of the kitchen's own look passed, the 111 skin
states had no baseline), `--update-snapshots=missing` (252 passed; 111 files
written, none of the 141 touched), then a compare against them: 252 passed.
The Mac's own set: 111 written, then 252 passed. The Linux folder holds 252
PNGs, 28 MB (was 141, 18 MB).
