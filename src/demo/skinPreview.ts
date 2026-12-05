/**
 * The demo's skin preview: the kitchen's Skin pane and the order page are on
 * the same page, so Preview shows the unsaved skin on the demo's own order
 * page (marked "Preview: not live", the band's "Make it live" saving it as the
 * pane's own button does), and "Close preview" goes back to the pane. A real
 * kitchen's pane opens the order page in a tab of its own instead.
 */
import type { PreviewValues } from "@adminiumjs/skin-kit/preview";

import { showPreview, stopPreview } from "../app/preview.ts";
import { loadDiner } from "../state/diner.ts";
import { goDiner, useUi } from "../state/ui.ts";

export function previewHere(values: PreviewValues, makeLive: () => Promise<boolean>): void {
  showPreview(values.settings, {
    makeLive: async () => {
      const ok = await makeLive();
      // The order page reads the kitchen's settings again: what was made live is what it now shows.
      if (ok) await loadDiner();
      return ok;
    },
    close: () => {
      stopPreview();
      useUi.setState({ persona: "kitchen", staffScreen: "skin" });
    },
  });
  goDiner("home", { persona: "diner" });
  void loadDiner();
}
