/**
 * THE KITCHEN'S SKIN PANE (the Skin tab, a manager's): what diners see of the
 * order page, every part empty by default so the skin decides.
 *
 *   - The skin (Kitchen, Soft, Poster, Menu Board), each thumbnail drawn in
 *     the owner's own colours and corners, and the skin package worn over it,
 *     when one is (chosen in Studio › Skins), or the one the server's admin
 *     chose for every kitchen; a link to Studio › Skins for whoever may open
 *     it there.
 *   - The line under the kitchen's name.
 *   - The colours: the accent, a second accent, the page background and the
 *     surface, each a light value and an optional dark one. Hex values only:
 *     one that is not can't be saved. A colour that would make text hard to
 *     read is shown as a nearby one that reads, and the pane says so ("Shown
 *     as … so text stays readable"), worked out by the same hold the order
 *     page draws with (`../app/brand.ts`), over the chosen skin.
 *   - The faces for headings and for text, from the chosen skin's own list,
 *     and the corners.
 *   - The home page's sections in order (moved with buttons, from the keyboard
 *     too), each shown or not.
 *   - The announcement: on or off, its line, its link (a page of the
 *     kitchen's, or an address) and the link's words.
 *   - The footer: contact lines (in place of the © line), and links to the
 *     kitchen's pages elsewhere.
 *
 * Nothing reaches diners until "Make it live". EVERY FIELD MARKS THE PANE
 * CHANGED, and a field that can't be saved keeps "Make it live" off with the
 * bar naming it. Preview opens the order page in a new tab with the unsaved
 * values, marked "Preview: not live", through the skin kit's handshake
 * (`@adminiumjs/skin-kit/preview`: a one-time number in the address's
 * fragment, never a query string on the live page); the demo shows its own
 * order page instead. Never CSS, HTML or script: every value is a colour, a
 * choice from a list, plain words or a checked link.
 *
 * An install a release behind has none of these columns: the pane shows only
 * the fields its settings row has, and writes only those. Anyone but a
 * manager is told the skin is a manager's to set (Adminium 0.3.89 offers the
 * Skin row only to who may write the settings; the address still opens).
 *
 * The kitchen's screens are staff: no skin reaches them. The pane is drawn on
 * the kitchen's own tokens, with its own classes (`skin.css`).
 */
import { mix } from "@adminiumjs/skin-kit";
import { createPreviewHost, type PreviewHost, type PreviewValues } from "@adminiumjs/skin-kit/preview";
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, Contrast, ExternalLink, Info, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { holdTheme } from "../app/brand.ts";
import { changedParts, draftOf, hasProblems, ownerOf, previewOf, problemsOf, saveOf, takes, withSkin, type Part, type SkinDraft } from "../app/skinDraft.ts";
import type { SkinPackage } from "../data/ports.ts";
import { ANNOUNCEMENT_ROUTES, COLOUR_COLUMNS, COLOURS, hexOf, MAX, NETWORKS, PREVIEW_SHAPE, type Colour, type HomeSection, type Theme } from "../app/theme.ts";
import { FACE_CATALOGUE, FACES, LOOKS, SKIN_IDS, type FaceId, type SkinId } from "../diner/skins/looks.ts";
import { useI18n, type TFunction } from "../i18n/index.tsx";
import type { MessageKey } from "../i18n/messages/index.ts";

import "./skin.css";

/** What the kitchen's screen hands its Skin pane. */
export interface SkinPaneProps {
  /** The kitchen's settings row as the screen read it; null while it is read. */
  settings: Readonly<Record<string, unknown>> | null;
  /** Whether this person may set the skin (a manager). */
  mayEdit: boolean;
  /** Writes the changed columns; true once they are saved. */
  save: (values: Record<string, string | boolean | null>) => Promise<boolean>;
  /** The order page beside the kitchen's screens, where Preview opens; null where it can't be told. */
  customerAt: string | null;
  /** The install's own skin package, by its name, and whether the server's admin chose it for every kitchen; null for none. */
  skinPackage: () => Promise<SkinPackage | null>;
  /** Whether this person may open Studio's Skins (the link beside the package); none, no link. */
  mayOpenStudioSkins?: () => Promise<boolean>;
  /** The demo only: its own order page shows the unsaved skin, with "Make it live" saving it here. */
  previewHere?: (values: PreviewValues, makeLive: () => Promise<boolean>) => void;
}

