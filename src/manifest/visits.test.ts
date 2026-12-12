/**
 * What the order page counts for the owner's Visitors tab (Adminium 0.3.98):
 * a look at one dish, and nothing else. An order, its lines, a diner's own
 * account are the diner's; the menu's other tables, the hours and the
 * kitchen's settings are read as lists and never looked at one by one. The
 * word needs 0.3.98: the validator refuses it under an older floor.
 */
import { describe, expect, it } from "vitest";

import { validateManifest } from "../testing/manifest/validate.ts";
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

  it("is valid at the app's floor, and a floor older than 0.3.98 refuses only the word", () => {
    expect(MIN_ADMINIUM).toBe("0.3.99");
    const now = validateManifest(manifest);
    expect(now.ok ? [] : now.issues).toEqual([]);
    const older = validateManifest({ ...manifest, compatibility: { ...manifest.compatibility, minAdminiumVersion: "0.3.96" } });
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path))).toEqual([expect.stringContaining("counted")]);
  });
});
