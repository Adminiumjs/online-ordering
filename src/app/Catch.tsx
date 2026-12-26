/**
 * What stands in for a screen that could not be drawn: a line and "Load
 * again". An order page or a kitchen screen left open while the app was
 * updated asks for a file that is gone, and without this it goes blank. The
 * cart is kept on the device, so loading again goes on from it.
 */
import { Component, type ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";

export class Catch extends Component<{ children: ReactNode; again?: () => void }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render(): ReactNode {
    return this.state.failed ? <LoadAgain again={this.props.again ?? (() => window.location.reload())} /> : this.props.children;
  }
}

function LoadAgain({ again }: { again: () => void }) {
  const { t } = useI18n();
  return (
    <main role="alert" data-load-again="" style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "var(--bg)", color: "var(--fg)" }}>
      <div style={{ maxWidth: 440, textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, letterSpacing: "-.02em" }}>{t("catch.title")}</h1>
        <p style={{ margin: "10px 0 18px", fontSize: 14.5, lineHeight: 1.5, color: "var(--fg-muted)" }}>{t("catch.body")}</p>
        <button className="jn-btn jk-btn-primary" onClick={again}>
          {t("catch.again")}
        </button>
      </div>
    </main>
  );
}
