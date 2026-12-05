/**
 * THE OWNER'S OWN PARTS OF THE CHROME (contract 1.2), as every built-in look
 * draws them, each in its own classes: the announcement above the header, and
 * the footer's own contact lines and links elsewhere. Every word is the
 * owner's, as typed; every link one the theme layer checked
 * (`../../app/theme.ts`): a route of the page's, or an `https:` or `mailto:`
 * address.
 */
import type { ReactNode } from "react";

import type { SlotProps, Target } from "./props.ts";
import { follow, hrefOf, type RouteId } from "./routes.ts";

/** Whether a link the owner typed leaves the page (an `https:` or `mailto:` address) or follows one of its routes. */
const external = (to: string): boolean => /^(https|mailto):/i.test(to);

/**
 * A link the owner typed: one of the page's routes, followed with the page's own navigation on a plain click, or an
 * `https:` or `mailto:` address as it is.
 */
export function TargetLink({ link, className }: { link: Target; className: string }): ReactNode {
  if (external(link.to)) {
    return (
      <a href={link.to} className={className} {...(link.to.toLowerCase().startsWith("https:") ? { rel: "noopener noreferrer" } : {})}>
        {link.label}
      </a>
    );
  }
  return (
    <a
      href={hrefOf(link.to as RouteId)}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        follow(link.to);
      }}
    >
      {link.label}
    </a>
  );
}

/**
 * The owner's one line above the header, in a look's classes: a landmark named "Announcement", its words and its
 * link. `on` names the ground it is drawn on, so the focus ring is drawn in that ground's own words: `accent` on the
 * accent, `accent-2` on the second accent, nothing on the page's own grounds (the tint included).
 */
export function AnnouncementLine({ text, link, t, prefix, on }: SlotProps["announcement"] & { prefix: string; on?: "accent" | "accent-2" }): ReactNode {
  return (
    <div role="region" aria-label={t.label} className={`${prefix}-ann`} {...(on === undefined ? {} : { "data-on": on })}>
      <p className={`jk-shell ${prefix}-ann-in`}>
        <span className="jk-own">{text}</span>
        {link === null ? null : (
          <>
            {" "}
            <TargetLink link={link} className={`${prefix}-ann-link`} />
          </>
        )}
      </p>
    </div>
  );
}

/** The owner's own footer lines (in place of the © line), then their pages elsewhere; nothing while none is set. */
export function OwnLines({ lines, social, prefix }: { lines: readonly string[]; social: readonly Target[]; prefix: string }): ReactNode {
  return (
    <>
      {lines.length === 0 ? null : (
        <p className={`${prefix}-own-lines`}>
          {lines.map((line, i) => (
            <span key={i} className={`jk-own ${prefix}-own-line`}>
              {line}
            </span>
          ))}
        </p>
      )}
      {social.length === 0 ? null : (
        <ul className={`${prefix}-social`}>
          {social.map((l) => (
            <li key={l.to}>
              <TargetLink link={l} className={`${prefix}-social-link`} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
