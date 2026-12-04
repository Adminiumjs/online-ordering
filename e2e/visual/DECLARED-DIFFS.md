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
history-menu and find-refused differ in 25, 2 and 1 pixels by 1/255 (the
accent's tint is now mixed from the accent, `color-mix`, where it was typed as
`rgba`). No baseline was remade for it.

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
