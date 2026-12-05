/**
 * A customer surface Adminium closed with nothing to serve (its key taken
 * back, or its host's surface gone: the config answered `503
 * SURFACE_CLOSED`): the title and one line, in the visitor's language and
 * theme, and nothing else: no header, footer, band or skin, since there is no
 * kitchen to read them from.
 */
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";

import { I18nProvider, useI18n } from "../i18n/index.tsx";
import { useUi } from "../state/ui.ts";

function ClosedAlone() {
  const { t } = useI18n();
  const title = t("gate.closed.title");
  useEffect(() => {
    document.title = title;
  }, [title]);
  return (
    <main className="jn-alone-closed" data-closed="">
      <h1>{title}</h1>
      <p>{t("gate.closed.alone")}</p>
    </main>
  );
}

/** Draw the closed order page on the page, in the visitor's language and theme. */
export function showClosedAlone(mount: HTMLElement): void {
  document.documentElement.dataset["theme"] = useUi.getState().theme;
  mount.innerHTML = "";
  createRoot(mount).render(
    <StrictMode>
      <I18nProvider>
        <ClosedAlone />
      </I18nProvider>
    </StrictMode>,
  );
}
