/**
 * The order page's frame: the sticky header (mark, name, navigation, the
 * open pill, theme, cart), the banner when online orders are off, the mobile
 * navigation, the footer with its language picker, and the toast.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "../components/Icon.tsx";
import { Bdi } from "../components/Bdi.tsx";
import { useI18n, nativeName, offeredTags, type LocaleTag } from "../i18n/index.tsx";
import { telHref } from "../lib/format.ts";
import { cartCount, setDrawer, useDiner } from "../state/diner.ts";
import { goDiner, setTheme, useUi, type DinerView } from "../state/ui.ts";
import { useFmt, useVenue } from "../app/venue.ts";
import { useDay, type DayFacts } from "./useDay.ts";
import { Toaster } from "../components/Toaster.tsx";
import { useAnnouncement, useBrand, useFooter } from "./skin/build.ts";
import { FREE_DINER_VIEWS } from "./skin/props.ts";
import { toSection, trackAnOrder } from "./skin/routes.ts";
import { LegalBand } from "./Legal.tsx";
import { Slot } from "./skin/slot.tsx";
import { THEME_BEHIND_MENU } from "./skins/behind.ts";
import { useWorn } from "./skins/worn.ts";
import { useOwnerPages } from "./OwnerPage.tsx";
import { useBehindGate, useDrawnView } from "./Gate.tsx";

/** The open pill's words and tone. */
export function useOpenPill(day: DayFacts): { label: string; tone: "pos" | "warn" | "info" | "neutral" } {
  const { t } = useI18n();
  const fmt = useFmt();
  if (day.paused) return { label: t("shell.pill.paused"), tone: "warn" };
  if (day.state === "open" || day.state === "noSlots") return { label: t("shell.pill.open", { time: fmt.wall(day.today, day.hours.closes) }), tone: "pos" };
  if (day.state === "later") return { label: t("shell.pill.later", { time: fmt.wall(day.today, day.hours.opens) }), tone: "info" };
  if (day.state === "closedToday") return { label: t("shell.pill.closedToday"), tone: "neutral" };
  if (day.nextOpen === null || day.nextHours === null) return { label: t("shell.pill.closed"), tone: "neutral" };
  const time = fmt.wall(day.nextOpen, day.nextHours.opens);
  return day.nextOpen === day.tomorrow ? { label: t("shell.pill.backTomorrow", { time }), tone: "neutral" } : { label: t("shell.pill.backOn", { day: fmt.weekday(day.nextOpen), time }), tone: "neutral" };
}

export function OpenPill({ day }: { day: DayFacts }) {
  const pill = useOpenPill(day);
  return (
    <span className={`jk-pill tone-${pill.tone}`}>
      <span className="jk-pill-dot" />
      {pill.label}
    </span>
  );
}

/** The kitchen's mark: an accent tile with its initial, its size and corners the kitchen's own (`--jn-mark-*`). */
export function Mark({ name }: { name: string }) {
  return (
    <span className="jn-mark" aria-hidden="true">
      {(name.trim()[0] ?? "·").toUpperCase()}
    </span>
  );
}

export { toSection, trackAnOrder } from "./skin/routes.ts";

function OffBanner({ day }: { day: DayFacts }) {
  const { t } = useI18n();
  const venue = useVenue();
  const view = useDrawnView();
  if (!day.paused || (view !== "home" && view !== "menu")) return null;
  const key = !day.online ? (venue.phone === null ? "shell.off.onlineNoPhone" : "shell.off.online") : venue.phone === null ? "shell.off.todayNoPhone" : "shell.off.today";
  const [before, after] = t(key, { phone: "\u0000" }).split("\u0000");
  return (
    <div className="jn-off" role="status">
      <div className="jk-shell">
        <div className="jn-off-row">
          <Icon name="power-off" size={16} />
          <span>
            {before}
            {venue.phone !== null && after !== undefined && (
              <a href={telHref(venue.phone)} className="jk-mono jn-off-phone">
                <Bdi>{venue.phone}</Bdi>
              </a>
            )}
            {after}
          </span>
        </div>
      </div>
    </div>
  );
}

