/**
 * THE KITCHEN'S OWN LOOK: its drawing of each slot, from the slot's props.
 *
 * Exactly what the order page drew before it had slots, element for element,
 * with its styles on the classes in `../diner.css` (the same declarations, on
 * the same tokens), so a look can restyle them and the kitchen's own pixels
 * stay where they were. What only lays the page out (a column per width) comes
 * from the page's own layout hooks, never from a prop; what a diner presses
 * goes through the page's own navigation (`follow`), or is a host (`hosts.tsx`).
 * The look's id is `kitchen`; its shown name is the app's own.
 */
import { useEffect, useState, type ComponentType } from "react";

import { Bdi } from "../../components/Bdi.tsx";
import { Icon } from "../../components/Icon.tsx";
import { useI18n } from "../../i18n/index.tsx";
import { telHref } from "../../lib/format.ts";
import { useFmt } from "../../app/venue.ts";
import { Mark } from "../Shell.tsx";
import { TagRow, Tile } from "../dish.tsx";
import { Host } from "./hosts.tsx";
import type { Brand, DishItem, SlotId, SlotProps } from "./props.ts";
import { AnnouncementLine, OwnLines } from "./owner.tsx";
import { follow, hrefOf } from "./routes.ts";
import { Slot } from "./slot.tsx";

export const KITCHEN_LOOK_ID = "kitchen";

/** The page's widths, as the kitchen's own drawings lay out by them. */
export function useWide(): { narrow: boolean; phone: boolean } {
  const w = typeof window === "undefined" ? 1200 : window.innerWidth;
  return { narrow: w < 860, phone: w < 560 };
}

/** Whether the header has the room for its nav and the open pill. */
export function useWideHeader(): boolean {
  const [wide, setWide] = useState(() => typeof window === "undefined" || window.innerWidth >= 1000);
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= 1000);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return wide;
}

/** The kitchen's mark: its logo where its settings give one, else its initial on the accent. */
function BrandMark({ brand }: { brand: Brand }) {
  // The name beside it says whose it is: the picture itself is not read out twice.
  return brand.logo === null ? <Mark name={brand.name} /> : <img className="jn-brand-logo" src={brand.logo.url} alt="" />;
}

/** The kitchen's name, and the line under it where its settings give one. */
function BrandName({ brand, className }: { brand: Brand; className: string }) {
  if (brand.tagline === null) return <span className={className}>{brand.name}</span>;
  return (
    <span className="jn-brand-words">
      <span className={className}>{brand.name}</span>
      <span className="jn-brand-tagline">{brand.tagline}</span>
    </span>
  );
}

function Header({ brand }: SlotProps["header"]) {
  const { t } = useI18n();
  const wide = useWideHeader();
  return (
    <header className="jn-head">
      <div className="jk-shell">
        <div className="jn-head-row" style={{ gap: wide ? 14 : 10 }}>
          {!wide && <Host id="menu" />}
          <button className="jn-head-brand" onClick={() => follow("home")} aria-label={t("shell.home", { name: brand.name })}>
            <BrandMark brand={brand} />
            <BrandName brand={brand} className="jn-head-name" />
          </button>
          {wide && <Host id="nav" />}
          <div className="jn-head-end" style={{ gap: wide ? 9 : 7 }}>
            {wide && <Host id="open" />}
            <Host id="theme" />
            <Host id="cart" />
          </div>
        </div>
      </div>
    </header>
  );
}

/** The owner's one line above the header, on the kitchen's tint: its words in the page's own, its link in the accent's ink. */
function Announcement(props: SlotProps["announcement"]) {
  return <AnnouncementLine {...props} prefix="jn" />;
}

function Footer({ brand, about, order, kitchen, line, lines, social, t }: SlotProps["footer"]) {
  // A column with nothing in it (behind a customer surface's gate) is not drawn.
  const columns = [
    { title: t.order, links: order },
    { title: brand.name, links: kitchen },
  ].filter((c) => c.links.length > 0);
  return (
    <footer className="jn-foot">
      <div className="jk-shell">
        <div className="jn-foot-top">
          <div className="jn-foot-about">
            <span className="jn-foot-brand">
              <BrandMark brand={brand} />
              <BrandName brand={brand} className="jn-foot-name" />
            </span>
            {about !== null && <p className="jk-own jn-foot-blurb">{about}</p>}
          </div>
          <div className="jn-foot-cols">
            {columns.map((c) => (
              <nav className="jn-foot-col" key={c.title} aria-label={c.title}>
                <span className="jn-foot-col-title">{c.title}</span>
                {c.links.map((l) => (
                  <a
                    key={l.label}
                    className="jn-nav jn-foot-link"
                    href={hrefOf(l.to)}
                    onClick={(e) => {
                      e.preventDefault();
                      follow(l.to);
                    }}
                  >
                    {l.label}
                  </a>
                ))}
              </nav>
            ))}
          </div>
        </div>
        {social.length === 0 ? null : (
          <div className="jn-foot-own">
            <OwnLines lines={[]} social={social} prefix="jn" />
          </div>
        )}
        <div className="jn-foot-end">
          {/* The owner's own lines take the © line's place. */}
          {lines.length === 0 ? <span className="jn-foot-line">{line}</span> : <OwnLines lines={lines} social={[]} prefix="jn" />}
          <Host id="language" />
          <span className="jn-foot-pickup">
            <Icon name="shopping-bag" size={13} />
            {t.pickupOnly}
          </span>
        </div>
      </div>
    </footer>
  );
}

