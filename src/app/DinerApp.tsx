/**
 * The order page: the screen the address names, and what every screen of it
 * shares — the overlays, the first reads, the clock's refreshes. Loaded only
 * by a build that carries the diner's side.
 */
import { useEffect, useLayoutEffect, useSyncExternalStore, type ComponentType } from "react";

import type { BootLink } from "./App.tsx";
import { useI18n } from "../i18n/index.tsx";
import { useNow } from "../data/sources.ts";
import { loadDiner, refreshAvailability, useDiner } from "../state/diner.ts";
import { openSignInLink, resumeDelete, signedIn } from "../state/account.ts";
import { openTrack, resumeFromPay, useTrack } from "../state/track.ts";
import { goDiner, useUi, type DinerView } from "../state/ui.ts";
import { DinerShell } from "../diner/Shell.tsx";
import { DinerVisitBanner } from "../diner/Visits.tsx";
import { Home } from "../diner/Home.tsx";
import { MenuPage } from "../diner/Menu.tsx";
import { CartDrawer, CartPage } from "../diner/Cart.tsx";
import { DishSheet } from "../diner/Sheet.tsx";
import { Checkout, TestBand } from "../diner/Checkout.tsx";
import { NotFound, TrackPage } from "../diner/Track.tsx";
import { FindPage, OrdersPage } from "../diner/Account.tsx";
import { LargePage } from "../diner/Large.tsx";
import { CardPage } from "../diner/Card.tsx";
import { LegalPage } from "../diner/Legal.tsx";
import { OwnerPage } from "../diner/OwnerPage.tsx";
import { ReviewLinkScreen, ReviewsScreen } from "../diner/reviews.tsx";
import { GatePage, useDrawnView } from "../diner/Gate.tsx";
import { gateNow, setGate } from "./gate.ts";
import { useAccount } from "../state/account.ts";
import { forgetPages, readPageList } from "../state/pages.ts";
import { ReorderAsk } from "../diner/Reorder.tsx";
import { KitchenSkin, SKIN } from "../diner/skin/kit.tsx";
import { PreviewBand } from "../diner/PreviewBand.tsx";
import { skinFor, useWornSkin, WornSkin } from "../diner/skins/index.ts";
import { skinOf } from "../diner/skins/choose.ts";
import { applyBrand, packageLook } from "./brand.ts";
import { useVenue } from "./venue.ts";
import { useCountedVisits } from "./visits.ts";
// The order button's own sheet (the kit's), a Landing page's (the kit's), then the free screens' classes.
import "@adminiumjs/skin-kit/contract.css";
import "@adminiumjs/skin-kit/page.css";
import "../diner/diner.css";

const DINER_SCREENS: Record<DinerView, ComponentType> = {
  home: Home,
  menu: MenuPage,
  cart: CartPage,
  checkout: Checkout,
  track: TrackPage,
  find: FindPage,
  orders: OrdersPage,
  large: LargePage,
  giftCard: CardPage,
  legal: LegalPage,
  page: OwnerPage,
  gate: GatePage,
  notfound: NotFound,
  reviews: ReviewsScreen,
  review: ReviewLinkScreen,
};

export default function DinerApp({ link }: { link: BootLink | null }) {
  const { t } = useI18n();
  const asked = useUi((s) => s.dinerView);
  // Behind a customer surface's gate (`./gate.ts`), the gate's screen, or the sign-in, wherever the view is not open.
  const view = useDrawnView();
  const person = useAccount((s) => s.person);
  const token = useTrack((s) => s.token);
  const loaded = useDiner((s) => s.load === "ok");
  const now = useNow();
  const minute = Math.floor(now / 60_000);

  // Each screen the diner is shown, and each dish they open, told to Adminium once a change (the Visitors tab).
  useCountedVisits(view);

  // The kitchen's live Landing pages (`../state/pages.ts`), and again when the tab is shown again: a page switched on or
  // off meanwhile shows.
  useEffect(() => {
    void readPageList();
    const again = () => {
      if (document.visibilityState !== "visible") return;
      forgetPages();
      void readPageList();
    };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, []);

  useEffect(() => {
    void loadDiner();
    if (link?.kind === "track") void openTrack(link.token);
    else if (link?.kind === "signin")
      void openSignInLink(link.token).then((ok) => {
        goDiner(ok ? "orders" : "find");
        if (ok) resumeDelete();
      });
    else {
      signedIn().catch(() => undefined);
      // Back from the pay page, on the order page's own address with no code: the order this tab sent there.
      if (useUi.getState().dinerView === "track" && useTrack.getState().token === null) void resumeFromPay();
    }
  }, [link]);

  // The kitchen's clock moved: what is free now, and where the followed order stands.
  useEffect(() => {
    if (!loaded) return;
    // A read the network drops is read again at the next minute: the page keeps what it showed.
    refreshAvailability(now).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minute, loaded]);

  // Signed in behind the sign-in gate: the order page is read again as the diner may see it (a diner the kitchen did not
  // invite is then told so: the next refusal puts the page behind that gate).
  useEffect(() => {
    if (person === null || gateNow() !== "sign-in") return;
    setGate(null);
    void loadDiner();
    void readPageList();
    goDiner("home");
  }, [person]);

  // An order's page keeps its code in the fragment, where a reload finds it.
  useEffect(() => {
    if (asked !== "track" || token === null) return;
    if (window.location.hash !== `#${token}`) window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#${token}`);
  }, [asked, token]);

  // The built-in skin the kitchen chose (the demo's `?skin=` too; a preview's while this tab is one), worn on the order
  // page only: the kitchen's staff screens keep the page's own. Then the owner's theme (`theme.ts`), every colour held
  // to AA in both themes over the look worn, a skin package's own colours where one is loaded: before the paint, so
  // the first frame is drawn in both.
  const venue = useVenue();
  const skin = skinOf(venue.skin);
  useWornSkin(skin);
  const worn = useSyncExternalStore(SKIN.subscribe, () => SKIN.getState().skin, () => null);
  const themeKey = JSON.stringify(venue.theme);
  useLayoutEffect(
    () => applyBrand(JSON.parse(themeKey) as typeof venue.theme, packageLook(skinFor(skin).look, worn?.tokens ?? null), { packageWorn: worn !== null }),
    [themeKey, skin, worn],
  );

  const Screen = DINER_SCREENS[view] ?? NotFound;
  return (
    // The diner's side, as a sheet names it (`.jn-diner`): draws no box.
    <WornSkin.Provider value={skin}>
    <div className="jn-diner">
      <a className="jn-sr jk-skip" href="#main">
        {t("shell.skip")}
      </a>
      <PreviewBand />
      <TestBand />
      {/* A worn skin's slots (`skin/kit.tsx`): none in the demo, where no skin is ever booted. */}
      <KitchenSkin view={view}>
        <DinerShell>
          <Screen key={view} />
        </DinerShell>
      </KitchenSkin>
      <DishSheet />
      <CartDrawer />
      <ReorderAsk />
      {/* The visit banner, the server's own words: outside every slot, so no skin reaches it. */}
      <DinerVisitBanner />
    </div>
    </WornSkin.Provider>
  );
}
