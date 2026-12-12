/**
 * The review ledger, one file per language (`translations/status/<tag>.json`),
 * names every language beside English and every surface that carries its
 * words, each the same in every file; a surface marked read names who read it.
 * The surfaces sit under `surfaces`, beside the status `adminium words accept`
 * records per word under each part's name.
 */
import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { LOCALE_TAGS } from "./locales.ts";

interface Surface {
  what: string;
  reviewed: boolean;
  by: string | null;
}
interface Status {
  note?: string;
  surfaces: Record<string, Surface>;
}

const DIR = new URL("../../translations/status/", import.meta.url);
const STATUS: Record<string, Status> = Object.fromEntries(
  readdirSync(DIR)
    .filter((name) => name.endsWith(".json"))
    .map((name) => [name.slice(0, -".json".length), JSON.parse(readFileSync(new URL(name, DIR), "utf8")) as Status]),
);

/** Every surface of the app's words, read or not: the screens, its e-mails, the dashboard's labels, the website's card, the legal lines. */
const SURFACES = ["card", "emails", "legal", "manifest", "screens"];

describe("translations/status", () => {
  it("covers every language and every surface", () => {
    expect(Object.keys(STATUS).sort()).toEqual(LOCALE_TAGS.filter((t) => t !== "en-US").sort());
    for (const [tag, status] of Object.entries(STATUS)) expect(Object.keys(status.surfaces).sort(), tag).toEqual(SURFACES);
  });

  it("says the same of each surface and the same note in every language", () => {
    const [first, ...rest] = Object.values(STATUS);
    for (const status of rest) {
      expect(status.note).toBe(first!.note);
      for (const surface of SURFACES) expect(status.surfaces[surface]!.what).toBe(first!.surfaces[surface]!.what);
    }
  });

  it("names the reader of every surface marked read", () => {
    const unnamed = Object.entries(STATUS).flatMap(([tag, status]) =>
      Object.entries(status.surfaces)
        .filter(([, s]) => s.reviewed && (s.by === null || s.by.trim() === ""))
        .map(([surface]) => `${tag}.${surface}`),
    );
    expect(unnamed).toEqual([]);
  });
});
