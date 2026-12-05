/**
 * THE FAMILY'S DRAWINGS OF THE ORDER PAGE'S SLOTS, as Soft and Poster wear
 * them (comp `Juniper Kitchen Looks` / `JuniperShop`, its `[data-skin=soft]`
 * and `[data-skin=poster]` frames). One markup, as the comp draws it, each
 * skin's sheet giving it its shape:
 *
 *   header           the menu button (narrow), the kitchen's name with its
 *                    mark, the nav (wide), the open pill (wide), the theme
 *                    switch, the cart; Soft centres the name in its script
 *                    face and sets the nav as pills on a row of its own, and
 *                    on a phone keeps the theme switch behind the menu
 *   footer           the name and the kitchen's words, the Order and the
 *                    kitchen's columns, the © line, the language menu, the
 *                    theme switch, "pickup only"; Poster's huge name under it
 *   home.hero        the headline, the words, the two presses, the open pill,
 *                    the picture with its badge (Poster: a round sticker);
 *                    closed, the next day's card under the presses
 *   home.strip       today, how pick-up works, where the kitchen is: three cards
 *   home.featured    the title, the words, the VAT line, the way to the menu,
 *                    a card per dish
 *   dish.card        a card: the picture (or the dish's icon), the name and the
 *                    price, the words, the tags; "Popular" only on a dish the
 *                    kitchen marks popular (Poster draws it as a sticker)
 *   home.categories  a tile per section (Soft: a circle; Poster: a colour block)
 *   home.hours       the week as a table, today marked
 *   home.findus      the directions, the address, the hours, the phone, the
 *                    picture
 *
 * Each reads only its props (`../skin/props.ts`), the page's own controls
 * (`Host`) and the page's own words for what the comp names (`t`); the
 * figures stay in the kitchen's mono face.
 */
import type { ComponentType } from "react";

import { Icon } from "../../components/Icon.tsx";
import { useI18n } from "../../i18n/index.tsx";
import { telHref } from "../../lib/format.ts";
import { useFmt } from "../../app/venue.ts";
import { useWideHeader } from "../skin/kitchen.tsx";
import { Host } from "../skin/hosts.tsx";
import { AnnouncementLine, OwnLines } from "../skin/owner.tsx";
import type { SlotId, SlotProps } from "../skin/props.ts";
import { follow } from "../skin/routes.ts";
import { Slot } from "../skin/slot.tsx";
import { THEME_BEHIND_MENU } from "./behind.ts";
import { BrandMark, BrandWords, Figure, Go, HoursTable, Pic, Press, Tags, usePhone } from "./parts.tsx";
import { useWorn } from "./worn.ts";

export function Header({ brand }: SlotProps["header"]) {
  const { t } = useI18n();
  const wide = useWideHeader();
  const phone = usePhone();
  const worn = useWorn();
  // CD44: on a phone Soft's header holds the name, the menu and the cart; the theme switch is behind the menu.
  const theme = !(phone && THEME_BEHIND_MENU.has(worn));
  return (
    <header className="sk-hdr">
      <div className="jk-shell sk-hdr-in">
        <div className="sk-hdr-start">{!wide && <Host id="menu" />}</div>
        <button className="sk-brand" onClick={() => follow("home")} aria-label={t("shell.home", { name: brand.name })}>
          <BrandMark brand={brand} />
          <BrandWords brand={brand} />
        </button>
        {wide && (
          <div className="sk-nav">
            <Host id="nav" />
          </div>
        )}
        <div className="sk-hdr-end">
          {wide && <Host id="open" />}
          {theme && <Host id="theme" />}
          <Host id="cart" />
        </div>
      </div>
    </header>
  );
}

/**
 * The owner's one line above the header: Soft on its sage (the second accent), Poster and Menu Board on the accent,
 * each marked with its ground so the focus ring reads on it.
 */
export function Announcement(props: SlotProps["announcement"]) {
  const worn = useWorn();
  return <AnnouncementLine {...props} prefix="sk" on={worn === "soft" ? "accent-2" : "accent"} />;
}

