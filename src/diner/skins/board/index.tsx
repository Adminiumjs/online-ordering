/**
 * MENU BOARD'S DRAWINGS OF THE ORDER PAGE'S SLOTS: Online Ordering's own
 * skin, the kitchen's printed menu and its specials board (comp
 * `JuniperShop`, its `[data-skin=board]` frames). Cream card stock, bottle
 * green, mustard, Oswald capitals; no shadows, no pills.
 *
 *   header           the family's markup (`../family.tsx`): the name in
 *                    capitals over a double rule, the nav in capitals, the
 *                    current one underlined, the cart's count on a mustard disc
 *   footer           the family's markup on a cream card in a double frame,
 *                    the week's hours repeated in mono
 *   home.hero        the specials board: a green panel, the kicker, the
 *                    headline in big capitals, the words, the presses, the open
 *                    pill, a square picture; closed, the next day's card (no
 *                    badge on the picture, as the comp draws it)
 *   home.strip       the family's three cards, ruled
 *   home.featured    a second board: the title in capitals, the way to the
 *                    menu, a double rule, each dish a printed line; the VAT
 *                    line under the board, on the page's ground
 *   dish.card        a printed menu line: the name in capitals, dot leaders to
 *                    the price in mono, the words, each tag a round letter
 *                    stamp with its name beside it, sold out struck through
 *                    with the words; a photo only where the dish has one
 *   home.categories  capital tabs under a double rule, each with its count
 *   home.hours       the family's markup as a ruled mono table
 *   home.findus      the family's markup
 */
import type { ComponentType } from "react";

import { Icon } from "../../../components/Icon.tsx";
import { Host } from "../../skin/hosts.tsx";
import type { SlotId, SlotProps } from "../../skin/props.ts";
import { follow } from "../../skin/routes.ts";
import { Slot } from "../../skin/slot.tsx";
import { Announcement, FindUs, Footer, Header, Hours, Strip } from "../family.tsx";
import { Pic, Press } from "../parts.tsx";

/** A tag's stamp: its key's first letters, in capitals ("V", "SP"). */
const stampOf = (key: string): string => (key.length <= 1 ? key : key.slice(0, 2)).toUpperCase();

function Hero({ open, eyebrow, title, text, own, first, second, next, picture }: SlotProps["home.hero"]) {
  return (
    <section className="jk-shell sk-board-sec">
      <div className="sk-board sk-on-accent" data-open={open ? "true" : "false"}>
        <div className="sk-board-hero">
          <div className="sk-board-words">
            <span className="sk-board-k">{eyebrow}</span>
            <h1 className={own.title ? "jk-own sk-board-t" : "sk-board-t"}>{title}</h1>
            <p className={own.text ? "jk-own sk-board-sub" : "sk-board-sub"}>{text}</p>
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
          <Pic image={picture} icon={open ? "chef-hat" : "moon"} size={56} className="sk-board-pic" />
        </div>
      </div>
    </section>
  );
}

function Featured({ items, all, t }: SlotProps["home.featured"]) {
  return (
    <section className="jk-shell sk-board-sec">
      <div className="sk-board sk-on-accent">
        <div className="sk-board-head">
          <h2 className="sk-board-k sk-board-specials">{t.title}</h2>
          <button className="sk-link" onClick={() => follow(all.to)}>
            {all.label}
            <Icon name="arrow-right" size={14} className="jk-flip" />
          </button>
        </div>
        <hr className="sk-board-rule" />
        <div className="sk-dishes">
          {items.map((item) => (
            <Slot key={item.to} id="dish.card" props={{ item, where: "featured" }} />
          ))}
        </div>
      </div>
      {/* "Prices include VAT." (EU mode) under the board, on the page's own ground. */}
      <div className="sk-board-vat">
        <Host id="vat" />
      </div>
    </section>
  );
}

function DishCard({ item }: SlotProps["dish.card"]) {
  const sold = item.soldOut !== null;
  return (
    <div className="sk-dish" data-sold={sold ? "true" : "false"} data-photo={item.photo !== null ? "true" : "false"}>
      <button className="sk-dish-hit" onClick={() => follow(item.to)} disabled={sold} aria-label={item.aria}>
        {item.photo !== null && <Pic image={item.photo} icon={null} size={0} className="sk-dish-pic" />}
        <span className="sk-dish-body">
          <span className="sk-dish-line">
            <span className="sk-dish-name">{item.name}</span>
            <span className="sk-lead-dots" aria-hidden="true" />
            <span className="jk-mono sk-dish-price">{item.price}</span>
          </span>
          {item.desc !== "" && <span className="jk-own sk-dish-desc">{item.desc}</span>}
          {(item.tags.length > 0 || item.left !== null) && (
            <span className="sk-tags">
              {item.tags.map((tag) => (
                <span key={tag.key} className="sk-stamped" title={tag.tip}>
                  <span className="sk-stamp" data-t={tag.key} aria-hidden="true">
                    {stampOf(tag.key)}
                  </span>
                  {tag.label}
                </span>
              ))}
              {item.left !== null && (
                <span className="sk-tag" data-t="low">
                  {item.left}
                </span>
              )}
            </span>
          )}
          {item.soldOut !== null && <span className="sk-sold">{item.soldOut}</span>}
        </span>
      </button>
    </div>
  );
}

function Categories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section className="jk-shell sk-sec">
      <h2 className="sk-h2 sk-cats-title">{t.title}</h2>
      <div className="sk-cats">
        {items.map((c) => (
          <button key={c.to} className="sk-cat" onClick={() => follow(c.to)}>
            <span className="sk-cat-name">{c.name}</span>
            <span className="jk-mono sk-cat-n">{c.countLine}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Every slot, as Menu Board draws it. */
export const BOARD: { readonly [K in SlotId]: ComponentType<SlotProps[K]> } = {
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