function MobileMenu({ day }: { day: DayFacts }) {
  const { t } = useI18n();
  const venue = useVenue();
  const open = useUi((s) => s.mobileMenu);
  const view = useUi((s) => s.dinerView);
  const page = useUi((s) => s.page);
  const pages = useOwnerPages();
  const behind = useBehindGate();
  const count = useDiner((s) => cartCount(s.cart));
  const theme = useUi((s) => s.theme);
  // A skin whose header has no room for the theme switch on a phone (Soft, CD44) has it here instead.
  const themeHere = THEME_BEHIND_MENU.has(useWorn()) && typeof window !== "undefined" && window.innerWidth < 560;
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") useUi.setState({ mobileMenu: false });
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      back?.focus();
    };
  }, [open]);
  if (!open) return null;
  const close = () => useUi.setState({ mobileMenu: false });
  const all: { id: string; label: string; icon: Parameters<typeof Icon>[0]["name"]; go: () => void }[] = [
    { id: "home", label: t("shell.nav.home"), icon: "house", go: () => goDiner("home") },
    { id: "menu", label: t("shell.nav.menu"), icon: "utensils", go: () => goDiner("menu") },
    { id: "orders", label: t("shell.nav.orders"), icon: "rotate-ccw", go: () => goDiner("orders") },
    { id: "hours", label: t("shell.nav.hours"), icon: "clock", go: () => toSection("jn-hours") },
    { id: "findus", label: t("shell.nav.findUs"), icon: "map-pin", go: () => toSection("jn-findus") },
    { id: "large", label: t("shell.nav.large"), icon: "users", go: () => goDiner("large") },
    { id: "track", label: t("shell.nav.track"), icon: "radar", go: trackAnOrder },
  ];
  // A home page section the owner hid is no place to go to; behind a customer surface's gate, none of them is.
  const links = behind ? [] : all.filter((l) => (l.id === "hours" || l.id === "findus" ? venue.sections.includes(l.id) : true));
  // The kitchen's pages after its own places, as the header's nav names them.
  const owned = pages.map((p) => ({ id: `page:${p.address}`, label: p.title, icon: "layout-list" as const, go: () => goDiner("page", { page: p.address }) }));
  return (
    <div className="jn-pmenu-scrim" onClick={close}>
      <nav className="jn-pmenu"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={t("shell.nav.dialog")}
        onClick={(e) => e.stopPropagation()}
        style={{ animation: `${document.documentElement.dir === "rtl" ? "jn-drawer" : "jn-drawer-rtl"} .24s cubic-bezier(.2,.8,.2,1)` }}
      >
        <div className="jn-pmenu-top">
          <Mark name={venue.name} />
          <span className="jn-pmenu-name">{venue.name}</span>
          <button className="jn-gi jk-iconbtn is-sm jn-pmenu-close" onClick={close} aria-label={t("shell.nav.close")}>
            <Icon name="x" size={16} />
          </button>
        </div>
        <OpenPill day={day} />
        <div className="jn-pmenu-links">
          {[...links, ...owned].map((l) => {
            const on = view === l.id || (view === "page" && l.id === `page:${page ?? ""}`);
            return (
              <button key={l.id} className="jn-gi jn-pmenu-link" onClick={l.go} aria-current={on ? "page" : undefined} style={{ borderRadius: "var(--radius-control)", border: `1px solid ${on ? "var(--border)" : "transparent"}`, background: on ? "var(--accent-soft)" : "transparent", color: on ? "var(--accent-ink)" : "var(--fg)" }}>
                <Icon name={l.icon} size={16} />
                {l.label}
              </button>
            );
          })}
          {themeHere && (
            <button className="jn-gi jn-pmenu-link" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} style={{ borderRadius: "var(--radius-control)", border: "1px solid transparent", background: "transparent", color: "var(--fg)" }}>
              <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
              {t("shell.theme")}
            </button>
          )}
        </div>
        <button className="jn-btn jn-pmenu-cart" onClick={() => { close(); setDrawer(true); }}>
          <Icon name="shopping-bag" size={17} />
          {count > 0 ? t("shell.cart.mobile", { count }) : t("shell.cart.mobileEmpty")}
        </button>
      </nav>
    </div>
  );
}

