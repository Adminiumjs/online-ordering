import { describe, expect, it } from "vitest";

import { INVENTORY_FROM, olderThan } from "./addOnFloors.ts";

describe("an add-on older than the app can work with", () => {
  it("is named by its version, part by part and not letter by letter", () => {
    for (const old of ["1.0.64", "1.0.9", "0.9.99"]) expect(olderThan(old, INVENTORY_FROM), old).toBe(old);
    for (const fine of [INVENTORY_FROM, "1.0.100", "1.1.0", "2.0.0"]) expect(olderThan(fine, INVENTORY_FROM), fine).toBeNull();
  });
  it("is said of nothing that isn't there or doesn't say its version", () => {
    for (const none of [undefined, null, "", "next"]) expect(olderThan(none, INVENTORY_FROM)).toBeNull();
  });
});
