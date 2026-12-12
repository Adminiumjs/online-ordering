/**
 * Served-not-baked customer configuration.
 *
 * A HOSTED customer surface no longer needs its publishable key baked at build
 * time: Adminium serves `surface-config.json` beside the bundle — the newest
 * live key BOUND to this app in Studio — so rotating a key is Studio + reload,
 * zero rebuilds. The document is exactly as public as the bundle that fetches
 * it; a publishable key in a public JS file was always the design.
 *
 * ─── Resolution order, and why ───────────────────────────────────────────────
 *
 *   1. Baked `VITE_ADMINIUM_API_BASE_URL` + `VITE_ADMINIUM_PUBLISHABLE_KEY`.
 *      Standalone (connected) builds bake; hosted builds stop needing to.
 *      Baked wins so an operator who deliberately pinned a key keeps exactly
 *      the behaviour they pinned.
 *   2. Hosted customer: fetch the config document. The URL is built from
 *      `import.meta.env.BASE_URL` (`/apps/<key>/customer/`), NOT a relative
 *      `./surface-config.json` — a relative fetch resolves against the
 *      DOCUMENT URL, so any deep screen (`…/customer/track/42`, or `/track`
 *      on a mapped domain) would ask for the wrong path. The base-derived
 *      absolute path is correct under BOTH placements: path-hosted directly,
 *      and domain-hosted through the host-agnostic `/apps/*` pass-through.
 *   3. Neither → null, and the app's existing hard-stop renders the legible
 *      not-connected screen — the app's one failure surface. Never a
 *      silent demo.
 *
 * `baseUrl: ""` in the served document means "this same origin"; it is
 * normalized here, in the one synced place, so no splice re-derives it.
 */

import { surfaceOf, type ServedSurface } from "./app/gate.ts";
import { isSkinId, type SkinId } from "./diner/skins/looks.ts";
import { pagesOf, type PagesAt } from "./app/pages.ts";
import { setAppName } from "./i18n/ambient.ts";
import { setServedWords } from "./i18n/served.ts";
import { HOSTED, SURFACE_SIDE } from "./surface.ts";
// The mount-path math lives with the staff resolver because that is the one
// module every app in the fleet has; it is not staff-specific.
import { configBase } from "./staffConnection.ts";

export interface SurfaceConfig {
  /** Absolute origin to call, never empty once resolved. */
  baseUrl: string;
  publishableKey: string;
  /**
   * The app's tables' real names by their short ones, when Adminium named them
   * at install (`reservations` → `pos_reservations`) — what the app's public
   * refs are called. Absent for a baked build and an older server.
   */
  tables?: Record<string, string>;
  /**
   * The app's other browser keys, by what they open (`handover` — a shared
   * link's own key), when Adminium serves them. Absent for a baked build, an
   * app with none and an older server.
   */
  publicKeys?: Record<string, string>;
  /**
   * The staff session's CSRF token, handed by the customer side's config only
   * to someone who manages payments while they rehearse the checkout on this
   * address: their writes carry it. Absent for everyone else.
   */
  csrfToken?: string;
  /**
   * This install's own skin package, as the config's `skin` entry hands it
   * (Adminium 0.3.82+, only to an install whose build speaks a skin
   * contract): the skin kit checks it before anything is drawn. Absent when
   * the install wears none.
   */
  skin?: unknown;
  /**
   * One of the order page's built-in skins, by id, as a preview or throwaway server names it (`look`):
   * worn for this page load instead of the kitchen's choice, stored nowhere. A skin package still draws over it.
   * Absent for an id the page does not know, a non-string or "".
   */
  look?: SkinId;
  /**
   * Where this install's live Landing pages are read (`_pages/`), while Adminium serves any to it (the config's
   * `pages`, the Landing pages add-on attached): two paths on the page's host. Absent: the order page shows none.
   */
  pages?: PagesAt;
  /**
   * The customer surface the page was served for (Adminium 0.3.83+): who may open it, and whether it is open
   * (`app/gate.ts`). Absent: one surface, open to all, as the order page always was.
   */
  surface?: ServedSurface;
}

/** Test seams only — production call sites pass nothing. */
export interface ResolveSurfaceConfigOptions {
  baked?: { baseUrl?: string | undefined; publishableKey?: string | undefined };
  /** Defaults to `HOSTED && SURFACE_SIDE === "customer"` (build-time facts). */
  hostedCustomer?: boolean;
  /** Defaults to `import.meta.env.BASE_URL`, instance-adjusted. */
  base?: string;
  /** Defaults to `window.location.pathname`; only used to detect an instance. */
  pathname?: string;
  /** Defaults to `window.location.origin`. */
  origin?: string;
  fetchImpl?: typeof fetch;
}

