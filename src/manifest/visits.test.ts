/**
 * What the order page counts for the owner's Visitors tab (Adminium 0.3.98):
 * a look at one dish, and nothing else. An order, its lines, a diner's own
 * account are the diner's; the menu's other tables, the hours and the
 * kitchen's settings are read as lists and never looked at one by one. The
 * word needs 0.3.98: the validator refuses it under an older floor.
 */
import { describe, expect, it } from "vitest";

import { validateManifest } from "@adminiumjs/manifest";
import { buildManifest, MIN_ADMINIUM } from "./build.ts";
import { COUNTED_DISHES } from "./public.ts";

type Entry = { table: string; key?: string; kind?: string; methods: string[]; counted?: string };
const manifest = buildManifest() as { publicAccess: Entry[]; compatibility: Record<string, unknown> };

describe("counted for the Visitors tab", () => {
  it("counts a look at one dish, and nothing else", () => {
    const counted = manifest.publicAccess.filter((e) => e.counted !== undefined);
    expect(counted.map((e) => [e.table, e.counted, e.kind ?? "records", e.methods])).toEqual([["menu_items", COUNTED_DISHES, "records", ["GET"]]]);
    expect(COUNTED_DISHES).toBe("Dishes");
  });

  it("is valid at the app's floor; an older floor refuses the words it can't read", () => {
    expect(MIN_ADMINIUM).toBe("0.4.25");
    const now = validateManifest(manifest);
    expect(now.ok ? [] : now.issues).toEqual([]);
    // (Without what is read from later floors still: the kitchen's days for the books, and the points to check.)
    const { books: _books, points: _points, ...without } = manifest as Record<string, unknown>;
    // …and what an order to be brought hands to Deliveries.
    const vans = ["people.0.copies.13.posting", "requiredSchema.tables.12.postings.3.hears", "requiredSchema.tables.12.postings.4.onChange"].map((path) => expect.stringContaining(path));
    const older = validateManifest({ ...without, compatibility: { ...manifest.compatibility, minAdminiumVersion: "0.3.96" } });
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path)).sort()).toEqual([vans[0], expect.stringContaining("counted"), vans[1], vans[2], expect.stringContaining("review.publish")]);
    // How reviews go out is read from 0.4.0-rc.5: an rc before it refuses that word alone.
    const rc = validateManifest({ ...without, compatibility: { ...manifest.compatibility, minAdminiumVersion: "0.4.0-rc.4" } });
    expect(rc.ok ? [] : rc.issues.map((i) => JSON.stringify(i.path)).sort()).toEqual([...vans, expect.stringContaining("review.publish")]);
  });
});
