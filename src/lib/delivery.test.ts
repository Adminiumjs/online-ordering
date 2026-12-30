import { describe, expect, it } from "vitest";

import { addressLine, areaFor, areaOfRow, atDoor, codesOf, covers, doorOf, doorWay, namedAreas, stageOf } from "./delivery.ts";

const area = (id: number, postcodes: string | null) => areaOfRow({ id, name: `Area ${String(id)}`, postcodes, fee: "3.50", free_from: null, least: 0, minutes: 20 });

describe("which area a postcode lies in", () => {
  it("reads single codes, a beginning and a range, however they are spaced", () => {
    const one = area(1, "37170, 3718*; 37190-37199");
    for (const code of ["37170", " 37 170 ", "37181", "37190", "37195", "37199"]) expect(covers(one, code), code).toBe(true);
    for (const code of ["", "37171", "3717", "37200", "371900"]) expect(covers(one, code), code).toBe(false);
  });

  it("reads codes with letters, whatever case they are typed in", () => {
    const one = area(1, "SW1A 1AA, EC1*");
    for (const code of ["sw1a1aa", "SW1A 1AA", "ec1v 9lb"]) expect(covers(one, code), code).toBe(true);
    expect(covers(one, "SW1A 1AB")).toBe(false);
  });

  it("says what it cannot read, and takes a range that runs backwards for none", () => {
    expect(codesOf("37170, near the station, 37199-37190").odd).toEqual(["near the station", "37199-37190"]);
  });

  it("takes the first area that covers it; an area without codes covers none and is picked by its name", () => {
    const all = [area(1, "3717*"), area(2, "37170"), area(3, null)];
    expect(areaFor(all, "37170")?.id).toBe(1);
    expect(areaFor(all, "99999")).toBeNull();
    expect(namedAreas(all).map((one) => one.id)).toEqual([3]);
  });

  it("reads an amount of zero as none asked", () => {
    expect([area(1, null).least, area(1, null).freeFrom, area(1, null).fee]).toEqual([null, null, 3.5]);
  });
});

describe("an order that is brought", () => {
  it("is at the door its area's minutes after the food is ready, over a change of the clocks too", () => {
    expect(atDoor("2026-07-28T19:00:00.000Z", 20)).toBe("2026-07-28T19:20:00.000Z");
    expect(atDoor(Date.parse("2026-10-25T00:50:00.000Z"), 20)).toBe("2026-10-25T01:10:00.000Z");
  });

  it("says what the driver takes, by the settings and by the figure an order kept", () => {
    expect([doorOf(null), doorOf({ door_cash: true }), doorOf({ door_card: 1 }), doorOf({ door_cash: true, door_card: true })]).toEqual(["none", "cash", "card", "either"]);
    expect([doorWay(null), doorWay(1), doorWay("2"), doorWay(3), doorWay(9)]).toEqual(["none", "cash", "card", "either", "none"]);
  });

  it("writes its address on one line without what is missing or was deleted", () => {
    expect(addressLine({ address_line1: "48 Cedar Street", address_line2: null, postcode: "92501", town: "Riverside" })).toBe("48 Cedar Street, 92501 Riverside");
    expect(addressLine({ address_line1: null, address_line2: null, postcode: null, town: null })).toBe("");
    expect([stageOf({}), stageOf({ delivery_stage: 0 }), stageOf({ delivery_stage: "3" })]).toEqual([null, 0, 3]);
  });
});
