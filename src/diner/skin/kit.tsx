/**
 * A KITCHEN'S OWN SKIN PACKAGE, WORN BY THE ORDER PAGE.
 *
 * Adminium hands an install's skin in its customer `surface-config.json`
 * (`skin`): one kitchen's own look, as data, written for this build's contract
 * (`public/skin-contract.json`). The start-up is the skin kit's
 * (`createSkinBoot`), the same in every app; what is the kitchen's is said
 * here:
 *
 *   - its hosts (`hosts.tsx`: the nav, the phone menu's button, the open pill,
 *     the theme switch, the cart, the language menu and the VAT line), its
 *     icons (`../../components/Icon.tsx`), its links (a route id followed by
 *     the page's own navigation, its address under the page's mount for a new
 *     tab);
 *   - the screens a skin may dress (`FREE_DINER_VIEWS`: home, the menu and
 *     not-found). Every other screen is a rules screen, a screen added later
 *     too, until it is named there.
 *
 * `bootSkin` loads the skin within the kit's budget or not at all, before the
 * first paint; `?skin=off` never loads one. Whatever fails (a package that
 * doesn't fit the contract, a file that can't be read, the budget) is said in
 * the console and the page draws the kitchen's own look; Studio in the
 * dashboard says the same to the owner, before a skin is worn and after.
 *
 * NEVER IN THE DEMO: only the order page's start on a real Adminium
 * (`../../data/live.ts`) calls it, and only with a served config.
 */
import type { SkinContract } from "@adminiumjs/skin-kit";
import { createSkinBoot, type SkinBoot, type SkinBootOptions } from "@adminiumjs/skin-kit/boot";
import type { SkinLinkProps } from "@adminiumjs/skin-kit/react";
import { useCallback, type MouseEvent, type ReactNode } from "react";

import CONTRACT_JSON from "../../../public/skin-contract.json" with { type: "json" };
import { Icon, type IconName } from "../../components/Icon.tsx";
import { useI18n } from "../../i18n/index.tsx";
import { SURFACE_NAV, SURFACE_PARAMS } from "../../surface-nav.ts";
import { pathForParam, surfaceBase } from "@adminiumjs/app-kit/url";
import { HOST_DRAWERS } from "./hosts.tsx";
import { FREE_DINER_VIEWS, HOSTS, screenName, type HostId, type SlotId } from "./props.ts";
import { DISH_PREFIX, follow, MENU_PREFIX, pageOf, routeOf } from "./routes.ts";
import { WORDS } from "./slot.tsx";

/** The contract this build speaks: the same file is served beside `index.html`, where Adminium reads it. */
export const CONTRACT = CONTRACT_JSON as unknown as SkinContract;

/** One of the page's icons where a skin draws one (the kit only asks for names the contract lists). */
export function renderIcon(name: string, className: string | undefined): ReactNode {
  return (
    <span className={className === undefined ? "jn-skin-icon" : `jn-skin-icon ${className}`} aria-hidden="true">
      <Icon name={name as IconName} />
    </span>
  );
}

/**
 * The path under the page's mount a route id opens, or null for none of the page's: its screen's own path; a menu
 * section, a dish and ordering ahead the menu's; the hours and finding the kitchen the home page's; following an
 * order the page that finds one (this device's last order is not an address); a page of the kitchen's its own,
 * `pages/<address>`.
 */
export function pathOfRoute(to: string): string | null {
  if (routeOf(to) === null) return null;
  const page = pageOf(to);
  if (page !== null) return pathForParam(SURFACE_PARAMS, "page", page);
  // A legal page has its own address, `legal/<page>` (contract 1.1).
  if (to === "legal-notice" || to === "terms" || to === "privacy") return pathForParam(SURFACE_PARAMS, "legal", to);
  const view = to.startsWith(MENU_PREFIX) || to.startsWith(DISH_PREFIX) || to === "preorder" ? "menu" : to === "hours" || to === "find-us" ? "home" : to === "track" ? "find" : to === "gift-card" ? "giftCard" : to;
  const entry = SURFACE_NAV.find((e) => e.side === "customer" && e.view === view);
  return entry === undefined ? null : entry.path;
}

const plainClick = (e: MouseEvent): boolean => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);

/**
 * A skin's link. A route id is the page's own navigation on a plain click, and its address under the page's mount
 * otherwise (a new tab, a copied link); an address the page checked (`mailto:`, `https:`) or a part of the page
 * (`#sk-…`) is drawn as it is; a route id the page doesn't know draws its words with no link.
 */
export function SkinLink({ to, external, className, label, children }: SkinLinkProps): ReactNode {
  const named = { ...(className === undefined ? {} : { className }), ...(label === undefined ? {} : { "aria-label": label }) };
  if (external || to.startsWith("#")) {
    return (
      <a href={to} {...named} {...(external ? { rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  }
  const path = pathOfRoute(to);
  if (path === null) return <span {...named}>{children}</span>;
  const href = `${surfaceBase(window.location.pathname, import.meta.env.BASE_URL)}${path}`;
  return (
    <a
      href={href}
      {...named}
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        follow(to);
      }}
    >
      {children}
    </a>
  );
}

/**
 * A skin start-up for the order page, the kit's: its hosts, icons, links and the screens a skin may dress. `more` is
 * for tests only (the loader's options, where it says why, what a newer skin does, how often a tab asks again).
 */
export function makeSkinBoot(more: Pick<SkinBootOptions, "loadOptions" | "log" | "onNewer" | "rereadMs"> = {}): SkinBoot {
  return createSkinBoot(CONTRACT, {
    // Each host read as it draws, not as this module loads: the nav host names the kitchen's pages (`../OwnerPage.tsx`,
    // which wears this module's `SKIN`), so the two load in either order.
    hosts: Object.fromEntries(HOSTS.map((id: HostId) => [id, () => HOST_DRAWERS[id]()])) as typeof HOST_DRAWERS,
    icon: renderIcon,
    free: FREE_DINER_VIEWS.map(screenName),
    viewName: screenName,
    renderLink: (props) => <SkinLink {...props} />,
    ...more,
  });
}

/** The order page's one skin start-up. */
export const SKIN: SkinBoot = makeSkinBoot();

/** Load and apply the config's skin, once, before the first paint. Never throws: any failure is the kitchen's own look. */
export const bootSkin = (entry: unknown, reread?: () => Promise<unknown>): Promise<void> => SKIN.boot(entry, reread);

/** Whether a diner screen's main content keeps the kitchen's own faces: every screen but the free ones. */
export const isRulesScreen = (view: string): boolean => SKIN.isRulesScreen(view);

/** Give every slot below the loaded skin, for this screen, in the diner's language. */
export function KitchenSkin({ view, children }: { view: string; children: ReactNode }): ReactNode {
  const { locale, t } = useI18n();
  // A slot's own words, read as it draws, in the language set now: the provider draws again when it changes.
  const words = useCallback((slot: string): Readonly<Record<string, string>> => (WORDS as Record<string, ((tt: typeof t) => Record<string, string>) | undefined>)[slot as SlotId]?.(t) ?? {}, [t]);
  return (
    <SKIN.Provider view={view} language={locale} words={words}>
      {children}
    </SKIN.Provider>
  );
}