export async function resolveSurfaceConfig(
  opts: ResolveSurfaceConfigOptions = {},
): Promise<SurfaceConfig | "closed" | null> {
  const baked = opts.baked ?? {
    baseUrl: import.meta.env.VITE_ADMINIUM_API_BASE_URL,
    publishableKey: import.meta.env.VITE_ADMINIUM_PUBLISHABLE_KEY,
  };
  if (
    typeof baked.baseUrl === "string" &&
    baked.baseUrl !== "" &&
    typeof baked.publishableKey === "string" &&
    baked.publishableKey !== ""
  ) {
    return { baseUrl: baked.baseUrl, publishableKey: baked.publishableKey };
  }

  const hostedCustomer = opts.hostedCustomer ?? (HOSTED && SURFACE_SIDE === "customer");
  if (!hostedCustomer) return null;

  /*
   * Instance-aware: the same customer bundle is served at
   * `/apps/<key>/customer/` and at `/apps/<key>/<slug>/customer/`, and those
   * two answer with DIFFERENT keys — one per database. Reading the baked base
   * here would make every instance fetch the root's key and quietly serve the
   * wrong business's data, which is the exact failure instances exist to avoid.
   */
  const base =
    opts.base ??
    configBase(import.meta.env.BASE_URL, opts.pathname ?? window.location.pathname);
  const doFetch = opts.fetchImpl ?? fetch;
  try {
    // `no-store` end to end: the server marks the reply uncacheable and the
    // request must not resurrect one — a rotated key must land on reload.
    // `?pages=2`: the order page reads its Landing pages in the site format (kit 1.3), so a server with sites names them.
    const res = await doFetch(`${base}surface-config.json?pages=2`, { cache: "no-store" });
    // A surface Adminium closed with nothing to serve (its key taken back, its host's surface gone): said, not a failure.
    if (!res.ok) return (await closedAnswer(res)) ? "closed" : null;
    const doc: unknown = await res.json();
    if (doc === null || typeof doc !== "object") return null;
    // Carried on the customer document too: a mapped storefront domain renders
    // the operator's name, not the sample's.
    setAppName((doc as { appName?: unknown }).appName as string | null | undefined);
    // Where the words people changed are read, and the server's own languages (Adminium 0.3.99).
    setServedWords(doc, "customer");
    const key = (doc as { publishableKey?: unknown }).publishableKey;
    if (typeof key !== "string" || key === "") return null;
    const served = (doc as { baseUrl?: unknown }).baseUrl;
    const baseUrl =
      typeof served === "string" && served !== ""
        ? served
        : (opts.origin ?? window.location.origin);
    const tables = tablesOf((doc as { tables?: unknown }).tables);
    const publicKeys = tablesOf((doc as { publicKeys?: unknown }).publicKeys);
    const rehearsal = (doc as { rehearsal?: { csrfToken?: unknown } | null }).rehearsal;
    const csrfToken = typeof rehearsal?.csrfToken === "string" && rehearsal.csrfToken !== "" ? rehearsal.csrfToken : null;
    const skin = (doc as { skin?: unknown }).skin;
    const pages = pagesOf((doc as { pages?: unknown }).pages);
    // A preview or throwaway server's built-in skin: one of the page's own ids, or nothing.
    const look = (doc as { look?: unknown }).look;
    const surface = surfaceOf((doc as { surface?: unknown }).surface);
    return {
      baseUrl,
      publishableKey: key,
      ...(tables === null ? {} : { tables }),
      ...(publicKeys === null ? {} : { publicKeys }),
      ...(csrfToken === null ? {} : { csrfToken }),
      ...(skin === undefined || skin === null ? {} : { skin }),
      ...(isSkinId(look) ? { look } : {}),
      ...(pages === null ? {} : { pages }),
      ...(surface === null ? {} : { surface }),
    };
  } catch {
    // Network failure, or the SPA fallback answered with HTML (an instance
    // whose server predates the config route): both are "not configured".
    return null;
  }
}

/** A map of strings to strings (`tables`, `publicKeys`), or null — anything else is ignored. */
function tablesOf(value: unknown): Record<string, string> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [short, real] of Object.entries(value as Record<string, unknown>)) {
    if (typeof real === "string" && real !== "") out[short] = real;
  }
  return Object.keys(out).length === 0 ? null : out;
}

/** Is this the config's answer for a surface Adminium closed with nothing to serve (`503 SURFACE_CLOSED`)? */
async function closedAnswer(res: Response): Promise<boolean> {
  if (res.status !== 503) return false;
  try {
    const body = (await res.json()) as { error?: { code?: unknown } } | null;
    return body?.error?.code === "SURFACE_CLOSED";
  } catch {
    return false;
  }
}
