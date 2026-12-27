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

## 11. The owner's theme and the kitchen's Skin tab: 21 states added, none moved

What a kitchen's manager sets in the kitchen screen's Skin tab (`src/kitchen/Skin.tsx`), over the skin the order page
wears: the line under the name, the accent, second accent, page and surface colours (each held to AA over the worn
skin, `src/app/brand.ts`), the heading and text faces from the skin's own list, the corners, the home page's sections
in the owner's order each shown or hidden, the announcement (one line and a link, above the header on every screen,
skin contract 1.2) and the footer's own lines in place of the © line with the links elsewhere. The demo opens it with
its own presets (`owner-theme`, `owner-theme-rules`, `skin-preview`, `k-skin`, `k-skin-owner`, `k-skin-cook`).

| State | Looks | What it shows |
|---|---|---|
| `owner-theme` | 1280 light (whole), 1280 dark, 390 Arabic | a teal accent with its own dark, a cream page, a serif for headings, round corners, the featured dishes before the strip and the hours last, the announcement with its link, the line under the name |
| `owner-theme-footer` | 1280 | the footer's own two lines in the © line's place and the Instagram link |
| `owner-theme-rules` | 1280 | checkout under the announcement (the page's own drawing on a rules screen), the order button in the held teal |
| `skin-preview` | 1280, 390 | a tab the pane opened: the band "Preview: not live" with Make it live and Close preview, the unsaved accent and announcement under it |
| `k-skin` | 1280 light and dark | the pane as it opens: everything live, four thumbnails, the line, the colours |
| `k-skin-changed` | 1280 | Menu Board picked and a line typed: the bar says what is not live yet |
| `k-skin-invalid` | 1280 | "navy" typed as the accent: the field marked, the bar naming it, Make it live off |
| `k-skin-owner` | 1280 | the owner's saved colours, each with what the page shows ("Shown as … so text stays readable", the dark theme's own) |
| `k-skin-sections` | 1280 | a section moved up with its button, the focus kept on it |
| `k-skin-cook` | 1280 | a cook who opened the tab's address: "The skin is a manager's to set." |
| `k-skin-preview` | 1280 | the demo's Preview: Soft picked, the demo's own order page in it under the band |
| `<skin>-owner-theme` | 1280, dark 390 (Soft, Poster, Menu Board) | the owner's theme over each built-in skin: its colours held to the skin's grounds, its faces, the announcement on the skin's own ground (Soft's sage, Poster's and Menu Board's accent) |

No state of the kitchen's own look or of a skin moved: every one of the 252 earlier states matched on the Mac. The
changes beside them draw nothing until an owner sets something: the headings the kitchen's own look draws read
`--font-heading` (the page's face until one is chosen); the home page's sections are drawn from a list in their own
order (the same order while none is set); the strip's street picture and the closed home's next-day card take the
block corner (`--radius-block`, 12 px under the kitchen's 14 px cap, as before) so round corners chosen by an owner
keep them boxes. The kitchen screen's tab panel now sits inside one `<main>` (a main may not be a tab panel: axe's
`aria-allowed-role`, `landmark-one-main` and `region` on the kitchen screen, seen now that it is shot); no allow-list
entry was added.

Every shot axe-green with contrast and target size on; `ALLOWED` unchanged.

## 12. The Linux baselines for section 11

On the PC in the Playwright image (`offload-runner:pw1.62.1`): a compare before (273 tests: the 252 earlier states
passed, the 21 new had no baseline), `--update-snapshots=missing` (273 passed; 21 files written, none of the 252
touched, byte for byte), then a compare against them: 273 passed. The Mac's own set: 273 passed. The Linux folder holds
273 PNGs, 32 MB (was 252, 28 MB).

## 13. The kitchen's Landing pages and the customer surface's gate: 16 states added, none moved

| State | Looks | What it shows |
|---|---|---|
| `owner-page` | 1280 light and dark, 390 | "Our story", a live Landing page (the demo's `?pages=on`), drawn by the kit inside the order page's header and footer, the nav naming it as the page showing |
| `owner-page-nav` | 1280 | the home page with pages served, "Our story" opened from the header's nav |
| `owner-page-menu` | 390 | the phone menu naming "Our story" after the kitchen's own places |
| `owner-page-draft` | 1280 | "Catering", a draft: the order page's own "That page isn't on the menu." |
| `<skin>-owner-page` | 1280 (Soft, Poster, Menu Board) | the same page inside each built-in skin's header and footer |
| `gate-closed` | 1280 light and dark, 390 Arabic | a surface switched off: "This page is closed" in the kitchen's name, no place named in the header or footer, the legal band after it |
| `gate-terms` | 1280 | the terms page opened behind the closed gate |
| `gate-sign-in` | 1280, 390 Arabic | a surface for signed-in diners: the order page's own sign-in, the why above it |
| `gate-not-member` | 1280 | a diner the kitchen did not invite: who is signed in, "Call Juniper Kitchen" and "Sign in with another address" |

No earlier state moved: the nav, the phone menu and the footer name pages only while the Landing pages add-on serves
some (the demo serves none unless asked), and a footer column is left out only when it has no link, which happens only
behind a gate. One `ALLOWED` entry widened: `aria-allowed-role` on the phone menu's `<nav role="dialog">` (already
allowed for `phone-menu`) also for `owner-page-menu`, the same element. Every shot axe-green with contrast and target
size on otherwise.

## 14. The Linux baselines for section 13

On the PC in the Playwright image (`offload-runner:pw1.62.1`): a compare before (289 tests: the 273 earlier states
passed, the 16 new had no baseline), `--update-snapshots=missing` (289 passed; 16 files written, none of the 273
touched, byte for byte), then a compare against them. The Mac's own set: 289 passed. The Linux folder holds 289 PNGs,
33 MB (was 273, 32 MB).

## 15. The kitchen's reviews: 13 states added, 21 moved

| State | Looks | What it shows |
|---|---|---|
| `reviews` | 1280 light and dark (the whole page), 390 light and dark, 390 and 1280 Arabic | every published review of the demo's kitchen at `/reviews` (the reviews module's page): the average, the star bars, the four published reviews with the kitchen's replies, how they were checked; no kitchen filter (one kitchen) |
| `review-link` | 1280 light and dark, 390, 390 Arabic | the page a review e-mail's link opens (`/review#<code>&star=4`), for this morning's #2108: "How was it?", four stars chosen in the e-mail, the promise that a review is read first, the name it shows as |
| `k-reviews` | 1280 light and dark, 390 Arabic | the kitchen's Reviews tab (a manager's): the card that says asking is off, the waiting review, the tabs with their counts, the two switches |

