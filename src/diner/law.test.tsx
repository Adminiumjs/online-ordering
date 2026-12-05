/**
 * The order button is the skin kit's locked one: its class and mark, the law's words in the page's language and never
 * the amount, never natively disabled (blocked or busy it keeps its place in the tab order and says why).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { contractLabelProblem } from "@adminiumjs/skin-kit";

import { I18nProvider, setHostLocale } from "../i18n/index.tsx";
import { ORDER_BUTTON } from "../legal/texts.ts";
import { ContractButton } from "./law.tsx";

function draw(props: Partial<Parameters<typeof ContractButton>[0]> = {}, tag: "en-US" | "de-DE" = "de-DE"): string {
  setHostLocale(tag);
  return renderToStaticMarkup(
    <I18nProvider>
      <ContractButton onClick={() => {}} disabled={false} busy={false} payNow size="full" {...props} />
    </I18nProvider>,
  );
}

describe("the order button", () => {
  it("is the kit's locked button with the law's words, in the kitchen's own classes", () => {
    const html = draw();
    expect(html).toContain('class="kit-contract jn-btn jn-order jn-order--full"');
    expect(html).toContain("data-kit-contract");
    expect(html).toContain(`>${ORDER_BUTTON["de-DE"]}</button>`);
    expect(contractLabelProblem(ORDER_BUTTON["de-DE"])).toBeNull();
    // Its words carry no figure: the amount stands above it.
    expect(html.replace(/<[^>]*>/g, "")).not.toMatch(/[\d$€]/);
  });

  it("says the same at a new price, in the prices-changed box's own size", () => {
    const html = draw({ size: "again" }, "en-US");
    expect(html).toContain("jn-order--again");
    expect(html).toContain(">Order and pay</button>");
  });

  it("is never natively disabled: blocked it greys out and points at the reason; busy it says the order is on its way", () => {
    const blocked = draw({ disabled: true, describedBy: "why" });
    expect(blocked).not.toMatch(/\sdisabled(=|\s|>)/);
    expect(blocked).toContain('aria-disabled="true"');
    expect(blocked).toContain("is-off");
    expect(blocked).toContain('aria-describedby="why"');
    const busy = draw({ busy: true }, "en-US");
    expect(busy).toContain('aria-busy="true"');
    expect(busy).toContain('aria-disabled="true"');
    expect(busy).not.toContain("Order and pay");
    expect(busy).not.toContain("kit-contract-icon");
  });
});
