// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THIS APP'S WORDS: WHERE THEY WERE, AND WHICH FILES ARE WHICH SIDE'S.
 *
 * `convert.mjs` reads this. The other scripts here are the same in every app;
 * an app that copies them writes its own of this file.
 */
export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtime wrote each language's `|` forms in before the folder (its
   * `PLURAL_ORDER`): a word moves with every category given the form that runtime showed (`pipe.mjs`).
   */
  pluralOrder: {
    'en-US': ['one', 'other'],
    'de-DE': ['one', 'other'],
    'fr-FR': ['one', 'other'],
    'da-DK': ['one', 'other'],
    'cs-CZ': ['one', 'few', 'other'],
    'zh-CN': ['other'],
    'zh-TW': ['other'],
    'ar-EG': ['zero', 'one', 'two', 'few', 'many', 'other'],
  },

  /** The screens' words before the folder: area modules, every language in one (layout `areas`), in the registry's order. */
  screens: { layout: 'areas', dir: 'src/i18n/strings', areas: ['shell', 'diner', 'kitchen', 'payments', 'law', 'skin', 'surface'] },

  /** The manifest's labels before the folder: modules keyed by the English label (layout `english-keyed`). */
  manifest: {
    layout: 'english-keyed',
    modules: [
      { file: 'src/manifest/words.ts', name: 'WORDS' },
      { file: 'src/manifest/words-theme.ts', name: 'THEME_WORDS' },
    ],
  },

  /** The source files a key is looked for in, and those that name nothing (tests, the words' own modules, test kits). */
  scan: { root: 'src', skip: ['src/i18n', 'src/manifest', 'src/testing', 'src/contract'] },

  /**
   * The files only one side draws. The order page is the customer side, the kitchen the staff side; every other
   * file (the shell, the shared state, the components) may be drawn by either, so its words are `shared`.
   */
  sides: {
    customer: [
      'src/diner/',
      'src/app/DinerApp.tsx',
      'src/state/diner.ts',
      'src/state/track.ts',
      'src/state/large.ts',
      'src/state/reorder.ts',
      'src/state/account.ts',
      'src/state/legal.ts',
      'src/state/pages.ts',
      'src/demo/diner.ts',
    ],
    staff: ['src/kitchen/', 'src/screens/', 'src/state/kitchen.ts', 'src/demo/kitchen.ts', 'src/app/kitchenLook.ts'],
  },

  /** The review ledger before the folder, and where each surface's words are now. */
  status: {
    from: 'src/i18n/review-status.json',
    what: {
      screens: 'translations/staff, customer and shared — the order page and the kitchen',
      manifest: "translations/manifest — the dashboard's labels for this app",
      legal: '@adminiumjs/legal-kit, placed by src/legal/texts.ts — the locked legal lines: the order button, no right of withdrawal, the legal guarantee',
    },
  },

  /** Keys the folder's `index.json` names as locked, read on signed-out screens, or announced: none of this app's own. */
  locked: [],
  sensitive: [],
  accessibleNames: [],
};
