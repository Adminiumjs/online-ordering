/**
 * Every frame of the design's States canvases, opened by its preset
 * (`#state=<name>`), shot and swept by axe — the sweep to hold beside the
 * canvases. Some at a time, so that no one test carries them all in its time.
 */
import { expect, test } from "@playwright/test";

import { DEMO_BASE } from "../playwright.config.ts";
import { PRESET_NAMES } from "../src/demo/presets.ts";
import { check, newContext } from "./browser.ts";

const AT_A_TIME = 20;
const parts = Array.from({ length: Math.ceil(PRESET_NAMES.length / AT_A_TIME) }, (_, i) => PRESET_NAMES.slice(i * AT_A_TIME, (i + 1) * AT_A_TIME));

for (const names of parts) {
  test(`every States preset, from ${names[0]!} to ${names.at(-1)!}`, async ({ browser }) => {
    const context = await newContext(browser, "light");
    const errors: string[] = [];
    for (const name of names) {
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
      await page.goto(`${DEMO_BASE}#state=${name}`);
      await expect(page.locator(`html[data-preset="${name}"]`)).toHaveCount(1, { timeout: 20_000 });
      await check(page, "presets", name, "light");
      await page.close();
    }
    expect(errors).toEqual([]);
    await context.close();
  });
}
