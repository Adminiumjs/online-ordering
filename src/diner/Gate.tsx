/**
 * THE CUSTOMER SURFACE'S GATE ON THE ORDER PAGE (`../app/gate.ts`): the
 * screen drawn where a visitor the surface keeps out asked for any other, a
 * rules screen inside the order page's header and footer, with the legal band
 * after them.
 *
 *   - closed: "This page is closed" and why, in the kitchen's own name;
 *   - not invited: who is signed in, a call to the kitchen (its phone, when it
 *     has one; the kitchen's settings name no e-mail), and a way to sign in
 *     with another address;
 *   - sign in: no screen of its own: the order page's own sign-in ("Find your
 *     order") with a word of why above it (`GateWhy`).
 *
 * Behind any gate the header names none of the kitchen's places, the footer
 * none of its columns, and the announcement and the pages are not drawn
 * (`useBehindGate`); the cart, the theme and the language stay.
 */
import { useI18n } from "../i18n/index.tsx";
import { Icon } from "../components/Icon.tsx";
import { telHref } from "../lib/format.ts";
import { drawnView, setGate, useGate } from "../app/gate.ts";
import { useVenue } from "../app/venue.ts";
import { signOut, useAccount } from "../state/account.ts";
import { goDiner, useUi, type DinerView } from "../state/ui.ts";

/** The screen the order page draws: the one asked for, or the gate's while the surface keeps the visitor out. */
export function useDrawnView(): DinerView {
  const view = useUi((s) => s.dinerView);
  return drawnView(view, useGate());
}

/** Whether the order page is behind a customer surface's gate: it then names none of its places. */
export const useBehindGate = (): boolean => useGate() !== null;

/** Behind the sign-in gate, above the order page's own sign-in: why it asks first. */
export function GateWhy() {
  const { t } = useI18n();
  const venue = useVenue();
  if (useGate() !== "sign-in") return null;
  return (
    <p className="jn-gate-why" role="note">
      <Icon name="lock" size={15} />
      <span>{t("gate.signin.why", { kitchen: venue.name })}</span>
    </p>
  );
}

export function GatePage() {
  const { t } = useI18n();
  const venue = useVenue();
  const gate = useGate();
  const person = useAccount((s) => s.person);
  const closed = gate === "closed";
  // Sign out here, then sign in again: the surface asks for the sign-in, and the page is read again once it is done.
  const another = () =>
    void signOut().then(() => {
      setGate("sign-in");
      goDiner("find");
    });
  return (
    <div className="jn-view jk-shell">
      <section className="jn-gate" data-gate={gate ?? ""}>
        <span className="jn-gate-icon" aria-hidden="true">
          <Icon name={closed ? "door-closed" : "lock"} size={24} />
        </span>
        <h1 className="jn-gate-title">{closed ? t("gate.closed.title") : t("gate.member.title")}</h1>
        <p className="jn-gate-line">{closed ? t("gate.closed.line", { kitchen: venue.name }) : t("gate.member.line", { email: person?.email ?? "", kitchen: venue.name })}</p>
        {closed ? null : (
          <div className="jn-gate-acts">
            {venue.phone === null ? null : (
              <a className="jn-btn jk-btn-primary jn-gate-btn" href={telHref(venue.phone)}>
                <Icon name="phone" size={16} />
                {t("gate.member.call", { kitchen: venue.name })}
              </a>
            )}
            <button type="button" className="jn-gi jk-btn-ghost jn-gate-btn" onClick={another}>
              <Icon name="log-in" size={16} />
              {t("gate.member.other")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
