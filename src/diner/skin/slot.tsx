/**
 * A SLOT POINT: where the order page hands a part of its chrome or its home
 * page to the look.
 *
 * The page gives a slot its props (`props.ts`) and the slot's own words in the
 * diner's language (`t`, the page's own messages), and the look draws it: a
 * skin package the kitchen wears, through the skin kit's slot (`makeSlot`),
 * with the kitchen's own look as the fallback; the built-in skin the kitchen
 * wears (`../skins/`), which draws every slot; the kitchen's own look
 * (`kitchen.tsx`) otherwise. The wrapper is `display: contents` (`.jn-slot`),
 * so it draws no box and the page lays out as it always did; it marks where a
 * slot's DOM begins and ends (`data-slot`).
 */
import { makeSlot } from "@adminiumjs/skin-kit/react";
import type { ComponentType } from "react";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
import { drives } from "../../state/diner.ts";
import { skinFor } from "../skins/index.ts";
import { useWorn } from "../skins/worn.ts";
import { KITCHEN } from "./kitchen.tsx";
import type { SlotId, SlotProps } from "./props.ts";

/** Each slot's own words, from the page's messages. */
export const WORDS: { [K in SlotId]: (t: TFunction) => SlotProps[K]["t"] } = {
  announcement: (t) => ({ label: t("skin.announcement") }),
  header: () => ({}),
  footer: (t) => ({ order: t("shell.footer.order"), pickupOnly: t(drives() ? "home.both.footer" : "shell.footer.pickupOnly") }),
  "home.hero": () => ({}),
  "home.strip": (t) => ({ how: t(drives() ? "home.both.how" : "home.how"), findUs: t("home.findUs") }),
  "home.featured": (t) => ({ title: t("home.featured"), sub: t("home.featured.sub") }),
  "home.categories": (t) => ({ title: t("home.sections") }),
  "home.hours": (t) => ({ title: t("hours.title"), today: t("hours.today") }),
  "home.findus": (t) => ({ title: t("findUs.title") }),
  "dish.card": () => ({}),
};

const useT = (): TFunction => useI18n().t;
/** The worn built-in skin's drawing of a slot, where it draws one; the kitchen's otherwise. */
const useDrawing = <K extends SlotId>(id: K): ComponentType<SlotProps[K]> => {
  const worn = useWorn();
  return (skinFor(worn).drawings[id] ?? KITCHEN[id]) as unknown as ComponentType<SlotProps[K]>;
};

/** `<Slot id="home.hero" props={…} />`: the look's drawing of the slot. */
export const Slot = makeSlot<SlotProps, TFunction>({ className: "jn-slot", words: WORDS, useT, useDrawing });

export type { SlotInput } from "./props.ts";