function HeroBadge({ badge, open, phone }: { badge: NonNullable<SlotProps["home.hero"]["badge"]>; open: boolean; phone: boolean }) {
  return (
    <div className="jn-badge" style={{ insetBlockStart: phone ? 22 : 46, insetInlineStart: phone ? 10 : -14 }}>
      <span className="jn-badge-icon" style={{ background: !open ? "var(--surface-3)" : "var(--accent-soft)", color: !open ? "var(--fg-muted)" : "var(--accent-ink)" }}>
        <Icon name={open ? "timer" : "moon"} size={15} />
      </span>
      <span className="jn-badge-words">
        <span className="jk-kicker">{badge.label}</span>
        <span className="jk-mono jn-badge-value">{badge.phone && badge.value !== "" ? <Bdi>{badge.value}</Bdi> : badge.value}</span>
      </span>
    </div>
  );
}

function Hero(props: SlotProps["home.hero"]) {
  const { narrow, phone } = useWide();
  const { open, eyebrow, title, text, own, first, second, badge, facts, next, picture } = props;
  const pic = <Tile hue={26} icon={null} photo={picture?.url ?? null} radius="calc(var(--radius-card) + 6px)" ratio={phone ? "4/3" : "5/4"} iconSize={0} style={{ width: "100%" }} />;
  if (open)
    return (
      <section className="jk-shell">
        <div className="jn-hero-grid" style={{ gridTemplateColumns: narrow ? "1fr" : "1.05fr .95fr" }}>
          <div className="jn-hero-words">
            <span className="jk-eyebrow">
              <Icon name="flame" size={13} />
              {eyebrow}
            </span>
            <h1 className={own.title ? "jk-h1 jk-own" : "jk-h1"}>{title}</h1>
            <p className={own.text ? "jk-lead jk-own" : "jk-lead"}>{text}</p>
            <div className="jn-hero-presses">
              {first !== null && (
                <button className="jn-btn jk-btn-primary" onClick={() => follow(first.to)}>
                  <Icon name="utensils" size={17} />
                  {first.label}
                </button>
              )}
              <button className="jn-gi jk-btn-ghost" onClick={() => follow(second.to)}>
                <Icon name="clock" size={17} />
                {second.label}
              </button>
            </div>
            <div className="jn-hero-facts">
              {facts.map((f) => (
                <span className="jn-hero-fact" key={f.icon}>
                  <Icon name={f.icon} size={14} style={{ color: "var(--accent-ink)" }} />
                  {f.label}
                </span>
              ))}
            </div>
          </div>
          <div className="jn-hero-pic">
            {pic}
            {badge !== null && <HeroBadge badge={badge} open phone={phone} />}
          </div>
        </div>
      </section>
    );
  return (
    <section className="jk-shell">
      <div className="jn-closed">
        <div className="jn-closed-grid">
          <div className="jn-closed-words">
            <span className="jk-eyebrow is-quiet">
              <Icon name="door-closed" size={13} />
              {eyebrow}
            </span>
            <h1 className={own.title ? "jk-h1 jk-own jn-closed-title" : "jk-h1 jn-closed-title"}>{title}</h1>
            <p className={own.text ? "jk-lead jk-own jn-closed-text" : "jk-lead jn-closed-text"}>{text}</p>
            <div className="jn-closed-presses">
              {first !== null && (
                <button className="jn-btn jk-btn-primary" onClick={() => follow(first.to)}>
                  <Icon name="sunrise" size={17} />
                  {first.label}
                </button>
              )}
              <button className="jn-gi jk-btn-ghost" onClick={() => follow(second.to)}>
                <Icon name="rotate-ccw" size={17} />
                {second.label}
              </button>
            </div>
            {next !== null && (
              <div className="jn-closed-next">
                <span className="jk-cardlabel">
                  <Icon name="sunrise" size={14} style={{ color: "var(--accent-ink)" }} />
                  {next.label}
                </span>
                <span className="jk-mono jn-closed-hours">{next.hours}</span>
                <span className="jn-closed-first">{next.first}</span>
              </div>
            )}
          </div>
          <div className="jn-closed-pic">
            {pic}
            {badge !== null && <HeroBadge badge={badge} open={false} phone={phone} />}
          </div>
        </div>
      </div>
    </section>
  );
}

