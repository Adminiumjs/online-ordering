/**
 * THE PAGE'S OWN CONTROLS A SLOT MAY PLACE, IN ONE PLACE.
 *
 * A skin draws the header, the footer and the home page from data, but it
 * never draws the nav, the phone menu's button, the open pill, the theme
 * switch, the cart, the language menu or the "Prices include VAT." line:
 * those are the page's, with their behaviour, their words and their
 * accessibility, and a slot only says where each one goes. The kitchen's own
 * look places them where they always were: the nav (wide) or the phone menu's
 * button (narrow), the open pill (wide), the theme switch and the cart in the
 * header; the open pill again on today's card; the language menu in the
 * footer; the VAT line under the featured dishes' title. The phone menu itself
 * stays the page's (`../Shell.tsx`), out of every slot.
 */
import { HOST_OFF } from "@adminiumjs/skin-kit/react";
import type { ReactNode } from "react";

import { Icon } from "../../components/Icon.tsx";
import { useI18n } from "../../i18n/index.tsx";
import { cartCount, setDrawer, useDiner } from "../../state/diner.ts";
import { goDiner, setTheme, useUi } from "../../state/ui.ts";
import { lawOf } from "../../lib/vat.ts";
import { VatNote } from "../law.tsx";
import { LanguagePicker, OpenPill } from "../Shell.tsx";
import { useDay } from "../useDay.ts";
import { useVenue } from "../../app/venue.ts";
import { useOwnerPages } from "../OwnerPage.tsx";
import { useBehindGate } from "../Gate.tsx";
import type { HostId } from "./props.ts";
import { toSection, trackAnOrder } from "./routes.ts";

function NavHost() {
  const { t } = useI18n();
  const view = useUi((s) => s.dinerView);
  const page = useUi((s) => s.page);
  const shown = useVenue().sections;
  const pages = useOwnerPages();
  const behind = useBehindGate();
  const all: { id: string; label: string; current: boolean; go: () => void }[] = [
    { id: "menu", label: t("shell.nav.menu"), current: view === "menu", go: () => goDiner("menu") },
    { id: "hours", label: t("shell.nav.hours"), current: false, go: () => toSection("jn-hours") },
    { id: "findus", label: t("shell.nav.findUs"), current: false, go: () => toSection("jn-findus") },
    { id: "orders", label: t("shell.nav.orders"), current: view === "orders", go: () => goDiner("orders") },
    { id: "track", label: t("shell.nav.track"), current: view === "track" || view === "find", go: trackAnOrder },
  ];
  // A home page section the owner hid is no place to go to; behind a customer surface's gate, none of them is.
  const links = behind ? [] : all.filter((l) => (l.id === "hours" || l.id === "findus" ? shown.includes(l.id) : true));
  // The kitchen's pages after its own places: the live Landing pages, then the worn skin package's own.
  const owned = pages.map((p) => ({ id: `page:${p.address}`, label: p.title, current: view === "page" && page === p.address, go: () => goDiner("page", { page: p.address }) }));
  return (
    <nav className="jn-head-nav" aria-label={t("shell.nav.label")}>
      {[...links, ...owned].map((l) => (
        <button key={l.id} className="jn-nav jn-head-link" onClick={l.go} aria-current={l.current ? "page" : undefined}>
          {l.label}
        </button>
      ))}
    </nav>
  );
}

function MenuHost() {
  const { t } = useI18n();
  return (
    <button className="jn-gi jk-iconbtn jn-head-menu" onClick={() => useUi.setState({ mobileMenu: true })} aria-label={t("shell.nav.open")}>
      <Icon name="menu" size={18} />
    </button>
  );
}

function OpenHost() {
  const day = useDay();
  return <OpenPill day={day} />;
}

function ThemeHost() {
  const { t } = useI18n();
  const theme = useUi((s) => s.theme);
  return (
    <button className="jn-gi jk-iconbtn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={t("shell.theme")}>
      <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
    </button>
  );
}

function CartHost() {
  const { t } = useI18n();
  const count = useDiner((s) => cartCount(s.cart));
  return (
    <button className="jn-btn jn-head-cart" onClick={() => setDrawer(true)} aria-label={t("shell.cart.aria", {}, count)}>
      <Icon name="shopping-bag" size={16} />
      {t("shell.cart")}
      {count > 0 && <span className="jk-mono jn-head-count">{count}</span>}
    </button>
  );
}

/** What each host draws: the page's own control (`kit.tsx` hands these to the kit's runtime), or `HOST_OFF` where the page draws it as off. */
export const HOST_DRAWERS: { readonly [K in HostId]: () => ReactNode | typeof HOST_OFF } = {
  nav: () => <NavHost />,
  menu: () => <MenuHost />,
  open: () => <OpenHost />,
  theme: () => <ThemeHost />,
  cart: () => <CartHost />,
  language: () => <LanguagePicker />,
  // EU mode: every price on the home page's list, once, "incl. VAT"; off outside it, where it still stands for its group.
  vat: () => (lawOf(useDiner.getState().data?.settings).eu ? <VatNote style={{ marginBlockStart: 4 }} /> : HOST_OFF),
};

/** A host placed by the kitchen's own drawing (one drawn as off draws nothing). */
export function Host({ id }: { id: HostId }): ReactNode {
  const drawn = HOST_DRAWERS[id]();
  return drawn === HOST_OFF ? null : drawn;
}
