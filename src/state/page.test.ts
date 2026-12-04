import { describe, expect, it } from "vitest";

import { currentRest, currentView, goDiner, goView, useUi } from "./ui.ts";

describe("a page's address at pages/<address>", () => {
  it("is held by the screen it was asked for, and forgotten on the next one", () => {
    goView("notfound", "our-story");
    expect([currentView(), currentRest()]).toEqual(["notfound", "our-story"]);
    goDiner("menu");
    expect([currentView(), currentRest()]).toEqual(["menu", null]);
    goView("home");
    expect(useUi.getState().page).toBeNull();
  });

  it("is never the kitchen's", () => {
    goView("notfound", "our-story");
    useUi.setState({ persona: "kitchen" });
    expect(currentRest()).toBeNull();
    useUi.setState({ persona: "diner" });
  });
});
