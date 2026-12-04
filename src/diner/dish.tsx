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

export function DishTags({ dish, left, day, today }: { dish: Dish; left: number | null; day: Day; today: Day }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const tags = dish.tags.filter((tag) => tag === "V" || tag === "Spicy");
  const low = left !== null && left > 0 && left < 5;
  if (tags.length === 0 && !low) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBlockStart: "auto", paddingBlockStart: 6, flexWrap: "wrap" }}>
      {tags.map((tag) => {
        const [bg, fg] = TAG_TONES[tag] ?? ["var(--surface-3)", "var(--fg-muted)"];
        return (
          <span key={tag} className="jk-tag" title={t(tag === "V" ? "tags.V.tip" : "tags.Spicy.tip")} style={{ background: bg, color: fg }}>
            {t(tag === "V" ? "tags.V" : "tags.Spicy")}
          </span>
        );
      })}
      {low && (
        <span className="jk-tag" style={{ background: "var(--accent-soft)", color: "var(--accent-ink)" }}>
          <Icon name="clock" size={11} />
          {day === today ? t("dish.leftToday", {}, left) : t("dish.leftFor", { day: fmt.weekday(day) }, left)}
        </span>
      )}
    </div>
  );
}

export function SoldOutVeil({ day, today }: { day: Day; today: Day }) {
  const { t } = useI18n();
  const fmt = useFmt();
  return (
    <span style={{ position: "absolute", inset: 0, zIndex: 2, display: "flex", alignItems: "center", justifyContent: "center", background: "var(--scrim-soft)", backdropFilter: "saturate(.25) blur(1px)" }}>
      <span style={{ padding: "7px 14px", borderRadius: "var(--radius-pill)", background: "var(--surface)", border: "1px solid var(--border-strong)", fontSize: "calc(var(--text-2xs) + 0.5px)", fontWeight: "var(--weight-heavy)", letterSpacing: ".06em", textTransform: "uppercase", color: "var(--fg-muted)" }}>
        {day === today ? t("dish.soldOutToday") : t("dish.soldOutFor", { day: fmt.weekday(day) })}
      </span>
    </span>
  );
}
