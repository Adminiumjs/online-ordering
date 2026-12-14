/**
 * THE OWNER'S THEME OVER THE ORDER PAGE, SET IN THE KITCHEN'S SKIN PANE, ON A
 * BUILT ADMINIUM, AS THE ROLES THAT USE IT.
 *
 * Signed in as the kitchen's own people (never the operator):
 *
 *   - Adminium offers the kitchen's Skin row in its sidebar to a manager (the
 *     row names `table:@settings:update`, which a manager holds), never to a
 *     cook, while both are offered the kitchen's own screen (each beside the
 *     built-in Viewer, which opens the dashboard and writes nothing);
 *   - the manager's pane reads the settings row through the kitchen's own
 *     door, sees every column of the theme layer, and its "Make it live" (the
 *     pane's own `saveOf`, through the door's `saveLook`) writes only what
 *     changed; the order page's public read then serves it, and the page reads
 *     it as the pane meant: colours held over the chosen skin, faces from its
 *     list, the home page's sections in the owner's order, the announcement
 *     with its link, the footer's own lines, and a link that is no `https:`
 *     address never shown;
 *   - a cook's write of the same columns is refused, whatever the screen
 *     shows.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface`.
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { brandCss } from "../app/brand.ts";
import { draftOf, saveOf, takes, withSkin } from "../app/skinDraft.ts";
import { HOME_SECTIONS, THEME_COLUMNS } from "../app/theme.ts";
import { venueOf } from "../app/venue.ts";
import { AdminiumKitchen } from "../data/adminiumKitchen.ts";
import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";
import { LOOKS } from "../diner/skins/looks.ts";
import { onStaffDocument } from "../staffConnection.ts";
import { Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, type Engine } from "../testing/contract-harness.ts";
import { standUp, type Stand } from "../testing/contract-stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "ordering", "staff", "surface.json"));
const why = missing() ?? (built ? null : "no built kitchen screens (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the look contract must run here, and cannot: ${why}`);
/** After the legal texts' block and before the law's: three ports per engine. */
const PORT_BASE = Number(process.env["CONTRACT_LOOK_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4870) + 250);

type Row = Record<string, unknown> & { id: number };

/** Every object in a reply that is a sidebar row of the given id and path. */
function rowsNamed(doc: unknown, id: string, path: string): unknown[] {
  const found: unknown[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v !== null && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (o["id"] === id && o["path"] === path) found.push(o);
      Object.values(o).forEach(walk);
    }
  };
  walk(doc);
  return found;
}

describe.skipIf(why !== null)(`the owner's theme over the order page, as the kitchen's roles set it${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const people: Record<"manager" | "cook" | "deskManager" | "deskCook", Caller> = {} as never;

      /**
       * Somebody holding one of the kitchen's roles, signed in to the kitchen's own screens; with `dashboard`, also
       * Adminium's built-in Viewer (it reads, writes nothing, and opens the dashboard and its sidebar).
       */
      async function person(role: "manager" | "kitchen", name: string, dashboard = false): Promise<Caller> {
        const roles = ok(await stand.staff.get<{ roles: { id: string; name: string }[] }>("/api/v1/roles")).roles;
        const found = roles.find((one) => new RegExp(role, "i").test(one.name))!;
        const viewer = roles.find((one) => one.name === "Viewer")!;
        expect([found, dashboard ? viewer : true], role).not.toContain(undefined);
        const email = `${name}.${engine}@juniper-kitchen.dev`;
        const invited = ok(await stand.staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name, roleIds: dashboard ? [found.id, viewer.id] : [found.id] }), 201);
        const password = `${randomBytes(18).toString("base64url")}Aa1!`;
        ok(await new Caller(stand.server.base, { origin: stand.server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
        const caller = new Caller(stand.server.base, { origin: stand.server.base });
        if (dashboard) await caller.signIn(email, password);
        else await caller.signInToScreens(email, password);
        return caller;
      }

      /** The kitchen's own door, as the kitchen's screens open it for this person. */
      async function doorOf(caller: Caller): Promise<AdminiumKitchen> {
        const cfg = (await loadStaffConfig({ hosted: true, base: "/apps/ordering/staff/", pathname: null, fetch: caller.fetchAs(), onDocument: onStaffDocument }))!;
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          installId: cfg.installId,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          fetchImpl: caller.fetchAs(),
        });
        const door = new AdminiumKitchen(transport, cfg);
        await door.config();
        return door;
      }

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, `oo_look_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, { built: true });
        people.manager = await person("manager", "Mara");
        people.cook = await person("kitchen", "Cole");
        people.deskManager = await person("manager", "Dana", true);
        people.deskCook = await person("kitchen", "Dev", true);
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("offers the Skin row in Adminium's sidebar to a manager, never to a cook, the kitchen's screen to both", async () => {
        const bootOf = async (caller: Caller) => ok(await caller.get<unknown>("/api/v1/bootstrap"));
        // Adminium's sidebar is the dashboard's: shown to people who open it (here with its Viewer role beside the
        // kitchen's); people with the kitchen's roles alone open its screens only and get no sidebar at all.
        const manager = await bootOf(people.deskManager);
        const cook = await bootOf(people.deskCook);
        expect((await people.cook.get("/api/v1/bootstrap")).code).toBe("APP_SCREENS_ONLY");
        expect(rowsNamed(manager, "kitchen", "").length, "the manager's kitchen row").toBeGreaterThan(0);
        expect(rowsNamed(cook, "kitchen", "").length, "the cook's kitchen row").toBeGreaterThan(0);
        expect(rowsNamed(manager, "skin", "skin").length, "the manager's Skin row").toBeGreaterThan(0);
        expect(rowsNamed(cook, "skin", "skin"), "the cook's Skin row").toEqual([]);
        // The staff side's own nav says so, as built.
        const surface = ok(await stand.staff.get<{ nav: { id: string; requires?: string }[] }>("/apps/ordering/staff/surface.json"));
        expect(surface.nav.find((n) => n.id === "skin")?.requires).toBe("table:@settings:update");
      });

      it("lets the manager's pane make the owner's theme live, only what changed, and the order page reads it held", async () => {
        const door = await doorOf(people.manager);
        const row = await door.settings();
        const columns = takes(row);
        // This install has every column of the pane.
        expect([...columns].sort()).toEqual(["skin", "tagline", ...THEME_COLUMNS].sort());
        const saved = draftOf(row);
        const draft = {
          ...withSkin(saved, "board"),
          tagline: "Bowls and pizza by the station",
          colours: { ...saved.colours, accent: { light: "#ffe14d", dark: "" }, bg: { light: "#777777", dark: "" } },
          headingFace: "oswald",
          shape: "round",
          sections: [...saved.sections].reverse().map((s) => (s.section === "strip" ? { ...s, shown: false } : s)),
          annText: "Summer bowls are back",
          annLinkKind: "menu",
          annLabel: "See the menu",
          contact: ["112 Junction Ave, Riverside"],
          links: [{ network: "Instagram", url: "https://instagram.com/juniper" }],
        };
        const values = saveOf(draft, saved, columns);
        expect(Object.keys(values).sort()).toEqual(["accent", "announcement_link", "announcement_link_label", "announcement_text", "footer_contact", "footer_links", "heading_face", "home_sections", "page_bg", "shape", "skin", "tagline"]);
        await door.saveLook(values);
        // A link the pane would refuse, written past it on the dashboard: the page never shows it.
        ok(await stand.staff.patch(`${stand.data("settings")}/${String((row as Row).id)}`, { values: { footer_links: "Instagram https://instagram.com/juniper\nFacebook javascript:alert(1)" } }));

        const v = venueOf(await (await stand.dinerOf()).settings());
        expect([v.skin, v.tagline, v.theme.accent, v.theme.bg, v.theme.headingFace, v.theme.shape]).toEqual(["board", "Bowls and pizza by the station", "#ffe14d", "#777777", "oswald", "round"]);
        expect(v.sections).toEqual([...HOME_SECTIONS].reverse().filter((s) => s !== "strip"));
        expect(v.announcement).toEqual({ text: "Summer bowls are back", link: { label: "See the menu", to: "menu" } });
        expect(v.contact).toEqual(["112 Junction Ave, Riverside"]);
        expect(v.social).toEqual([{ network: "Instagram", to: "https://instagram.com/juniper" }]);
        // Held over Menu Board before a diner sees it: the yellow and the grey page are moved, never drawn as typed.
        const css = brandCss(v.theme, LOOKS.board)!;
        const light = css.split("\n").find((rule) => rule.includes('[data-theme="light"]'))!;
        expect(light).not.toContain("#ffe14d;");
        expect(light).not.toContain("#777777;");
        expect(css).toContain('"Oswald"');

        // Saved again with nothing changed: nothing is written.
        const again = draftOf(await door.settings());
        expect(saveOf(again, again, takes(await door.settings()))).toEqual({});
      });

      it("refuses a cook's write of the order page's look, whatever a screen shows", async () => {
        const door = await doorOf(people.cook);
        const row = await door.settings();
        const refused = await door.saveLook({ skin: "soft", announcement_text: "Free pizza" }).then(
          () => null,
          (error: unknown) => error as { status?: number },
        );
        expect(refused, "a cook's save of the look").not.toBeNull();
        expect(refused!.status).toBe(403);
        const after = await (await doorOf(people.manager)).settings();
        expect([after["skin"], after["announcement_text"]]).toEqual([row["skin"], row["announcement_text"]]);
      });
    });
  });
});
