/**
 * ONE OF THE KITCHEN'S PAGES, AT `/pages/<address>`, inside the order page's
 * own header and footer and in the skin it wears: a free screen.
 *
 * A Landing page the owner made on the dashboard, as Adminium serves it to
 * this install (`_pages/`, the Landing pages add-on attached and switched
 * on; `../app/pages.ts`) in the site page format, or version 1 from a server
 * without sites, drawn by the skin kit's page renderer; where there
 * is none at that address, the worn skin package's own page of that address;
 * else the order page's own "That page isn't on the menu". A draft, a page
 * switched off and a page nobody made are the same answer. The Landing page
 * wins an address both have: the owner switches it off to show the skin's.
 * The kit checks every document again before it draws it, draws text as
 * text, and takes pictures and links only through the order page
 * (`pictureUrl`, `SkinLink`). With no Landing pages add-on the screen is the
 * not-found page. The kit's page sheet is loaded with the order page's
 * (`../app/DinerApp.tsx`).
 */
import { shopPageHead } from "@adminiumjs/skin-kit";
import { PageView, SkinPage } from "@adminiumjs/skin-kit/react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Coffee,
  Gift,
  Heart,
  House,
  Info,
  Leaf,
  Lock,
  Mail,
  MapPin,
  Menu,
  Move,
  Music,
  Phone,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  ThumbsUp,
  Truck,
  Users,
  Utensils,
  VolumeX,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, type ReactNode } from "react";

import { useGate } from "../app/gate.ts";
import { ownerPages } from "../app/pages.ts";
import { useI18n } from "../i18n/index.tsx";
import { pageRead, readPage, usePages } from "../state/pages.ts";
import { useUi } from "../state/ui.ts";
import { PAGE_ADDRESS } from "../surface-nav.ts";
import { SKIN, SkinLink } from "./skin/kit.tsx";
import { pageRoute } from "./skin/routes.ts";
import { NotFound } from "./Track.tsx";

/** A page's icons: the site format's closed list (the Landing pages' twenty and its own), each drawn as the order page draws its own. */
const PAGE_ICONS: Readonly<Record<string, LucideIcon>> = {
  check: Check,
  star: Star,
  heart: Heart,
  "shield-check": ShieldCheck,
  clock: Clock,
  calendar: Calendar,
  "map-pin": MapPin,
  phone: Phone,
  mail: Mail,
  truck: Truck,
  leaf: Leaf,
  sparkles: Sparkles,
  zap: Zap,
  wind: Wind,
  "volume-x": VolumeX,
  move: Move,
  users: Users,
  wrench: Wrench,
  "thumbs-up": ThumbsUp,
  lock: Lock,
  // The site format's own, after the Landing pages' twenty.
  "arrow-right": ArrowRight,
  "arrow-left": ArrowLeft,
  "chevron-right": ChevronRight,
  menu: Menu,
  search: Search,
  "shopping-bag": ShoppingBag,
  utensils: Utensils,
  coffee: Coffee,
  scissors: Scissors,
  camera: Camera,
  music: Music,
  gift: Gift,
  home: House,
  info: Info,
};

function pageIcon(name: string, className: string | undefined): ReactNode {
  const Drawn = Object.hasOwn(PAGE_ICONS, name) ? PAGE_ICONS[name] : undefined;
  return Drawn === undefined ? null : (
    <span className={className}>
      <Drawn size={20} aria-hidden="true" />
    </span>
  );
}

/** A picture's address as the read gave it (its `file`): only a path on the page's host, which the kit checks again. */
const sitePath = (file: string): string | null => (file.startsWith("/") && !file.startsWith("//") && !file.includes("\\") ? file : null);

/**
 * The pages the nav, the phone menu and the footer name: the live Landing pages, then the worn skin package's own;
 * none behind a customer surface's gate (`../app/gate.ts`).
 */
export function useOwnerPages(): { address: string; title: string }[] {
  const landing = usePages((s) => s.list);
  const skin = SKIN.usePages();
  const behind = useGate() !== null;
  return useMemo(() => (behind ? [] : ownerPages(landing, skin)), [behind, landing, skin]);
}

export function OwnerPage() {
  const { t } = useI18n();
  const address = useUi((s) => s.page);
  const read = usePages((s) => pageRead(s, address));
  const skinPages = SKIN.usePages();
  const valid = address !== null && PAGE_ADDRESS.test(address);

  useEffect(() => {
    if (valid) void readPage(address);
  }, [valid, address, read === undefined]);

  // The page's title in the tab while it shows.
  const title = read === undefined || read === null ? null : (shopPageHead(read)?.title ?? null);
  useEffect(() => {
    if (title === null) return undefined;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);

  if (!valid) return <NotFound />;
  if (read === undefined) {
    return (
      <div className="jn-view jk-shell">
        <section className="jn-owner-page" aria-busy="true">
          <span className="jn-sr">{t("page.loading")}</span>
          <div className="jn-owner-page-wait" />
        </section>
      </div>
    );
  }
  if (read === null) {
    // No Landing page here: the worn skin package's own page of this address, if it has one; else the 404.
    if (!skinPages.some((p) => p.address === address)) return <NotFound />;
    return (
      <div className="jn-view jk-shell">
        <section className="jn-owner-page">
          <SkinPage address={address} fallback={<NotFound />} />
        </section>
      </div>
    );
  }
  return (
    <div className="jn-view jk-shell">
      <section className="jn-owner-page">
        <PageView
          page={read}
          kind="served"
          pictureUrl={sitePath}
          // Another page by its address, followed by the order page's own navigation.
          pageRoute={(key) => (PAGE_ADDRESS.test(key) ? pageRoute(key) : null)}
          renderLink={(props) => <SkinLink {...props} />}
          renderIcon={pageIcon}
          fallback={<NotFound />}
        />
      </section>
    </div>
  );
}
