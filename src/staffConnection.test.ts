/**
 * The order page's own part of the staff config: the wrapper asks nothing
 * outside a hosted staff build, and hands the document's name and words to
 * the app. Reading the document is the kit's, and tested there.
 */
import { loadStaffConfig as loadServed } from "@adminiumjs/app-kit/staff";
import { afterEach, describe, expect, it, vi } from "vitest";

import { appName, setAppName } from "./i18n/ambient.ts";
import { loadStaffConfig, onStaffDocument } from "./staffConnection.ts";

const ok = (doc: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

afterEach(() => {
  setAppName(null);
  vi.unstubAllGlobals();
});

describe("the staff config", () => {
  it("is null outside a hosted staff build, and asks nothing", async () => {
    const fetchImpl = ok({});
    vi.stubGlobal("fetch", fetchImpl);
    vi.stubGlobal("location", { pathname: "/apps/ordering/staff/orders" });
    expect(await loadStaffConfig()).toBeNull();
    expect(await loadStaffConfig({ fetchImpl })).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("takes the operator's name for the app from the document", async () => {
    const fetchImpl = ok({ connectionId: "con_42", appName: "Harbour Kitchen" });
    const config = await loadServed({ hosted: true, base: "/apps/ordering/staff/", pathname: "/apps/ordering/staff/orders", fetch: fetchImpl, onDocument: onStaffDocument });
    expect(config?.connectionId).toBe("con_42");
    expect(appName()).toBe("Harbour Kitchen");
  });

  it("says nothing of payments or access when the server said nothing: the kitchen reads them off", async () => {
    const config = await loadServed({ hosted: true, base: "/apps/ordering/staff/", pathname: null, fetch: ok({ connectionId: "con_42" }), onDocument: onStaffDocument });
    expect(config?.payments).toBeNull();
    expect(config?.access).toBeNull();
    expect(config?.installId).toBeNull();
  });
});
