/**
 * The message registry.
 *
 * The app's strings are split across area modules under `../strings/` so
 * they can be authored without one enormous file. This module is the only
 * place that knows they are separate: it flattens them into one bundle per
 * locale, which is what the runtime looks keys up in.
 *
 * Keys must be unique across areas — a later area silently wins a collision,
 * so namespace them (`shell.*`, `home.*`, `kitchen.*`).
 */
import type { Translated } from "../untranslated.ts";
import { LOCALE_TAGS, type LocaleTag } from "../locales.ts";
import { shell } from "../strings/shell.ts";
import { diner } from "../strings/diner.ts";
import { kitchen } from "../strings/kitchen.ts";
import { payments } from "../strings/payments.ts";
import { law } from "../strings/law.ts";
import { skin } from "../strings/skin.ts";
import { surface } from "../strings/surface.ts";

/**
 * Parity guard. `en-US` defines the keys; the other seven must each carry a
 * string for every one of them. A translation module that is missing an English
 * key is a COMPILE error here rather than a silent per-key fallback to English
 * at runtime — which is the failure mode this whole layer exists to prevent.
 */
type Area<EN extends Record<string, string>> = { "en-US": EN } & Record<
  Exclude<LocaleTag, "en-US">,
  Translated<EN>
>;

const AREAS: [Area<(typeof shell)["en-US"]>, Area<(typeof diner)["en-US"]>, Area<(typeof kitchen)["en-US"]>, Area<(typeof payments)["en-US"]>, Area<(typeof law)["en-US"]>, Area<(typeof skin)["en-US"]>, Area<(typeof surface)["en-US"]>] = [shell, diner, kitchen, payments, law, skin, surface];

export const MESSAGES = Object.fromEntries(
  LOCALE_TAGS.map((t) => [t, Object.assign({}, ...AREAS.map((a) => a[t] ?? {}))]),
) as Record<LocaleTag, Record<string, string>>;

/** Keys are typed off English — the source of truth — so a typo is a compile error. */
export type MessageKey = keyof (typeof shell)["en-US"] | keyof (typeof diner)["en-US"] | keyof (typeof kitchen)["en-US"] | keyof (typeof payments)["en-US"] | keyof (typeof law)["en-US"] | keyof (typeof skin)["en-US"] | keyof (typeof surface)["en-US"];