export function Footer({ brand, about, order, kitchen, hours, line, lines, social, t }: SlotProps["footer"]) {
  // A column with nothing in it (behind a customer surface's gate) is not drawn.
  const columns = [
    { title: t.order, links: order },
    { title: brand.name, links: kitchen },
  ].filter((c) => c.links.length > 0);
  return (
    <footer className="sk-foot">
      <div className="jk-shell sk-foot-in">
        <div className="sk-foot-brand">
          <span className="sk-foot-name">{brand.name}</span>
          {brand.tagline !== null && <span className="sk-foot-tagline">{brand.tagline}</span>}
          {about !== null && <p className="jk-own sk-foot-about">{about}</p>}
          {hours.length > 0 && (
            <ul className="sk-foot-hours">
              {hours.map((r) => (
                <li key={r.days}>
                  {r.days} · <span className={r.figure ? "jk-mono" : undefined}>{r.hours}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {columns.map((c) => (
          <nav className="sk-foot-col" key={c.title} aria-label={c.title}>
            <span className="sk-foot-k">{c.title}</span>
            {c.links.map((l) => (
              <Go key={l.label} link={l} className="sk-foot-link" />
            ))}
          </nav>
        ))}
        {social.length === 0 ? null : (
          <div className="sk-foot-own">
            <OwnLines lines={[]} social={social} prefix="sk" />
          </div>
        )}
        <div className="sk-foot-bottom">
          {/* The owner's own lines take the © line's place. */}
          {lines.length === 0 ? <span className="sk-foot-line">{line}</span> : <OwnLines lines={lines} social={[]} prefix="sk" />}
          <Host id="language" />
          <Host id="theme" />
          <span className="sk-foot-pickup">
            <Icon name="shopping-bag" size={14} />
            {t.pickupOnly}
          </span>
        </div>
        <span className="sk-foot-giant" aria-hidden="true">
          {brand.name}
        </span>
      </div>
    </footer>
  );
}

/** The badge on the hero's picture: what it says and its figure; Poster draws the same as a round sticker. */
function Badge({ badge }: { badge: NonNullable<SlotProps["home.hero"]["badge"]> }) {
  return (
    <>
      <span className="sk-badge">
        <span className="sk-badge-k">{badge.label}</span>
        <Figure value={badge.value} ltr={badge.phone} className="jk-mono sk-badge-v" />
      </span>
      <span className="sk-sticker" aria-hidden="true">
        <span>{badge.label}</span>
        <Figure value={badge.value} ltr={badge.phone} className="jk-mono sk-sticker-v" />
      </span>
    </>
  );
}

export function Hero({ open, eyebrow, title, text, own, first, second, badge, next, picture }: SlotProps["home.hero"]) {
  return (
    <section className="jk-shell">
      <div className="sk-hero" data-open={open ? "true" : "false"}>
        <div className="sk-hero-words">
          {!open && (
            <span className="sk-eyebrow">
              <Icon name="door-closed" size={13} />
              {eyebrow}
            </span>
          )}
          <h1 className={own.title ? "jk-own sk-hero-t" : "sk-hero-t"}>{title}</h1>
          <p className={own.text ? "jk-own sk-hero-sub" : "sk-hero-sub"}>{text}</p>
          <div className="sk-presses">
            {first !== null && <Press link={first} icon={open ? "utensils" : "sunrise"} className="sk-btn" />}
            <Press link={second} icon={open ? "clock" : "rotate-ccw"} className="sk-btn2" />
          </div>
          {open && (
            <span className="sk-hero-open">
              <Host id="open" />
            </span>
          )}
          {next !== null && (
            <div className="sk-next">
              <span className="sk-next-k">
                <Icon name="sunrise" size={14} />
                {next.label}
              </span>
              <span className="jk-mono sk-next-hours">{next.hours}</span>
              <span className="sk-next-first">{next.first}</span>
            </div>
          )}
        </div>
        <div className="sk-hero-pic">
          <Pic image={picture} icon={open ? "utensils" : "moon"} size={72} className="sk-hero-img" />
          {badge !== null && <Badge badge={badge} />}
        </div>
      </div>
    </section>
  );
}

export function Strip({ today, place, steps, start, t }: SlotProps["home.strip"]) {
  const fmt = useFmt();
  return (
    <section className="jk-shell sk-sec">
      <div className="sk-strip">
        <div className="sk-card">
          <span className="sk-strip-k">
            <Icon name="clock" size={14} />
            {today.label}
          </span>
          <span className="jk-mono sk-strip-hours">{today.hours}</span>
          <span className="sk-strip-line">{today.rule}</span>
          {today.phone !== null && (
            <a className="sk-strip-phone" href={telHref(today.phone)}>
              <Icon name="phone" size={14} />
              <Figure value={today.phone} ltr />
            </a>
          )}
          <Host id="open" />
        </div>
        <div className="sk-card">
          <span className="sk-strip-k">
            <Icon name="shopping-bag" size={14} />
            {t.how}
          </span>
          <ol className="sk-steps">
            {steps.map((step, i) => (
              <li key={i}>
                <b className="jk-mono" aria-hidden="true">
                  {fmt.number(i + 1)}
                </b>
                {step}
              </li>
            ))}
          </ol>
          <button className="sk-link" onClick={() => follow(start.to)}>
            {start.label}
            <Icon name="arrow-right" size={14} className="jk-flip" />
          </button>
        </div>
        <div className="sk-card">
          <span className="sk-strip-k">
            <Icon name="map-pin" size={14} />
            {t.findUs}
          </span>
          <Pic image={place.picture} icon="map-pin" size={28} className="sk-mini-pic" />
          <span className="sk-strip-street">
            <bdi>{place.street}</bdi>
          </span>
          {place.area !== null && <span className="jk-own sk-strip-line">{place.area}</span>}
        </div>
      </div>
    </section>
  );
}

export function Featured({ items, all, t }: SlotProps["home.featured"]) {
  return (
    <section className="jk-shell sk-sec">
      <div className="sk-sec-head">
        <div className="sk-sec-words">
          <h2 className="sk-h2">{t.title}</h2>
          <p className="sk-lead">{t.sub}</p>
          <Host id="vat" />
        </div>
        <button className="sk-link" onClick={() => follow(all.to)}>
          {all.label}
          <Icon name="arrow-right" size={14} className="jk-flip" />
        </button>
      </div>
      <div className="sk-dishes">
        {items.map((item) => (
          <Slot key={item.to} id="dish.card" props={{ item, where: "featured" }} />
        ))}
      </div>
    </section>
  );
}

export function DishCard({ item }: SlotProps["dish.card"]) {
  const { t } = useI18n();
  const sold = item.soldOut !== null;
  return (
    <div className="sk-dish" data-sold={sold ? "true" : "false"} data-photo={item.photo !== null ? "true" : "false"}>
      {item.popular && <span className="sk-pop">{t("dish.popular")}</span>}
      <button className="sk-dish-hit" onClick={() => follow(item.to)} disabled={sold} aria-label={item.aria}>
        <Pic image={item.photo} icon={item.icon} size={64} className="sk-dish-pic" />
        <span className="sk-dish-body">
          <span className="sk-dish-line">
            <span className="sk-dish-name">{item.name}</span>
            <span className="sk-lead-dots" aria-hidden="true" />
            <span className="jk-mono sk-dish-price">{item.price}</span>
          </span>
          {item.desc !== "" && <span className="jk-own sk-dish-desc">{item.desc}</span>}
          <Tags tags={item.tags} left={item.left} />
          {item.soldOut !== null && <span className="sk-sold">{item.soldOut}</span>}
        </span>
      </button>
    </div>
  );
}

export function Categories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section className="jk-shell sk-sec">
      <h2 className="sk-h2 sk-cats-title">{t.title}</h2>
      <div className="sk-cats">
        {items.map((c, n) => (
          <button key={c.to} className="sk-cat" data-n={String(n % 3)} onClick={() => follow(c.to)}>
            <Pic image={null} icon={c.icon} size={22} className="sk-cat-pic" />
            <span className="sk-cat-words">
              <span className="sk-cat-name">{c.name}</span>
              <span className="jk-mono sk-cat-n">{c.countLine}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Hours({ rows, intro, rule, phone, zone, t }: SlotProps["home.hours"]) {
  return (
    <section className="jk-shell sk-sec">
      <div className="sk-hours">
        <div className="sk-hours-words">
          <h2 className="sk-h2">{t.title}</h2>
          <p className="sk-lead">
            {intro !== "" && <span>{intro} </span>}
            <span>{rule}</span>
          </p>
          {phone !== null && (
            <a href={telHref(phone)} className="sk-link">
              <Icon name="phone" size={14} />
              <Figure value={phone} ltr />
            </a>
          )}
          {zone !== null && <span className="sk-zone">{zone}</span>}
        </div>
        <HoursTable rows={rows} today={t.today} />
      </div>
    </section>
  );
}

export function FindUs({ directions, address, openLine, phone, picture, t }: SlotProps["home.findus"]) {
  return (
    <section className="jk-shell sk-sec sk-sec-last">
      <div className="sk-find">
        <div className="sk-find-words">
          <h2 className="sk-h2">{t.title}</h2>
          {directions !== null && <p className="jk-own sk-lead">{directions}</p>}
          <div className="sk-lines">
            {address !== null && (
              <span>
                <Icon name="map-pin" size={16} />
                <bdi>{address}</bdi>
              </span>
            )}
            {openLine !== null && (
              <span>
                <Icon name="clock" size={16} />
                {openLine}
              </span>
            )}
            {phone !== null && (
              <a href={telHref(phone)}>
                <Icon name="phone" size={16} />
                <Figure value={phone} ltr />
              </a>
            )}
          </div>
        </div>
        <Pic image={picture} icon="map-pin" size={48} className="sk-find-pic" />
      </div>
    </section>
  );
}

/** Every slot, as the family draws it. */
export const FAMILY: { readonly [K in SlotId]: ComponentType<SlotProps[K]> } = {
  announcement: Announcement,
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.strip": Strip,
  "home.featured": Featured,
  "home.categories": Categories,
  "home.hours": Hours,
  "home.findus": FindUs,
  "dish.card": DishCard,
};
