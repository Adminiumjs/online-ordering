/**
 * What a dish looks like wherever it shows: its tile (the photo, or a
 * coloured tile with its icon), its price for display ("from $15.50"), its
 * tags and "2 left today", and whether it can be ordered on the day the diner
 * is ordering for — Adminium's answer for that day's portions.
 */
import type { CSSProperties } from "react";

import { Icon } from "../components/Icon.tsx";
import { useI18n } from "../i18n/index.tsx";
import { fromPrice, portionsOf, type Dish } from "../lib/menu.ts";
import type { Day } from "../lib/venueTime.ts";
import { useDiner } from "../state/diner.ts";
import { useFmt } from "../app/venue.ts";

/**
 * The coloured tile the design draws where there is no photo: three tones of
 * the dish's own hue (`--jn-hue`, its neighbours `--jn-hue-2`/`-3`), drawn by
 * the tile's tokens (`--jn-tile`, `--jn-tile-fg` in `tokens.css`), so a look
 * moves the tones while the hue stays the dish's.
 */
export function tileStyle(hue: number, radius: string | 0, ratio?: string): CSSProperties {
  const hues = { "--jn-hue": String(hue), "--jn-hue-2": String((hue + 34) % 360), "--jn-hue-3": String((hue + 344) % 360) } as CSSProperties;
  return { ...hues, borderRadius: radius, background: "var(--jn-tile)", border: "1px solid var(--jn-tile-edge)", ...(ratio === undefined ? {} : { aspectRatio: ratio }) };
}

/** A photo over its tile, or the tile and the icon. Decorative: the words beside it name the dish. */
export function Tile({ hue, icon, photo, radius, ratio, iconSize, style }: { hue: number; icon: Dish["icon"] | null; photo: string | null; radius: string | 0; ratio?: string; iconSize: number; style?: CSSProperties }) {
  return (
    <div className="jk-tile" style={{ ...tileStyle(hue, radius, ratio), ...style }}>
      {photo !== null ? <img src={photo} alt="" loading="lazy" /> : icon !== null && <span aria-hidden="true" style={{ display: "inline-flex", color: "var(--jn-tile-fg)" }}><Icon name={icon} size={iconSize} stroke={1.25} /></span>}
    </div>
  );
}

/** "$12.50", or "from $15.50" when options add to it. */
export function usePriceLabel(): (dish: Dish) => string {
  const { t } = useI18n();
  const fmt = useFmt();
  return (dish) => {
    const price = fromPrice(dish);
    return price.from ? t("dish.from", { price: fmt.money(price.value) }) : fmt.money(price.value);
  };
}

/** Whether a dish needs building: it has an option group the diner must choose from. */
export const needsBuilding = (dish: Dish): boolean => dish.groups.some((g) => g.min >= 1);

/** A dish's portions on a day: sold out, or how many are left when few are. */
export function usePortions(day: Day): (dish: Dish) => { soldOut: boolean; left: number | null } {
  const states = useDiner((s) => s.dishes[day]) ?? null;
  return (dish) => {
    const p = portionsOf(states, dish.id);
    return { soldOut: p.soldOut || !dish.available, left: p.left };
  };
}

const TAG_TONES: Record<string, [string, string]> = { V: ["var(--pos-soft)", "var(--pos)"], Spicy: ["var(--danger-soft)", "var(--danger)"] };

/** The words on a dish's tags and its "2 left today", as its card and its sheet draw them. */
export function useDishTags(): (dish: Dish, left: number | null, day: Day, today: Day) => { tags: { key: string; label: string; tip: string }[]; left: string | null } {
  const { t } = useI18n();
  const fmt = useFmt();
  return (dish, left, day, today) => ({
    tags: dish.tags.filter((tag) => tag === "V" || tag === "Spicy").map((tag) => ({ key: tag, label: t(tag === "V" ? "tags.V" : "tags.Spicy"), tip: t(tag === "V" ? "tags.V.tip" : "tags.Spicy.tip") })),
    left: left !== null && left > 0 && left < 5 ? (day === today ? t("dish.leftToday", {}, left) : t("dish.leftFor", { day: fmt.weekday(day) }, left)) : null,
  });
}

/** A dish's tags, each in its tone, and "2 left today"; nothing when it has neither. */
export function TagRow({ tags, left }: { tags: { key: string; label: string; tip: string }[]; left: string | null }) {
  if (tags.length === 0 && left === null) return null;
  return (
    <div className="jn-tags">
      {tags.map((tag) => {
        const [bg, fg] = TAG_TONES[tag.key] ?? ["var(--surface-3)", "var(--fg-muted)"];
        return (
          <span key={tag.key} className="jk-tag" title={tag.tip} style={{ background: bg, color: fg }}>
            {tag.label}
          </span>
        );
      })}
      {left !== null && (
        <span className="jk-tag jn-tag-left">
          <Icon name="clock" size={11} />
          {left}
        </span>
      )}
    </div>
  );
}

export function DishTags({ dish, left, day, today }: { dish: Dish; left: number | null; day: Day; today: Day }) {
  const row = useDishTags()(dish, left, day, today);
  return <TagRow tags={row.tags} left={row.left} />;
}

/** "Sold out today" or "Sold out for Wednesday": the words on a dish sold out for the day. */
export function useSoldOutWords(): (day: Day, today: Day) => string {
  const { t } = useI18n();
  const fmt = useFmt();
  return (day, today) => (day === today ? t("dish.soldOutToday") : t("dish.soldOutFor", { day: fmt.weekday(day) }));
}
