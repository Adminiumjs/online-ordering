/**
 * The real Adminium, for a hosted or standalone build: the kitchen's door
 * over the staff session (the staff surface), or the order page's over the
 * public API (the customer surface, or a standalone build's baked address
 * and key). Each build loads only its own side's door — the branch not taken
 * folds away with its imports — and the other side answers nothing.
 *
 * The screens' clock is the server's: the difference its config says is
 * kept, and "today" is never the device's. Nothing here falls back to
 * invented rows: a build with no Adminium to reach says so and stops.
 */
import { HOSTED, SURFACE_SIDE } from "../surface.ts";
import type { DinerPort, KitchenPort } from "./ports.ts";
import { deviceClock, type Sources } from "./sources.ts";
import { ApiError } from "./wire.ts";
import type { DinerServed } from "./adminiumDiner.ts";
import type { SurfaceConfig } from "../publicConfig.ts";

/** A failure the startup screen names by its kind. */
function failure(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

/** The side this build does not carry: every call answers that it is not offered here. */
function absent<T extends object>(side: string): T {
  return new Proxy({} as T, {
    get: () => () => Promise.reject(new ApiError(404, "NOT_OFFERED", `This build does not carry the ${side}.`)),
  });
}

/**
 * The staff config read again, for the minute's check that the kitchen is still signed in: a
 * config that says nobody is signed in is a sign-out, but no answer at all (the Wi-Fi, a restart,
 * a 5xx) is not — it throws, and the next check tries again.
 */
function reloadStaffConfig<T>(load: (options: { fetchImpl: typeof fetch }) => Promise<T | null>): () => Promise<T | null> {
  return async () => {
    let unanswered = false;
    const watched: typeof fetch = async (input, init) => {
      try {
        const res = await fetch(input, init);
        if (res.status >= 500) unanswered = true;
        return res;
      } catch (error) {
        unanswered = true;
        throw error;
      }
    };
    const cfg = await load({ fetchImpl: watched });
    if (cfg === null && unanswered) throw new ApiError(503, "UNREACHABLE", "Adminium did not answer.");
    return cfg;
  };
}

/**
 * What the order page's door starts from: the served config, a rehearsal's staff token (the config's `rehearsal`)
 * as the token its writes carry, and the order's own link key when one is known.
 */
export function dinerServed(served: SurfaceConfig, linkKey: string | undefined): DinerServed {
  const { rehearsal, ...door } = served;
  return {
    ...door,
    ...(rehearsal === undefined ? {} : { csrfToken: rehearsal.csrfToken }),
    ...(linkKey === undefined || linkKey === "" ? {} : { publicKeys: { ...served.publicKeys, link: linkKey } }),
  };
}

/** The server's clock, from the moment it said and the device's then. */
function skewOf(said: string | null | undefined): number {
  const at = typeof said === "string" ? Date.parse(said) : Number.NaN;
  return Number.isNaN(at) ? 0 : at - Date.now();
}

export async function liveSources(): Promise<Sources | Error> {
  if (HOSTED && SURFACE_SIDE === "staff") {
    const [{ loadStaffConfig }, { createSessionTransport }, { AdminiumKitchen }] = await Promise.all([
      import("../staffConnection.ts"),
      import("@adminiumjs/app-kit/staff"),
      import("./adminiumKitchen.ts"),
    ]);
    const staff = await loadStaffConfig();
    if (staff === null) {
      return failure("This Adminium did not answer the kitchen's configuration. It may be older than this app, or the app is not installed.", "NO_BACKEND");
    }
    if (staff.user === null || staff.csrfToken === null) {
      window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return failure("Signing in…", "SIGNING_IN");
    }
    const transport = createSessionTransport({
      tableOfRef: staff.tables,
      connectionId: staff.connectionId ?? undefined,
      installId: staff.installId,
      staff: { csrfToken: staff.csrfToken, timezone: staff.timezone, timezoneSource: staff.timezoneSource, serverTimezone: staff.serverTimezone, currency: staff.currency },
      refreshToken: async () => (await loadStaffConfig())?.csrfToken ?? null,
    });
    const kitchen = new AdminiumKitchen(transport, staff, { reload: reloadStaffConfig(loadStaffConfig) });
    return {
      diner: absent<DinerPort>("order page"),
      kitchen,
      clock: deviceClock(skewOf(staff.now)),
      zone: staff.timezone ?? "UTC",
      currency: staff.currency ?? "USD",
    };
  }

  /** An address's origin; the page's own for a same-origin config (`baseUrl: ""`) or anything that is no address. */
  const originOf = (base: string): string => {
    try {
      return new URL(base === "" ? window.location.href : base, window.location.href).origin;
    } catch {
      return window.location.origin;
    }
  };
  const [{ resolveSurfaceConfig }, { AdminiumDiner }] = await Promise.all([import("../publicConfig.ts"), import("./adminiumDiner.ts")]);
  const served = await resolveSurfaceConfig();
  // Adminium closed this surface with nothing to read by (its key taken back, its host's surface gone): the page says
  // so, in the visitor's language, and draws nothing else (`../diner/ClosedAlone.tsx`).
  if (served === "closed") return failure("This page is closed.", "SURFACE_CLOSED");
  if (served === null) {
    return failure(
      "This build has no backend configured. A hosted order page needs a key bound to it in Studio (or VITE_ADMINIUM_PUBLISHABLE_KEY baked at build time); a standalone build needs that and VITE_ADMINIUM_API_BASE_URL.",
      "NO_BACKEND",
    );
  }
  // A standalone build may bake the order's own link key beside the page's.
  const linkKey = served.publicKeys?.["link"] ?? import.meta.env.VITE_ADMINIUM_LINK_KEY;
  // The customer surface the page was served for (`../app/gate.ts`): one the owner switched off is behind its gate
  // from the start, and only what every surface keeps open is read.
  if (served.surface?.open === false) {
    const { setGate } = await import("../app/gate.ts");
    setGate("closed");
  }
  const diner = new AdminiumDiner(dinerServed(served, linkKey));
  try {
    const config = await diner.config();
    // A tab the kitchen's Skin pane opened as its preview takes the unsaved skin from it, and only from it: the order
    // page's own origin and the Adminium's it talks to, from the served config (`../app/preview.ts`). Never inside
    // Adminium's frame.
    if (SURFACE_SIDE !== "staff" && typeof window !== "undefined" && window.parent === window) {
      const { startSkinPreview } = await import("../app/preview.ts");
      startSkinPreview([window.location.origin, originOf(served.baseUrl)]);
    }
    // A preview or throwaway server's built-in skin, worn for this page load only (stored nowhere): it stands in for the
    // kitchen's saved choice; a preview tab's unsaved one and a skin package below still win.
    if (SURFACE_SIDE !== "staff") {
      const { takeServedLook } = await import("../diner/skins/served.ts");
      takeServedLook(served.look);
    }
    // The install's own skin, when it has one: loaded within the kit's budget or not at all, before the first paint.
    // An open tab asks the config again when it is shown: a skin taken away drops at once.
    if (SURFACE_SIDE !== "staff" && served.skin !== undefined) {
      const { bootSkin } = await import("../diner/skin/kit.tsx");
      await bootSkin(served.skin, async () => {
        const again = await resolveSurfaceConfig();
        return again === null || again === "closed" ? null : (again.skin ?? null);
      });
    }
    return {
      diner,
      kitchen: absent<KitchenPort>("kitchen"),
      clock: deviceClock(skewOf(config.now)),
      zone: config.timezone,
      currency: config.currency ?? "USD",
    };
  } catch (error) {
    const code = error instanceof ApiError ? error.code : "NO_BACKEND";
    return failure(error instanceof Error ? error.message : "The kitchen's page could not be reached.", code);
  }
}