export function LanguagePicker({ up = true }: { up?: boolean }) {
  const { t, locale, setLocale } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current !== null && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    box.current?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]')?.focus();
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div className="jn-lang" ref={box}>
      <button className="jn-gi jn-lang-btn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label={t("shell.language")}>
        <Icon name="languages" size={14} />
        <span lang={locale}>{nativeName(locale)}</span>
        <Icon name={up ? "chevron-up" : "chevron-down"} size={12} />
      </button>
      {open && (
        <div role="menu" aria-label={t("shell.language")} style={{ position: "absolute", insetInlineStart: 0, ...(up ? { insetBlockEnd: 40 } : { insetBlockStart: 40 }), zIndex: 20, width: 190, padding: 5, borderRadius: "var(--radius-block)", background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--jn-shadow-menu)", display: "flex", flexDirection: "column", gap: 2 }}>
          {offeredTags().map((tag: LocaleTag) => {
            const on = tag === locale;
            return (
              <button key={tag} className="jn-gi jn-lang-item" role="menuitemradio" aria-checked={on} lang={tag} onClick={() => { setLocale(tag); setOpen(false); }} style={{ fontWeight: on ? "var(--weight-heavy)" : "var(--weight-semibold)", background: on ? "var(--accent-soft)" : "transparent", color: on ? "var(--accent-ink)" : "var(--fg)" }}>
                <span>{nativeName(tag)}</span>
                {on && <Icon name="check" size={13} style={{ marginInlineStart: "auto" }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The order page's free screens: what a look may restyle. Every other screen is a rules screen (prices, the order, the diner's own). */
export const FREE_VIEWS: ReadonlySet<DinerView> = new Set<DinerView>(FREE_DINER_VIEWS);

/** The page's main, or a plain box round a screen that draws its own. */
function Main({ own, children, ...rest }: { own: boolean; children: ReactNode; className: string; "data-kit-rules-main"?: string }) {
  return own ? <div {...rest}>{children}</div> : (
    <main id="main" {...rest}>
      {children}
    </main>
  );
}

export function DinerShell({ children }: { children: ReactNode }) {
  const day = useDay();
  // The screen drawn: behind a customer surface's gate, the gate's (a rules screen) or the sign-in.
  const view = useDrawnView();
  const sheetUp = useDiner((s) => s.drawer || s.sheet !== null);
  const brand = useBrand();
  const footer = useFooter(day);
  const announcement = useAnnouncement();
  return (
    <div className="jn-page">
      {/* The owner's one line above the header, on every screen (contract 1.2): never inside the header's slot. */}
      {announcement === null ? null : <Slot id="announcement" props={announcement} />}
      <Slot id="header" props={{ brand }} />
      <OffBanner day={day} />
      {/* A rules screen's main is the kit's too (`data-kit-rules-main`): no slot inside it, and under a skin the page's own faces. */}
      {/* The review e-mail's page draws its own <main id="main"> (the reviews module's): one main, the skip link's. */}
      <Main own={view === "review"} className={FREE_VIEWS.has(view) ? "jn-page-main" : "jk-rules jn-page-main"} {...(FREE_VIEWS.has(view) ? {} : { "data-kit-rules-main": "" })}>
        {children}
      </Main>
      <Slot id="footer" props={footer} />
      {/* The legal band: after the footer, outside every slot, so no look can hide it; only the pages the kitchen wrote. */}
      <LegalBand />
      <MobileMenu day={day} />
      <Toaster raised={sheetUp} />
    </div>
  );
}