const NAME: Record<SkinId, MessageKey> = { kitchen: "kskin.name.kitchen", soft: "kskin.name.soft", poster: "kskin.name.poster", board: "kskin.name.board" };
const NOTE: Record<SkinId, MessageKey> = { kitchen: "kskin.note.kitchen", soft: "kskin.note.soft", poster: "kskin.note.poster", board: "kskin.note.board" };
const COLOUR_NAME: Record<Colour, MessageKey> = { accent: "kskin.c.accent", accent2: "kskin.c.accent2", bg: "kskin.c.bg", surface: "kskin.c.surface" };
const COLOUR_HELP: Record<Colour, MessageKey> = { accent: "kskin.c.accent.help", accent2: "kskin.c.accent2.help", bg: "kskin.c.bg.help", surface: "kskin.c.surface.help" };
/** Each colour's token, and the token of the words drawn on it. */
const COLOUR_TOKEN: Record<Colour, [string, string]> = { accent: ["--accent", "--accent-fg"], accent2: ["--accent-2", "--accent-2-fg"], bg: ["--bg", "--fg"], surface: ["--surface", "--fg"] };
const SECTION_NAME: Record<HomeSection, MessageKey> = { hero: "kskin.sec.hero", strip: "kskin.sec.strip", featured: "kskin.sec.featured", sections: "kskin.sec.sections", hours: "kskin.sec.hours", findus: "kskin.sec.findus" };
const PART_NAME: Record<Part, MessageKey> = {
  skin: "kskin.part.skin",
  tagline: "kskin.part.tagline",
  colours: "kskin.part.colours",
  faces: "kskin.part.faces",
  shape: "kskin.part.shape",
  sections: "kskin.part.sections",
  announcement: "kskin.part.announcement",
  footer: "kskin.part.footer",
};
const SHAPES = ["square", "soft", "round"] as const;
const SHAPE_NAME: Record<(typeof SHAPES)[number], MessageKey> = { square: "kskin.shape.square", soft: "kskin.shape.soft", round: "kskin.shape.round" };
/** A corner's radius in the thumbnails and the corner marks, per shape and per skin's own. */
const RADIUS: Record<string, number> = { square: 1, soft: 6, round: 12 };
const OWN_RADIUS: Record<SkinId, number> = { kitchen: 9, soft: 12, poster: 3, board: 8 };
const DEVICE_FACE: Partial<Record<FaceId, MessageKey>> = { system: "kskin.face.system", serif: "kskin.face.serif", rounded: "kskin.face.rounded" };
/** The page each announcement route names, in the order page's own words. */
const PAGE_NAME: Record<(typeof ANNOUNCEMENT_ROUTES)[number], MessageKey> = { menu: "shell.nav.menu", orders: "shell.nav.orders", large: "shell.nav.large", hours: "shell.nav.hours", "find-us": "shell.nav.findUs" };

/** Studio's Skins, where a skin package is chosen (Adminium serves the app beside its dashboard, on one origin). */
const STUDIO_SKINS = "/studio/add-ons#skins";

type Held = ReturnType<typeof holdTheme>;

const faceName = (t: TFunction, face: FaceId): string => (DEVICE_FACE[face] === undefined ? (FACES[face].name ?? face) : t(DEVICE_FACE[face]!));

/** One skin as a thumbnail, in the owner's colours, faces and corners: drawn as SVG paint, never a style. */
function Thumb({ skin, draft, name, onPick }: { skin: SkinId; draft: SkinDraft; name: string; onPick: () => void }) {
  const { t } = useI18n();
  const held = useMemo(() => holdTheme(ownerOf(withSkin(draft, skin)), LOOKS[skin]), [skin, draft]);
  const tk = held.tokens.light;
  const heading = FACE_CATALOGUE[held.faces.heading ?? LOOKS[skin].faces.heading[0]!]!.stack;
  const radius = draft.shape === "" ? OWN_RADIUS[skin] : RADIUS[draft.shape]!;
  const line = mix(tk["--fg"]!, tk["--surface"]!, 16);
  const checked = draft.skin === skin;
  return (
    <label className="jn-sk-thumb" data-checked={checked || undefined}>
      {/* A picture laid out left to right in any language: its words sit where its boxes are. */}
      <svg className="jn-sk-pic" viewBox="0 0 160 96" direction="ltr" aria-hidden="true" focusable="false">
        <rect width="160" height="96" fill={tk["--bg"]} />
        <rect width="160" height="8" fill={tk["--accent-2"]} />
        <text x="8" y="22" fill={tk["--fg"]} fontFamily={heading} fontSize="10">
          {name}
        </text>
        <rect x="124" y="14" width="28" height="11" rx={Math.min(radius, 5.5)} fill={tk["--accent"]} />
        <rect x="8" y="31" width="144" height="27" rx={radius} fill={tk["--surface"]} stroke={line} />
        <text x="15" y="48" fill={tk["--fg"]} fontFamily={heading} fontSize="9">
          {t("shell.nav.menu")}
        </text>
        <rect x="8.5" y="64.5" width="68" height="24" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="83.5" y="64.5" width="68" height="24" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="16" y="72" width="30" height="8" rx={Math.min(radius, 4)} fill={tk["--accent"]} />
      </svg>
      {/* A press on the radio itself is heard as a click too: in the kitchen's screen a direct press did not always reach
          React as a change (seen in Chromium), while the label's did. Picking is the same either way. */}
      <span className="jn-sk-thumb-head">
        <input type="radio" name="jn-sk-pick" className="jn-sk-radio" checked={checked} onChange={onPick} onClick={onPick} />
        <span>{t(NAME[skin])}</span>
      </span>
      <span className="jn-sk-thumb-note">{t(NOTE[skin])}</span>
    </label>
  );
}

