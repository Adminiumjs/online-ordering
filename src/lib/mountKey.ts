/**
 * A browser-storage key of THIS install of the order page.
 *
 * One Adminium may install the app once per database: the first install's
 * pages at `/apps/ordering/customer/`, a later one's at
 * `/apps/ordering/<slug>/customer/` — the same origin. Keys written by both
 * under one name would hand a diner of one restaurant the other's cart, last
 * order link and claim session. So a later install's keys carry its slug
 * (`online-ordering-cart:<slug>`).
 *
 * The bare mount keeps the key it always had, so the carts people already
 * hold survive the update. A mapped domain is its own origin (its own
 * storage), and the demo and a standalone build are not mounts at all: all
 * three keep the bare key too.
 */

import { mountBase, mountKey as keyAt } from "@adminiumjs/app-kit/staff";

export { mountBase, mountSuffix } from "@adminiumjs/app-kit/staff";

/**
 * The base Vite baked in; `/` where nothing did. Outside Vite (Playwright's
 * loader, plain node) `import.meta.env` is undefined and reading it throws.
 * Kept as the literal `import.meta.env.BASE_URL` so a build still swaps in
 * the string.
 */
function bakedBase(): string {
  try {
    return import.meta.env.BASE_URL;
  } catch {
    return "/";
  }
}

/** The mount this page was opened at; the baked base where there is no page (a test, a worker). */
function currentBase(): string {
  const baked = bakedBase();
  return typeof location === "undefined" ? baked : mountBase(baked, location.pathname);
}

/** `name` for the bare mount, `name:<slug>` for a later install's. */
export function mountKey(name: string, base: string = currentBase()): string {
  return keyAt(name, base);
}
