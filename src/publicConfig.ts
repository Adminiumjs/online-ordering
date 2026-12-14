/**
 * The order page's config: the baked base URL and key win; a hosted customer
 * build asks Adminium for `surface-config.json` at its own mount (an instance
 * or a mapped domain answers with its own key); neither is null, and the
 * not-connected screen is drawn. The reading is the public client's
 * (`@adminiumjs/public-client/config`); what is the order page's is here: its
 * looks, its Landing pages in the site format (`pages=2`), and the operator's
 * name and words the document carries.
 */
import { resolveCustomerConfig, type CustomerConfig } from "@adminiumjs/public-client/config";

import { pagesOf, type PagesAt } from "./app/pages.ts";
import { isSkinId, type SkinId } from "./diner/skins/looks.ts";
import { setAppName } from "./i18n/ambient.ts";
import { setServedWords } from "./i18n/served.ts";
import { HOSTED, SURFACE_SIDE } from "./surface.ts";

/**
 * The checked config. `look` is one of the order page's built-in skins a preview or throwaway server names for this
 * page load; `pages` is where this install's live Landing pages are read; `surface` is the customer surface the page
 * was served for (`app/gate.ts`); `rehearsal` carries the CSRF token of someone who manages payments while they
 * rehearse the checkout.
 */
export type SurfaceConfig = CustomerConfig<SkinId, PagesAt>;

/** Test seams only: production call sites pass nothing. */
export interface ResolveSurfaceConfigOptions {
  baked?: { baseUrl?: string | undefined; publishableKey?: string | undefined };
  /** Defaults to `HOSTED && SURFACE_SIDE === "customer"` (build-time facts). */
  hostedCustomer?: boolean;
  /** Defaults to `import.meta.env.BASE_URL`, instance-adjusted from the page's path; a base given is asked as it is. */
  base?: string;
  pathname?: string;
  /** Defaults to the page's own origin. */
  origin?: string;
  fetchImpl?: typeof fetch;
}

export function resolveSurfaceConfig(opts: ResolveSurfaceConfigOptions = {}): Promise<SurfaceConfig | "closed" | null> {
  return resolveCustomerConfig<SkinId, PagesAt>({
    baked: opts.baked ?? { baseUrl: import.meta.env.VITE_ADMINIUM_API_BASE_URL, publishableKey: import.meta.env.VITE_ADMINIUM_PUBLISHABLE_KEY },
    hosted: opts.hostedCustomer ?? (HOSTED && SURFACE_SIDE === "customer"),
    base: opts.base ?? import.meta.env.BASE_URL,
    // A base a test names is asked as it is: read against itself, it is its own mount.
    pathname: opts.pathname ?? opts.base,
    origin: opts.origin,
    fetch: opts.fetchImpl,
    // The order page reads its Landing pages in the site format (kit 1.3), so a server with sites names them.
    query: "pages=2",
    look: (value) => (isSkinId(value) ? value : null),
    pages: pagesOf,
    onDocument: (doc) => {
      // A mapped storefront domain renders the operator's name, not the sample's.
      setAppName(doc["appName"] as string | null | undefined);
      setServedWords(doc, "customer");
    },
  });
}