/** The colour as shown, with the words drawn on it: SVG paint, never a style. */
function Swatch({ fill, words }: { fill: string | null; words: string }) {
  return (
    <svg className="jn-sk-swatch" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" fill={fill ?? "none"} className="jn-sk-swatch-box" />
      {fill === null ? null : (
        <text x="12" y="15.5" textAnchor="middle" fill={words} fontSize="9.5" fontWeight="800">
          Aa
        </text>
      )}
    </svg>
  );
}

const Mono = ({ children }: { children: ReactNode }) => <span className="jn-sk-mono">{children}</span>;

/** A sentence with one value set in it, by the `{name}` blank: the value drawn as a node. */
function withValue(sentence: string, blank: string, value: ReactNode): ReactNode {
  const at = sentence.indexOf(`{${blank}}`);
  if (at === -1) return sentence;
  return (
    <>
      {sentence.slice(0, at)}
      {value}
      {sentence.slice(at + blank.length + 2)}
    </>
  );
}

/** One colour in one theme: its field, its swatch with words on it, and what the page does with it. */
function ColourField({ colour, theme, value, held, skin, onChange }: { colour: Colour; theme: Theme; value: string; held: Held; skin: SkinId; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const id = `jn-sk-c-${colour}-${theme}`;
  const typed = value.trim();
  const hex = hexOf(typed);
  const invalid = typed !== "" && hex === null;
  const [token, on] = COLOUR_TOKEN[colour];
  const tokens = held.tokens[theme] as Record<string, string>;
  // Every look names its own second accent (the kitchen's is its words' colour, `kitchenLook.ts`).
  const shown = tokens[token] ?? LOOKS[skin].tokens[theme][token] ?? "#000000";
  const own = (colour === "accent" ? LOOKS[skin].accent[theme] : LOOKS[skin].tokens[theme][token]) ?? shown;
  const msg: { tone: "danger" | "warn" | "plain"; body: ReactNode } | null = invalid
    ? { tone: "danger", body: t("kskin.c.invalid") }
    : hex !== null && shown !== hex
      ? { tone: "warn", body: withValue(t("kskin.c.shown", { hex: "{hex}" }), "hex", <Mono>{shown}</Mono>) }
      : typed === "" && theme === "dark"
        ? { tone: "plain", body: withValue(t("kskin.c.empty", { hex: "{hex}" }), "hex", <Mono>{shown}</Mono>) }
        : null;
  const MsgIcon = msg?.tone === "danger" ? CircleAlert : msg?.tone === "warn" ? Contrast : Info;
  return (
    <div className="jn-sk-field">
      <label htmlFor={id}>{theme === "light" ? t("kskin.light") : t("kskin.dark")}</label>
      <span className="jn-sk-cbox" data-invalid={invalid || undefined}>
        <Swatch fill={invalid ? null : shown} words={tokens[on] ?? "#000000"} />
        <input id={id} className="jn-sk-input jn-sk-input-mono" dir="ltr" value={value} maxLength={9} spellCheck={false} autoComplete="off" placeholder={t("kskin.c.own", { hex: own })} aria-invalid={invalid} aria-describedby={msg === null ? undefined : `${id}-msg`} onChange={(e) => onChange(e.target.value)} />
      </span>
      {msg === null ? null : (
        <span id={`${id}-msg`} className="jn-sk-cmsg" data-tone={msg.tone}>
          <MsgIcon size={13} aria-hidden="true" />
          <span>{msg.body}</span>
        </span>
      )}
    </div>
  );
}

/** A switch: a button that says whether it is on, named by the words beside it. */
function Switch({ on, labelledBy, onChange }: { on: boolean; labelledBy: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" className="jk-switch jn-sw" aria-checked={on} aria-labelledby={labelledBy} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

/** Up and down for one row of an ordered list, from the keyboard too: the focus follows the row. */
function MoveButtons({ name, first, last, onMove, idBase }: { name: string; first: boolean; last: boolean; onMove: (by: -1 | 1) => void; idBase: string }) {
  const { t } = useI18n();
  return (
    <>
      <button type="button" id={`${idBase}-up`} className="jn-sk-btn jn-sk-icon" disabled={first} aria-label={t("kskin.up", { name })} onClick={() => onMove(-1)}>
        <ArrowUp size={14} aria-hidden="true" />
      </button>
      <button type="button" id={`${idBase}-down`} className="jn-sk-btn jn-sk-icon" disabled={last} aria-label={t("kskin.down", { name })} onClick={() => onMove(1)}>
        <ArrowDown size={14} aria-hidden="true" />
      </button>
    </>
  );
}

function moved<T>(list: readonly T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** After a move, the focus follows the pressed button to the row's new place (or its other button at an end). */
function useFocusAfterMove(): (id: string, fallback: string) => void {
  const pending = useRef<[string, string] | null>(null);
  useEffect(() => {
    if (pending.current === null) return;
    const [id, fallback] = pending.current;
    pending.current = null;
    const el = document.getElementById(id) as HTMLButtonElement | null;
    (el !== null && !el.disabled ? el : document.getElementById(fallback))?.focus();
  });
  return (id, fallback) => {
    pending.current = [id, fallback];
  };
}

/** The pane, with its heading: the kitchen's screen draws it on its Skin tab. */
export function SkinPane(props: SkinPaneProps) {
  const { t } = useI18n();
  return (
    <section className="jn-sk" aria-labelledby="jn-sk-h">
      <h2 id="jn-sk-h" className="jn-sk-h">
        {t("kskin.tab")}
      </h2>
      {props.settings === null ? null : !props.mayEdit ? <p className="jn-sk-card jn-sk-hint">{t("kskin.manager")}</p> : <SkinForm {...props} settings={props.settings} />}
    </section>
  );
}

function SkinForm({ settings, save, customerAt, skinPackage, mayOpenStudioSkins, previewHere }: SkinPaneProps & { settings: Readonly<Record<string, unknown>> }) {
  const { t } = useI18n();
  const focusAfter = useFocusAfterMove();
  const columns = useMemo(() => takes(settings), [settings]);
  const saved = useMemo(() => draftOf(settings), [settings]);
  const savedKey = JSON.stringify(saved);
  const [state, setState] = useState<{ base: SkinDraft; draft: SkinDraft }>({ base: saved, draft: saved });
  // A fresh read: the draft follows it while nothing is unsaved, and keeps the owner's changes otherwise.
  useEffect(() => {
    setState((prev) => (changedParts(prev.draft, prev.base).length === 0 ? { base: saved, draft: saved } : { base: saved, draft: prev.draft }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);
  const { draft, base } = state;
  const live = useRef({ draft, base });
  live.current = { draft, base };
  const [busy, setBusy] = useState(false);

  const [pkg, setPkg] = useState<SkinPackage | null>(null);
  const [studio, setStudio] = useState(false);
  useEffect(() => {
    let on = true;
    void skinPackage().then((worn) => on && setPkg(worn));
    return () => {
      on = false;
    };
  }, [skinPackage]);
  useEffect(() => {
    let on = true;
    void mayOpenStudioSkins?.().then((may) => on && setStudio(may));
    return () => {
      on = false;
    };
  }, [mayOpenStudioSkins]);

  const makeLive = async (): Promise<boolean> => {
    const { draft: d, base: b } = live.current;
    if (hasProblems(problemsOf(d))) return false;
    const values = saveOf(d, b, columns);
    if (Object.keys(values).length === 0) return true;
    setBusy(true);
    try {
      const ok = await save(values);
      // Saved: what is live now is the draft, until the settings are read again.
      if (ok) setState((prev) => ({ base: prev.draft, draft: prev.draft }));
      return ok;
    } finally {
      setBusy(false);
    }
  };
  const makeLiveRef = useRef(makeLive);
  makeLiveRef.current = makeLive;

  // ── Preview: a tab of the order page this pane opened, answered through the kit's handshake ──
  const host = useRef<PreviewHost | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);
  useEffect(() => {
    if (customerAt === null || previewHere !== undefined) return undefined;
    const pageOrigin = new URL(customerAt, window.location.href).origin;
    const made = createPreviewHost(PREVIEW_SHAPE, { shopOrigin: pageOrigin, values: () => previewOf(live.current.draft, columns), makeLive: () => makeLiveRef.current() });
    host.current = made;
    setNonce(made.issue());
    return () => {
      made.stop();
      host.current = null;
    };
  }, [customerAt, columns, previewHere]);
  // An open preview follows the owner's changes.
  useEffect(() => host.current?.push(), [draft]);

  if (!columns.has("skin") || !columns.has("home_sections")) {
    return <p className="jn-sk-card jn-sk-hint">{t("kskin.update")}</p>;
  }

  const set = (patch: Partial<SkinDraft>) => setState((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  const changed = changedParts(draft, base);
  const problems = problemsOf(draft);
  const cantSave = hasProblems(problems);
  const held = holdTheme(ownerOf(draft), LOOKS[draft.skin]);
  const kitchenName = typeof settings["venue_name"] === "string" && settings["venue_name"].trim() !== "" ? settings["venue_name"] : t("kskin.name.kitchen");
  const has = (column: string) => columns.has(column);

  const bad = [
    ...problems.colours.map((p) => t("kskin.badField", { name: t(COLOUR_NAME[p.colour]), theme: p.theme === "light" ? t("kskin.lightLower") : t("kskin.darkLower") })),
    ...(problems.annAddress ? [t("kskin.address")] : []),
    ...(problems.annLabel ? [t("kskin.linkWords")] : []),
    ...(problems.links.length > 0 ? [t("kskin.social")] : []),
  ];
  const barLine = cantSave ? t("kskin.bar.bad", { what: bad.join(", ") }) : changed.length > 0 ? t("kskin.bar.changed", { what: changed.map((part) => t(PART_NAME[part])).join(", ") }) : t("kskin.bar.live");
  const BarIcon = cantSave ? CircleAlert : changed.length > 0 ? Pencil : CircleCheck;
  const faceOptions = (use: "heading" | "text") => LOOKS[draft.skin].faces[use];
  const sampleStack = (use: "heading" | "text") => FACE_CATALOGUE[(use === "heading" ? held.faces.heading : held.faces.text) ?? faceOptions(use)[0]!]!.stack;

  return (
    <div className="jn-sk-stack">
      <p className="jn-sk-hint">{t("kskin.hint")}</p>

      <div className="jn-sk-bar" data-tone={cantSave ? "danger" : changed.length > 0 ? "accent" : "pos"}>
        <p className="jn-sk-bar-line" id="jn-sk-bar-line" role="status">
          <BarIcon size={16} aria-hidden="true" />
          <span>{barLine}</span>
        </p>
        {previewHere !== undefined ? (
          <button type="button" className="jn-sk-btn" onClick={() => previewHere(previewOf(draft, columns), () => makeLiveRef.current())}>
            <ExternalLink size={14} aria-hidden="true" />
            {t("kskin.preview")}
          </button>
        ) : customerAt !== null && nonce !== null ? (
          // A link, not `noopener`: the tab asks this window, its opener, for the values; the number is spent once.
          <a
            className="jn-sk-btn"
            href={`${customerAt}#look-preview=${nonce}`}
            target="_blank"
            rel="opener"
            onClick={() => {
              // A fresh number for the next tab, once this one is on its way.
              setTimeout(() => setNonce(host.current?.issue() ?? null), 0);
            }}
          >
            <ExternalLink size={14} aria-hidden="true" />
            {t("kskin.preview")}
          </a>
        ) : null}
        <button type="button" className="jn-sk-btn" data-primary="" disabled={busy || changed.length === 0 || cantSave} aria-describedby="jn-sk-bar-line" onClick={() => void makeLive()}>
          {t("kskin.make")}
        </button>
      </div>

      {/* ── the skin ── */}
      <div className="jn-sk-card" role="group" aria-labelledby="jn-sk-pick-h">
        <div>
          <h3 id="jn-sk-pick-h">{t("kskin.tab")}</h3>
          <p className="jn-sk-hint">{t("kskin.pick.hint")}</p>
        </div>
        <div role="radiogroup" aria-labelledby="jn-sk-pick-h" className="jn-sk-thumbs">
          {SKIN_IDS.map((skin) => (
            <Thumb key={skin} skin={skin} draft={draft} name={kitchenName} onPick={() => setState((prev) => ({ ...prev, draft: withSkin(prev.draft, skin) }))} />
          ))}
        </div>
        {pkg === null ? null : (
          <p className="jn-sk-note">
            <Package size={16} aria-hidden="true" />
            <span>
              {t(pkg.server ? "kskin.package.server" : "kskin.package", { skin: t(NAME[draft.skin]), name: pkg.name })}
              {studio ? (
                <>
                  {" "}
                  <a className="jn-sk-note-link" href={STUDIO_SKINS} target="_blank" rel="noopener">
                    {t("kskin.package.studio")}
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </>
              ) : null}
            </span>
          </p>
        )}
      </div>

      {/* ── the line under the name ── */}
      {has("tagline") ? (
        <div className="jn-sk-card" role="group" aria-labelledby="jn-sk-tag-h">
          <div className="jn-sk-field">
            <label id="jn-sk-tag-h" htmlFor="jn-sk-tag" className="jn-sk-title">
              {t("kskin.tagline")}
            </label>
            <span className="jn-sk-hint">{t("kskin.tagline.hint")}</span>
            <input id="jn-sk-tag" className="jn-sk-input" dir="auto" maxLength={MAX.tagline} value={draft.tagline} onChange={(e) => set({ tagline: e.target.value })} />
          </div>
        </div>
      ) : null}

      {/* ── the colours ── */}
      {COLOURS.some((c) => has(COLOUR_COLUMNS[c].light)) ? (
        <div className="jn-sk-card" role="group" aria-labelledby="jn-sk-col-h">
          <div>
            <h3 id="jn-sk-col-h">{t("kskin.colours")}</h3>
            <p className="jn-sk-hint">{t("kskin.colours.hint")}</p>
          </div>
          {COLOURS.filter((c) => has(COLOUR_COLUMNS[c].light)).map((colour) => (
            <div key={colour} className="jn-sk-crow" role="group" aria-labelledby={`jn-sk-c-${colour}`}>
              <div>
                <div className="jn-sk-cname" id={`jn-sk-c-${colour}`}>
                  {t(COLOUR_NAME[colour])}
                </div>
                <div className="jn-sk-hint">{t(COLOUR_HELP[colour])}</div>
              </div>
              {(["light", "dark"] as const)
                .filter((theme) => has(COLOUR_COLUMNS[colour][theme]))
                .map((theme) => (
                  <ColourField key={theme} colour={colour} theme={theme} value={draft.colours[colour][theme]} held={held} skin={draft.skin} onChange={(v) => set({ colours: { ...draft.colours, [colour]: { ...draft.colours[colour], [theme]: v } } })} />
                ))}
            </div>
          ))}
        </div>
      ) : null}

      {/* ── the faces and the corners ── */}
      {has("heading_face") || has("shape") ? (
        <div className="jn-sk-card" role="group" aria-labelledby="jn-sk-type-h">
          <h3 id="jn-sk-type-h">{t("kskin.type")}</h3>
          {has("heading_face") && has("text_face") ? (
            <div className="jn-sk-grid">
              {(["heading", "text"] as const).map((use) => (
                <div key={use} className="jn-sk-field">
                  <label htmlFor={`jn-sk-face-${use}`}>{use === "heading" ? t("kskin.headings") : t("kskin.text")}</label>
                  <select id={`jn-sk-face-${use}`} className="jn-sk-input" value={use === "heading" ? draft.headingFace : draft.textFace} onChange={(e) => set(use === "heading" ? { headingFace: e.target.value } : { textFace: e.target.value })}>
                    <option value="">{t("kskin.faceOwn", { face: faceName(t, faceOptions(use)[0]!) })}</option>
                    {faceOptions(use)
                      .slice(1)
                      .map((face) => (
                        <option key={face} value={face}>
                          {faceName(t, face)}
                        </option>
                      ))}
                  </select>
                  <span className="jn-sk-sample" data-heading={use === "heading" || undefined} style={{ fontFamily: sampleStack(use) }}>
                    {use === "heading" ? t("kskin.sample.heading") : t("kskin.sample.text")}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {has("shape") ? (
            <fieldset className="jn-sk-fieldset">
              <legend>{t("kskin.corners")}</legend>
              <div className="jn-sk-corners">
                {(["", ...SHAPES] as const).map((shape) => (
                  <label key={shape || "own"} className="jn-sk-corner" data-checked={draft.shape === shape || undefined}>
                    <input type="radio" name="jn-sk-shape" className="jn-sk-radio" checked={draft.shape === shape} onChange={() => set({ shape })} onClick={() => set({ shape })} />
                    <svg className="jn-sk-corner-mark" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
                      <rect x="1" y="1" width="26" height="18" rx={Math.min(9, (shape === "" ? OWN_RADIUS[draft.skin] : RADIUS[shape]!) * 0.8)} />
                    </svg>
                    {shape === "" ? t("kskin.cornersOwn") : t(SHAPE_NAME[shape])}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
        </div>
      ) : null}

      {/* ── the home page's sections ── */}
      {has("home_sections") ? (
        <div className="jn-sk-card" role="group" aria-labelledby="jn-sk-sec-h">
          <div>
            <h3 id="jn-sk-sec-h">{t("kskin.sections")}</h3>
            <p className="jn-sk-hint">{t("kskin.sections.hint")}</p>
          </div>
          <ol className="jn-sk-list" aria-labelledby="jn-sk-sec-h">
            {draft.sections.map((row, i) => {
              const name = t(SECTION_NAME[row.section]);
              const idBase = `jn-sk-sec-${row.section}`;
              return (
                <li key={row.section} className="jn-sk-item">
                  <span className="jn-sk-n" aria-hidden="true">
                    {String(i + 1)}
                  </span>
                  <span id={`${idBase}-name`} className="jn-sk-item-name" data-off={!row.shown || undefined}>
                    {name}
                  </span>
                  <MoveButtons
                    name={name}
                    idBase={idBase}
                    first={i === 0}
                    last={i === draft.sections.length - 1}
                    onMove={(by) => {
                      set({ sections: moved(draft.sections, i, by) });
                      focusAfter(`${idBase}-${by < 0 ? "up" : "down"}`, `${idBase}-${by < 0 ? "down" : "up"}`);
                    }}
                  />
                  <Switch on={row.shown} labelledBy={`${idBase}-name`} onChange={(shown) => set({ sections: draft.sections.map((s, j) => (j === i ? { ...s, shown } : s)) })} />
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      {/* ── the announcement ── */}
      {has("announcement_text") ? (
        <div className="jn-sk-card" role="group" aria-labelledby="jn-sk-ann-h">
          <div className="jn-sk-switch-row">
            <span>
              <strong id="jn-sk-ann-h" className="jn-sk-title">
                {t("kskin.ann")}
              </strong>
              <small className="jn-sk-hint">{t("kskin.ann.hint")}</small>
            </span>
            {has("announcement_on") ? <Switch on={draft.annOn} labelledBy="jn-sk-ann-h" onChange={(annOn) => set({ annOn })} /> : null}
          </div>
          <div className="jn-sk-field">
            <label htmlFor="jn-sk-ann-text">{t("kskin.text")}</label>
            <input id="jn-sk-ann-text" className="jn-sk-input" dir="auto" maxLength={MAX.announcementText} value={draft.annText} disabled={!draft.annOn} onChange={(e) => set({ annText: e.target.value })} />
          </div>
          {has("announcement_link") ? (
            <div className="jn-sk-grid">
              <div className="jn-sk-field">
                <label htmlFor="jn-sk-ann-link">{t("kskin.link")}</label>
                <select id="jn-sk-ann-link" className="jn-sk-input" value={draft.annLinkKind} disabled={!draft.annOn} onChange={(e) => set({ annLinkKind: e.target.value })}>
                  <option value="">{t("kskin.noLink")}</option>
                  {ANNOUNCEMENT_ROUTES.map((route) => (
                    <option key={route} value={route}>
                      {t(PAGE_NAME[route])}
                    </option>
                  ))}
                  <option value="address">{t("kskin.address.kind")}</option>
                </select>
              </div>
              {draft.annLinkKind === "address" ? (
                <div className="jn-sk-field">
                  <label htmlFor="jn-sk-ann-address">{t("kskin.address")}</label>
                  <input id="jn-sk-ann-address" className="jn-sk-input jn-sk-input-mono" dir="ltr" maxLength={MAX.announcementLink} placeholder="https://" value={draft.annAddress} disabled={!draft.annOn} aria-invalid={problems.annAddress} aria-describedby="jn-sk-ann-address-help" onChange={(e) => set({ annAddress: e.target.value })} />
                  <span id="jn-sk-ann-address-help" className={problems.annAddress ? "jn-sk-err" : "jn-sk-hint"}>
                    {problems.annAddress ? t("kskin.address.bad") : t("kskin.address.help")}
                  </span>
                </div>
              ) : null}
              {draft.annLinkKind !== "" && has("announcement_link_label") ? (
                <div className="jn-sk-field">
                  <label htmlFor="jn-sk-ann-label">{t("kskin.linkWords")}</label>
                  <input id="jn-sk-ann-label" className="jn-sk-input" dir="auto" maxLength={MAX.announcementLabel} value={draft.annLabel} disabled={!draft.annOn} aria-invalid={problems.annLabel} aria-describedby={problems.annLabel ? "jn-sk-ann-label-err" : undefined} onChange={(e) => set({ annLabel: e.target.value })} />
                  {problems.annLabel ? (
                    <span id="jn-sk-ann-label-err" className="jn-sk-err">
                      {t("kskin.linkWords.bad")}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ── the footer ── */}
      {has("footer_contact") || has("footer_links") ? (
        <div className="jn-sk-card" role="group" aria-labelledby="jn-sk-foot-h">
          <div>
            <h3 id="jn-sk-foot-h">{t("kskin.footer")}</h3>
            <p className="jn-sk-hint">{t("kskin.footer.hint")}</p>
          </div>
          <div className="jn-sk-grid">
            {has("footer_contact") ? (
              <div className="jn-sk-tight" role="group" aria-labelledby="jn-sk-contact-h">
                <span className="jn-sk-label" id="jn-sk-contact-h">
                  {t("kskin.contact")}
                </span>
                {draft.contact.map((line, i) => (
                  <div key={i} className="jn-sk-rowfield">
                    <input className="jn-sk-input" dir="auto" maxLength={MAX.contactLine} value={line} aria-label={t("kskin.contact.n", { n: String(i + 1) })} onChange={(e) => set({ contact: draft.contact.map((l, j) => (j === i ? e.target.value : l)) })} />
                    <button type="button" className="jn-sk-btn jn-sk-icon" aria-label={t("kskin.contact.remove", { n: String(i + 1) })} onClick={() => set({ contact: draft.contact.filter((_, j) => j !== i) })}>
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {draft.contact.length < MAX.contactLines ? (
                  <button type="button" className="jn-sk-btn jn-sk-add" onClick={() => set({ contact: [...draft.contact, ""] })}>
                    <Plus size={14} aria-hidden="true" />
                    {t("kskin.contact.add")}
                  </button>
                ) : null}
              </div>
            ) : null}
            {has("footer_links") ? (
              <div className="jn-sk-tight" role="group" aria-labelledby="jn-sk-links-h">
                <span className="jn-sk-label" id="jn-sk-links-h">
                  {t("kskin.social")}
                </span>
                {draft.links.map((link, i) => {
                  const wrong = problems.links.includes(i);
                  return (
                    <div key={i} className="jn-sk-tight">
                      <div className="jn-sk-rowfield">
                        <select className="jn-sk-input jn-sk-network" value={link.network} aria-label={t("kskin.social.network", { n: String(i + 1) })} onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, network: e.target.value } : l)) })}>
                          {[...NETWORKS, ...((NETWORKS as readonly string[]).includes(link.network) ? [] : [link.network])].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                        <input
                          className="jn-sk-input jn-sk-input-mono"
                          dir="ltr"
                          value={link.url}
                          maxLength={MAX.link}
                          placeholder="https://"
                          aria-label={t("kskin.social.address", { n: String(i + 1) })}
                          aria-invalid={wrong}
                          aria-describedby={wrong ? `jn-sk-link-${String(i)}-bad` : undefined}
                          onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, url: e.target.value } : l)) })}
                        />
                        <button type="button" className="jn-sk-btn jn-sk-icon" aria-label={t("kskin.social.remove", { n: String(i + 1) })} onClick={() => set({ links: draft.links.filter((_, j) => j !== i) })}>
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {wrong ? (
                        <span id={`jn-sk-link-${String(i)}-bad`} className="jn-sk-err">
                          {t("kskin.social.bad")}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
                {draft.links.length < MAX.links ? (
                  <button type="button" className="jn-sk-btn jn-sk-add" onClick={() => set({ links: [...draft.links, { network: NETWORKS[0], url: "" }] })}>
                    <Plus size={14} aria-hidden="true" />
                    {t("kskin.social.add")}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