function Strip({ today, place, steps, start, t }: SlotProps["home.strip"]) {
  const fmt = useFmt();
  return (
    <section className="jk-shell">
      <div className="jn-strip">
        <div className="jn-card jk-card">
          <span className="jk-cardlabel">
            <Icon name="clock" size={14} style={{ color: "var(--accent-ink)" }} />
            {today.label}
          </span>
          <span className="jk-mono jn-today-hours">{today.hours}</span>
          <p className="jn-today-rule">{today.rule}</p>
          {today.phone !== null && (
            <a className="jn-today-phone" href={telHref(today.phone)}>
              <Icon name="phone" size={14} style={{ color: "var(--accent-ink)" }} />
              <span className="jk-mono">
                <Bdi>{today.phone}</Bdi>
              </span>
            </a>
          )}
          <Host id="open" />
        </div>
        <div className="jn-card jk-card">
          <span className="jk-cardlabel">
            <Icon name="shopping-bag" size={14} style={{ color: "var(--accent-ink)" }} />
            {t.how}
          </span>
          <ol className="jn-strip-steps">
            {steps.map((step, i) => (
              <li className="jn-strip-step" key={i}>
                <span className="jk-mono jn-strip-num" aria-hidden="true">
                  {fmt.number(i + 1)}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <button className="jn-nav jk-link jn-strip-start" onClick={() => follow(start.to)}>
            {start.label}
            <Icon name="arrow-right" size={14} className="jk-flip" />
          </button>
        </div>
        <div className="jn-card jk-card jn-strip-place">
          <span className="jk-cardlabel">
            <Icon name="map-pin" size={14} style={{ color: "var(--accent-ink)" }} />
            {t.findUs}
          </span>
          <Tile hue={196} icon={null} photo={place.picture?.url ?? null} radius="calc(var(--radius-block) + 2px)" ratio="16/7" iconSize={0} style={{ width: "100%" }} />
          <div className="jn-strip-addr">
            <span className="jn-strip-street">
              <bdi>{place.street}</bdi>
            </span>
            {place.area !== null && <span className="jk-own jn-strip-area">{place.area}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The featured dishes' heading: the title, what they are, the VAT line, and the way to the whole menu. */
export function FeaturedHead({ title, sub, all }: { title: string; sub: string; all: SlotProps["home.featured"]["all"] }) {
  return (
    <div className="jn-feat-head">
      <div>
        <h2 className="jk-h2">{title}</h2>
        <p className="jn-feat-sub">{sub}</p>
        <Host id="vat" />
      </div>
      <button className="jn-nav jk-link jn-feat-all" onClick={() => follow(all.to)}>
        {all.label}
        <Icon name="arrow-right" size={15} className="jk-flip" />
      </button>
    </div>
  );
}

function Featured({ items, all, t }: SlotProps["home.featured"]) {
  return (
    <section className="jk-shell">
      <div className="jn-feat">
        <FeaturedHead title={t.title} sub={t.sub} all={all} />
        <div className="jn-feat-grid">
          {items.map((item) => (
            <Slot key={item.to} id="dish.card" props={{ item, where: "featured" }} />
          ))}
        </div>
      </div>
    </section>
  );
}

function DishCard({ item, where }: SlotProps["dish.card"]) {
  const { t } = useI18n();
  const k = where === "featured" ? "jn-dish" : "jn-mdish";
  const sold = item.soldOut !== null;
  return (
    <button className={`jn-card ${k}`} onClick={() => follow(item.to)} disabled={sold} aria-label={item.aria} style={{ cursor: sold ? "not-allowed" : "pointer", opacity: sold ? 0.72 : 1 }}>
      <div className={`${k}-pic`}>
        <Tile hue={item.hue} icon={item.icon} photo={item.photo?.url ?? null} radius={0} ratio="16/10" iconSize={where === "featured" ? 76 : 68} style={{ width: "100%", borderInline: "none", borderBlockStart: "none", borderStartStartRadius: "calc(var(--radius-card) - 3px)", borderStartEndRadius: "calc(var(--radius-card) - 3px)" }} />
        {item.soldOut !== null && (
          <span className="jn-sold">
            <span className="jn-sold-label">{item.soldOut}</span>
          </span>
        )}
        {item.soldOut === null && item.build && (
          <span className="jn-build">
            <Icon name="sliders-horizontal" size={11} />
            {t("dish.buildIt")}
          </span>
        )}
      </div>
      <div className={`${k}-body`}>
        <div className={`${k}-head`}>
          <span className={`${k}-name`}>{item.name}</span>
          <span className={`jk-mono ${k}-price`}>{item.price}</span>
        </div>
        <p className={`jk-own ${k}-desc`}>{item.desc}</p>
        <TagRow tags={item.tags} left={item.left} />
      </div>
    </button>
  );
}

function Categories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section className="jk-shell">
      <div className="jn-cats">
        <h2 className="jn-cats-title">{t.title}</h2>
        <div className="jn-cats-grid">
          {items.map((c) => (
            <button key={c.to} className="jn-card jn-cat" onClick={() => follow(c.to)}>
              <Tile hue={c.hue} icon={c.icon} photo={null} radius="var(--radius-control)" iconSize={22} style={{ width: 44, height: 44 }} />
              <span className="jn-cat-words">
                <span className="jn-cat-name">{c.name}</span>
                <span className="jk-mono jn-cat-count">{c.countLine}</span>
              </span>
              <Icon name="chevron-right" size={16} className="jk-flip" style={{ marginInlineStart: "auto", color: "var(--fg-subtle)" }} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Hours({ rows, intro, rule, phone, zone, t }: SlotProps["home.hours"]) {
  return (
    <section className="jk-shell jn-hours-section">
      <div className="jn-hours-in">
        <div className="jn-hours-grid">
          <div>
            <h2 className="jk-h2">{t.title}</h2>
            <p className="jn-hours-intro">
              {intro !== "" && <span>{intro} </span>}
              <span>{rule}</span>
            </p>
            {phone !== null && (
              <a href={telHref(phone)} className="jn-gi jk-mono jn-hours-phone">
                <Icon name="phone" size={13} />
                <Bdi>{phone}</Bdi>
              </a>
            )}
            {zone !== null && <span className="jn-hours-zone">{zone}</span>}
          </div>
          <div className="jn-hours-week">
            {rows.map((r, k) => (
              <div className="jn-hours-row" key={r.days} style={{ borderBlockEnd: k === rows.length - 1 ? "none" : "1px solid var(--border)", background: r.today ? "var(--surface-2)" : "transparent" }}>
                <span className="jn-hours-days" style={{ fontWeight: r.today ? "var(--weight-heavy)" : "var(--weight-semibold)" }}>{r.days}</span>
                {r.today && <span className="jn-hours-today">{t.today}</span>}
                <span className={r.figure ? "jk-mono jn-hours-value" : "jn-hours-value"} style={{ whiteSpace: r.figure ? "nowrap" : undefined }}>{r.hours}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function FindUs({ directions, address, openLine, phone, picture, t }: SlotProps["home.findus"]) {
  const { phone: small } = useWide();
  return (
    <section className="jk-shell jn-find-section">
      <div className="jn-find-in">
        <div className="jn-find-grid">
          <div>
            <h2 className="jk-h2">{t.title}</h2>
            {directions !== null && <p className="jk-own jn-find-directions">{directions}</p>}
            <div className="jn-find-lines">
              {address !== null && (
                <span className="jn-find-address">
                  <Icon name="map-pin" size={15} style={{ color: "var(--accent-ink)" }} />
                  <bdi>{address}</bdi>
                </span>
              )}
              {openLine !== null && (
                <span className="jn-find-open">
                  <Icon name="clock" size={15} style={{ color: "var(--accent-ink)" }} />
                  {openLine}
                </span>
              )}
              {phone !== null && (
                <a className="jn-find-phone" href={telHref(phone)}>
                  <Icon name="phone" size={15} style={{ color: "var(--accent-ink)" }} />
                  <span className="jk-mono">
                    <Bdi>{phone}</Bdi>
                  </span>
                </a>
              )}
            </div>
          </div>
          <Tile hue={150} icon={null} photo={picture?.url ?? null} radius="calc(var(--radius-card) + 2px)" ratio={small ? "4/3" : "16/11"} iconSize={0} style={{ width: "100%" }} />
        </div>
      </div>
    </section>
  );
}

/** The kitchen's drawing of every slot. */
export const KITCHEN: { readonly [K in SlotId]: ComponentType<SlotProps[K]> } = {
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

export type { DishItem };
