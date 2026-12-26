// SPDX-License-Identifier: MIT
/**
 * THIS APP'S WORDS: WHERE THEY WERE, AND WHICH FILES ARE WHICH SIDE'S.
 *
 * `adminium-app words` (the kit's) reads this. The screens' words and the
 * manifest's labels are the folder's own now: no old files are left to read.
 */
export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtime wrote each language's `|` forms in before the folder (its
   * `PLURAL_ORDER`): a word moves with every category given the form that runtime showed.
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
      'src/state/points.ts',
      'src/demo/diner.ts',
      'src/demo/points.ts',
    ],
    staff: ['src/kitchen/', 'src/screens/', 'src/state/kitchen.ts', 'src/demo/kitchen.ts', 'src/app/kitchenLook.ts'],
  },

  /** Keys the folder's `index.json` names as locked, read on signed-out screens, or announced: none of this app's own. */
  locked: [],
  sensitive: [],
  accessibleNames: [],
};
