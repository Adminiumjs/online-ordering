/**
 * The band across the top of a skin preview tab (`../app/preview.ts`): what it is, "Make it live", and back to the
 * kitchen. Drawn only while the tab is a preview the kitchen's Skin pane opened; never on the live page, never in a
 * slot.
 */
import { Icon } from "../components/Icon.tsx";
import { useI18n } from "../i18n/index.tsx";
import { askMakeLive, closePreview, usePreview } from "../app/preview.ts";

export function PreviewBand() {
  const { t } = useI18n();
  const preview = usePreview();
  if (preview === null) return null;
  const line = preview.state === "live" ? t("skin.preview.live") : preview.state === "failed" ? t("skin.preview.failed") : t("skin.preview.line");
  return (
    <div className="jn-preview" role="region" aria-label={t("skin.preview.badge")}>
      <div className="jk-shell jn-preview-in">
        <span className="jn-preview-badge">
          <Icon name="info" size={15} />
          {t("skin.preview.badge")}
        </span>
        <span className="jn-preview-line" role="status">
          {line}
        </span>
        <span className="jn-preview-acts">
          {preview.state === "live" ? null : (
            <button type="button" className="jn-preview-btn" data-primary="" disabled={preview.state === "saving"} onClick={askMakeLive}>
              {preview.state === "saving" ? t("skin.preview.making") : t("skin.preview.make")}
            </button>
          )}
          <button type="button" className="jn-preview-btn" onClick={closePreview}>
            {t("skin.preview.close")}
          </button>
        </span>
      </div>
    </div>
  );
}
