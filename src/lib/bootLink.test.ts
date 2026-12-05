import { describe, expect, it } from "vitest";

import { bootLinkOf } from "./bootLink.ts";

describe("the link the order page was opened with", () => {
  it("is an order's own at o, a sign-in at c, under any mount", () => {
    expect(bootLinkOf("/o", "#abc123")).toEqual({ kind: "track", token: "abc123" });
    expect(bootLinkOf("/apps/ordering/customer/c/", "#xyz")).toEqual({ kind: "signin", token: "xyz" });
    expect(bootLinkOf("/apps/ordering/riverside/customer/o", "#k")).toEqual({ kind: "track", token: "k" });
    expect(bootLinkOf("/o", "")).toBeNull();
    expect(bootLinkOf("/menu", "#abc")).toBeNull();
  });

  it("is never a kitchen's page, whatever its address is called", () => {
    expect(bootLinkOf("/apps/ordering/customer/pages/c", "#abcdEFGH1234_-xy")).toBeNull();
    expect(bootLinkOf("/pages/o/", "#abc")).toBeNull();
  });
});