Moved on purpose, each by the reviews block the home page now draws after its sections, outside every slot (the
newest three published reviews, the average and "See all 4 reviews", in the page's width as every home section is),
and nothing else:

| State | Why it moved |
|---|---|
| `home` 1280 light and dark | the whole page is shot: the block sits between "Find us" and the footer |
| `language-menu` 1280, `legal-band` 1280 dark, 390 and 390 Arabic, `owner-theme-footer` 1280 | scrolled to the footer: the block's last lines are above it in the frame |
| `owner-theme` 1280 light and dark | the whole page under the owner's theme: the block in the owner's colours |
| `<skin>-home` 1280 light and dark, `<skin>-legal-band` 1280, `<skin>-owner-theme` 1280 (Soft, Poster, Menu Board) | the same, inside each built-in skin (the block reads the skin's tokens) |

No other state moved: checkout says the review line and shows its box only while the kitchen asks for reviews, and the
demo's kitchen asks nobody (as every install starts), so the checkout states are as they were. Two contrast misses the
first run found were fixed, not allowed: the module's "See all" link is drawn in the order page's darker red
(`--accent-ink`, as every link on the page; the kitchen's red reads 4.35:1 as words), and the Reviews tab's "turn it on"
link is underlined inside its sentence. No `ALLOWED` entry was added; every new shot is axe-green with contrast and target
size on.

## 16. The Linux baselines for section 15

On the PC in the Playwright image: a compare before (302 tests: 268 passed, the 13 new had no baseline, the 21 above
moved), `--update-snapshots` for those 34 only (`-g` naming them), the PNGs copied back, then a full compare.
The first set drew the block out to both page edges (the block sits outside every slot, so no look gave it the page's
width); it was put in the page's width (`.jk-shell`) and the 27 shots it touches were made again the same way (the
review link and the Reviews tab did not move). The full compare after: 302 passed. The folder holds 302 PNGs (289
before, 13 added), 34 MB.

## 17. The reviews' review: 12 states added, 1 moved

| State | Looks | What it shows |
|---|---|---|
| `checkout-reviews` | 1280 light and dark, 390, 390 Arabic | a kitchen that asks for reviews (`checkout-reviews` preset: `reviews_on` and the kitchen's e-mail set): the line that it will e-mail once after the pickup, with one reminder, and the diner's "Don't ask me to review this order" |
| `home-reviews` | 390 light and dark, 390 and 1280 Arabic | the home page's reviews block, scrolled to (the whole-page shots reach it only at 1280 in English) |
| `review-link-thanks` | 1280, 390 Arabic | the review e-mail's page after Send |
| `k-reviews-hidden` | 1280, 390 Arabic | the kitchen's Hidden tab: the reason, and "Show it again" as the one move back |

Moved on purpose, by the fix of the same run, and nothing else:

| State | Why it moved |
|---|---|
| `k-reviews` 390 Arabic | a diner's title and words read their own direction ("Lemonade!" no longer drawn "!Lemonade"), the shown name is isolated ("Hana K."), and the tab counts are in the reader's digits |

`review-link` 390 Arabic changed too, under the compare's threshold, and was not remade: the promise line now isolates
the shown name, so the live page reads `“Rosa M.”.` while the baseline still draws `“Rosa M”..`.

On the PC in the Playwright image: a compare with `--update-snapshots=missing` (314 tests: 301 passed, the 12 new
written, `k-reviews` 390 Arabic moved), `--update-snapshots` for `k-reviews` 390 Arabic only (`-g`), the PNGs copied back, then a full compare: 314
passed. Every new shot is axe-green with contrast and target size on; no `ALLOWED` entry was added.

## 18. How new reviews go out, the filter's words and Delete: 4 states added (9 shots), 17 moved

| State | Looks | What it shows |
|---|---|---|
| `review-link-now` | 1280, 390 Arabic | the review e-mail's page where the kitchen publishes at once (`review-link-now` preset: `reviews_publish` hold): "It goes on our site now" |
| `review-link-now-thanks` | 1280, 390 Arabic | that page after Send: "It's on our site now." |
| `k-reviews-hold` | 1280 light and dark, 390 Arabic | the Reviews tab publishing at once, flagged ones held (`k-reviews-hold` preset): Tom B.'s review held, "Held for a manager: shouting.", and the three ways in the settings |
| `k-reviews-delete` | 1280, 390 Arabic | Delete opened on that review and pressed with no reason: the five reasons, "This can't be undone.", "Choose a reason first." |

Moved on purpose, and remade (17 shots):

| State | Why it moves |
|---|---|
| `k-reviews` (all three looks) | the one-time note "Reviews can now go up at once" above the reviews; a second waiting review (Tom B.) with the filter's advice under it; Delete on every card (the demo's manager stands in for the Super Admin and the Admin); the three ways under the switches; the "show" warning's new words (off now closes the public key too) |
| `k-reviews-hidden` (both looks) | the Waiting tab counts two |
| `review-link-thanks` (390 Arabic; 1280 held) | the review's title now fills its row, so an English title lines up with its body as the other lines do (the module's second version) |
| `review-link` (all four looks) | the form's control edges are the skin's control edge (3:1); the line "Shown as …" is gone, the promise under the form names the diner (the module's second version) |
| `reviews` (all six looks), `home-reviews` (390 Arabic) | the cards sit a little closer, and a title fills its row (the module's second version); the 1280 pages end 18 px sooner |

Made in the Playwright image on the PC: a compare with `--update-snapshots=missing` wrote the 9 new shots and listed
26 failures, the 9 written and the 17 above, each moved only in the review cards, forms and notes (looked at, before
and after). The 17 were taken from that run's actual shots. A state's screenshot comes before its axe sweep, so a full
compare against these baselines is what sweeps the 26 with axe (contrast and target size on): that compare, in the same
image, passed every shot, the 26 with them, and no `ALLOWED` entry was added. The promised name under the form keeps to
one line now (its spaces no-break); no shot moved.

## 19. Guests' points: 6 states added (19 shots), 10 moved

| State | Looks | What it shows |
|---|---|---|
| `points-held` | 1280 light and dark, 390, 390 Arabic | "Order again" with a reward swapped already: the reward with "Order something" and Undo, the points left |
| `points-swap` | 1280, 390 | the question before a swap: what it costs, what is left, how long the reward is good |
| `points-entries` | 1280, 390 Arabic | every point there was |
| `points-join` | 1280 light and dark, 390, 390 Arabic | somebody who has not joined: the rate, Join, the terms beside it |
| `checkout-points` | 1280 light and dark, 390, 390 Arabic | a member at checkout: "Swap and use now", and what the order brings |
| `checkout-reward` | 1280, 390, 390 Arabic | the reward on the order, with "Take it off" |

Moved on purpose, and remade: `history` (all four looks), `history-menu`, `history-replace`, `history-delete` and the
`board-`, `poster-` and `soft-history` shots. The demo's Kwame is a member now, so his points stand beside his orders
at 1280 (above them on a phone), and deleting the account says what happens to the points. No other state moved.

Made in the Playwright image on the PC with `--update-snapshots=changed`: 342 passed, each of the 29 swept by axe
(contrast and target size on), no `ALLOWED` entry added.

`offer-checking` moved too: while a code, a gift card or a reward is being asked about, "Order and pay" waits for the
price with it and says "Checking prices…". Taken from the visual run's actual shot; the other 341 passed.
