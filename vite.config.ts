import { adminiumApp } from "@adminiumjs/app-kit/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type UserConfig } from "vite";
import type { InlineConfig } from "vitest/node";

import { CARD_MESSAGES, DEMO_CARD } from "./src/demo/card.ts";
import { MESSAGES } from "./src/i18n/messages/index.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./src/surface-nav.ts";

// https://vite.dev/config/
// `base` defaults to "/". The `build:demo` script overrides it with
// --base=/demo/online-ordering/app/ so the app can be served from the website's
// demo sub-path.
/*
 * The suite's settings sit beside the build's. Vitest carries its own Vite, so
 * its `test` key is typed here rather than by its augmentation of that copy.
 */
/** The app's own build flag beside the kit's: the order's link key a standalone build may bake in. */
const APP_FLAGS = ["VITE_ADMINIUM_LINK_KEY"];

const config: UserConfig & { test: InlineConfig } = {
  plugins: [
    react(),
    /*
     * The kit's plugin: every build flag defined, the app's own order-link key
     * among them (so `SURFACE_SIDE`, `HOSTED` and `DEMO` in `src/surface.ts`
     * fold in every build, and a hosted build bakes in no key), the hosted dev
     * proxy (`/api` back to the local Adminium `ADMINIUM_DEV_API` names),
     * `surface.json` beside a surface build's index from the same nav the app
     * routes with, and `demo.json` beside the demo build only: this app's
     * screens, shortcuts, people, clock and add-ons, in the card's eight
     * languages.
     */
    adminiumApp({
      flags: APP_FLAGS,
      emit: {
        surface: { appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: MESSAGES },
        demo: { ...DEMO_CARD, messages: CARD_MESSAGES },
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        /*
         * Two vendor chunks. React barely changes between releases and the
         * icon set is the biggest dependency, so splitting them keeps the app
         * chunk under Rollup's 500 kB warning and lets a browser reuse both
         * across deploys.
         */
        manualChunks: {
          react: ["react", "react-dom", "react-dom/client"],
          icons: ["lucide-react"],
        },
      },
    },
  },
  // A screen test draws the whole kitchen, and the kit's shared suites run the published validator over the whole
  // manifest: on a loaded machine either takes more than vitest's 5 s. A contract test sets its own, longer.
  test: { testTimeout: 30_000 },
};

export default defineConfig(config);
