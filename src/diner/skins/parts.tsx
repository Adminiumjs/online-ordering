/**
 * WHAT THE BUILT-IN SKINS' DRAWINGS SHARE: the kitchen's mark and name, a
 * picture or its icon, a link or a press that follows a route, a dish's tags,
 * the week's hours. Classes `sk-`, styled by each skin's own sheet (every rule
 * scoped to `:root[data-skin="<id>"]`); nothing here has a look of its own.
 */
import { useEffect, useState, type ReactNode } from "react";

import { Bdi } from "../../components/Bdi.tsx";
import { Icon, type IconName } from "../../components/Icon.tsx";
import { Mark } from "../Shell.tsx";
import type { Brand, HoursRow, Image, Link } from "../skin/props.ts";
import { follow, hrefOf } from "../skin/routes.ts";

/** Whether the page is as narrow as a phone (under 560 px), kept as the window is resized. */
export function usePhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.innerWidth < 560);
  useEffect(() => {
    const on = () => setPhone(window.innerWidth < 560);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return phone;
}

/** The kitchen's mark: its logo where its settings give one, else its initial on the accent. The name beside it says whose it is. */
export function BrandMark({ brand }: { brand: Brand }) {
  return brand.logo === null ? <Mark name={brand.name} /> : <img className="sk-logo" src={brand.logo.url} alt="" />;
}

/** The kitchen's name, and the line under it where its settings give one. */
export function BrandWords({ brand }: { brand: Brand }) {
  return (
    <span className="sk-brand-words">
      <span className="sk-brand-name">{brand.name}</span>
      {brand.tagline !== null && <span className="sk-brand-tagline">{brand.tagline}</span>}
    </span>
  );
}

/** A picture where there is one, else the page's own icon for it (decoration: the words beside it say what it is). */
export function Pic({ image, icon, size, className }: { image: Image; icon: IconName | null; size: number; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {image !== null ? <img src={image.url} alt="" loading="lazy" /> : icon !== null ? <Icon name={icon} size={size} stroke={1.25} className="sk-pic-icon" /> : null}
    </span>
  );
}

/** A press that follows a route (the page's own navigation). */
export function Press({ link, icon, className }: { link: Link; icon?: IconName; className: string }) {
  return (
    <button className={className} onClick={() => follow(link.to)}>
      {icon !== undefined && <Icon name={icon} size={17} />}
      {link.label}
    </button>
  );
}

/** A link that follows a route: its address under the live mount, the page's own navigation on a plain click. */
export function Go({ link, className, children }: { link: Link; className: string; children?: ReactNode }) {
  return (
    <a
      className={className}
      href={hrefOf(link.to)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        follow(link.to);
      }}
    >
      {children ?? link.label}
    </a>
  );
}

/** A figure that reads left to right whatever the page's direction (a phone number). */
export function Figure({ value, ltr, className = "jk-mono" }: { value: string; ltr: boolean; className?: string }) {
  return <span className={className}>{ltr && value !== "" ? <Bdi>{value}</Bdi> : value}</span>;
}

/** A dish's tags as words on a chip, "few left" among them (the card's own label already says them to a reader). */
export function Tags({ tags, left }: { tags: { key: string; label: string; tip: string }[]; left: string | null }) {
  if (tags.length === 0 && left === null) return null;
  return (
    <span className="sk-tags">
      {tags.map((tag) => (
        <span key={tag.key} className="sk-tag" data-t={tag.key} title={tag.tip}>
          {tag.label}
        </span>
      ))}
      {left !== null && (
        <span className="sk-tag" data-t="low">
          <Icon name="clock" size={11} />
          {left}
        </span>
      )}
    </span>
  );
}

/** The week's hours as a table of rows: the day or days, "Today" on today's, the hours (a figure, or words for a closed day). */
export function HoursTable({ rows, today }: { rows: HoursRow[]; today: string }) {
  return (
    <div className="sk-htable">
      {rows.map((r) => (
        <div className="sk-hrow" key={r.days} data-today={r.today ? "true" : "false"}>
          <span className="sk-hrow-days">{r.days}</span>
          {r.today && <span className="sk-hrow-today">{today}</span>}
          <span className={r.figure ? "jk-mono sk-hrow-hours" : "sk-hrow-hours"}>{r.hours}</span>
        </div>
      ))}
    </div>
  );
}
