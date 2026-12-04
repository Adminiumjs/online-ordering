/**
 * The menu: every dish the kitchen offers online, by section, with its
 * price, tags and — for the day the diner is ordering for — "2 left" or
 * "Sold out". Before the kitchen opens for the day, or once today's pickups
 * are gone, the menu is for tomorrow and says so.
 */
import { Icon } from "../components/Icon.tsx";
import { useI18n } from "../i18n/index.tsx";
import { Rich } from "../i18n/rich.tsx";
import { hoursOn } from "../lib/day.ts";
import { activeDay, loadDiner, useDiner } from "../state/diner.ts";
import { useUi } from "../state/ui.ts";
import { useFmt } from "../app/venue.ts";
import { useDishItem } from "./skin/build.ts";
import { Slot } from "./skin/slot.tsx";
import { useDay } from "./useDay.ts";
import { VatNote } from "./law.tsx";

export function MenuPage() {
  const { t } = useI18n();
  const fmt = useFmt();
  const day = useDay();
  const load = useDiner((s) => s.load);
  const data = useDiner((s) => s.data);
  useDiner((s) => s.pickDay);
  const category = useUi((s) => s.category);
  const forDay = activeDay(day.now);
  const preorder = forDay !== day.today;
  const forHours = data === null ? null : hoursOn(forDay, data.hours, data.closures);
  const menu = data?.menu ?? null;
  const categories = menu?.categories ?? [];
  const list = (menu?.dishes ?? []).filter((d) => d.online && (category === "all" || d.categoryId === category));
  const chosen = categories.find((c) => c.id === category);
  const itemOf = useDishItem(forDay, day.today);
  return (
    <div className="jn-view jk-shell">
      <div className="jn-menu">
        <h1 className="jn-menu-title">{t("menu.title")}</h1>
        <p className="jn-menu-intro">{t("menu.intro")}</p>
        {/* EU mode: every price on the menu, once, "incl. VAT". */}
        <VatNote style={{ marginBlockStart: 8 }} />
        {preorder && forHours !== null && forHours.open && (
          <div className="jn-menu-preorder">
            <Icon name="sunrise" size={16} style={{ color: "var(--accent-ink)", marginBlockStart: 1 }} />
            <span className="jn-menu-preorder-words">
              <Rich
                text={t("menu.preorder")}
                parts={{
                  day: <strong className="jn-menu-day">{fmt.dayLong(forDay)}</strong>,
                  time: <span className="jk-mono jn-menu-time">{fmt.wall(forDay, forHours.opens)}</span>,
                }}
              />
            </span>
          </div>
        )}
        <div role="group" aria-label={t("menu.categories")} className="jn-row jn-menu-tabs">
          <button className="jn-chip jk-chip" aria-pressed={category === "all"} onClick={() => useUi.setState({ category: "all" })}>
            {t("menu.everything")}
          </button>
          {categories.map((c) => (
            <button key={c.id} className="jn-chip jk-chip" aria-pressed={category === c.id} onClick={() => useUi.setState({ category: c.id })}>
              {c.name}
            </button>
          ))}
        </div>
        {load === "ok" && (
          <>
            <div className="jn-menu-grid">
              {list.map((dish) => (
                <Slot key={dish.id} id="dish.card" props={{ item: itemOf(dish), where: "menu" }} />
              ))}
            </div>
            {list.length === 0 && (
              <div className="jn-menu-empty">
                {chosen === undefined ? t("menu.empty") : t("menu.emptyIn", { name: chosen.name })}
              </div>
            )}
          </>
        )}
        {load === "busy" && (
          <div className="jn-menu-loading" role="status" aria-busy="true" aria-label={t("home.loading")}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div className="jn-menu-skel" key={n}>
                <div className="jn-skel jn-menu-skel-pic" />
                <div className="jn-menu-skel-body">
                  <div className="jn-skel jn-menu-skel-line" />
                  <div className="jn-skel jn-menu-skel-line-2" />
                  <div className="jn-skel jn-menu-skel-line-3" />
                </div>
              </div>
            ))}
          </div>
        )}
        {load === "err" && (
          <div className="jn-menu-failed" role="alert">
            <span className="jn-menu-failed-icon">
              <Icon name="wifi-off" size={24} />
            </span>
            <span className="jn-menu-failed-words">{t("home.loadError")}</span>
            <button className="jn-gi jk-btn-ghost jn-menu-retry" onClick={() => void loadDiner()}>
              <Icon name="rotate-cw" size={16} />
              {t("shell.retry")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
