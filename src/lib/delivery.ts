/**
 * Orders brought to the door, as the screens work them out: which area a
 * postcode lies in, when an order is at the door, and how the kitchen lets it
 * be paid there. Every figure is Adminium's; nothing here is a price.
 */
import type { Row } from "../data/wire.ts";

export interface Area {
  id: number;
  name: string;
  /** "37170, 3718*, 37190-37199". Empty: picked by its name, for places where nobody types a postcode. */
  postcodes: string;
  fee: number;
  freeFrom: number | null;
  least: number | null;
  minutes: number;
}

const amount = (value: unknown): number | null => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) || Number(value) <= 0 ? null : Number(value));

export function areaOfRow(row: Row): Area {
  return {
    id: Number(row.id),
    name: String(row["name"] ?? ""),
    postcodes: String(row["postcodes"] ?? "").trim(),
    fee: Number(row["fee"] ?? 0),
    freeFrom: amount(row["free_from"]),
    least: amount(row["least"]),
    minutes: Number(row["minutes"] ?? 0),
  };
}

// ── postcodes, read as Deliveries reads its own ─────────────────────────────

const flat = (code: string): string => code.toUpperCase().replace(/[\s-]+/g, "");

/** What a list of postcodes says, and the parts of it that say none. */
export function codesOf(text: string): { read: ((code: string) => boolean)[]; odd: string[] } {
  const out: { read: ((code: string) => boolean)[]; odd: string[] } = { read: [], odd: [] };
  for (const part of text.split(/[,;\n]+/).map((one) => one.trim()).filter((one) => one !== "")) {
    const row = /^(\d{3,6}) ?(?:-|–|bis|to) ?(\d{3,6})$/.exec(part);
    if (row !== null && row[1]!.length === row[2]!.length && row[1]! <= row[2]!) {
      const [, from = "", to = ""] = row;
      out.read.push((code) => code.length === from.length && code >= from && code <= to);
    } else if (/^[A-Z\d][A-Z\d -]*\*?$/i.test(part) && /\d/.test(part) && !/^\d+ ?[-–] ?\d+$/.test(part)) {
      const start = flat(part.replace("*", ""));
      out.read.push(part.endsWith("*") ? (code) => code.startsWith(start) : (code) => code === start);
    } else out.odd.push(part);
  }
  return out;
}

export const covers = (area: Pick<Area, "postcodes">, postcode: string): boolean => {
  const code = flat(postcode);
  return code !== "" && codesOf(area.postcodes).read.some((is) => is(code));
};

/** The first area a postcode lies in; null when it lies in none. */
export const areaFor = (areas: readonly Area[], postcode: string): Area | null => areas.find((one) => covers(one, postcode)) ?? null;
/** The areas that are picked by name. */
export const namedAreas = (areas: readonly Area[]): Area[] => areas.filter((one) => one.postcodes === "");

/** At the door: the food's own time, and the area's way after it. */
export const atDoor = (readyAt: string | number, minutes: number): string => new Date((typeof readyAt === "number" ? readyAt : Date.parse(readyAt)) + minutes * 60_000).toISOString();

// ── paying at the door ─────────────────────────────────────────────────────

/** What the driver takes, by the figure an order keeps of it (`orders.door_way`). */
export type DoorWay = "none" | "cash" | "card" | "either";
const WAYS: readonly DoorWay[] = ["none", "cash", "card", "either"];
export const doorWay = (figure: unknown): DoorWay => WAYS[Number(figure ?? 0)] ?? "none";
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1";
export const doorOf = (settings: Record<string, unknown> | null | undefined): DoorWay => WAYS[(yes(settings?.["door_cash"]) ? 1 : 0) + (yes(settings?.["door_card"]) ? 2 : 0)]!;

// ── an order ────────────────────────────────────────────────────────────────

export const isDelivery = (order: Record<string, unknown> | null | undefined): boolean => order?.["way"] === "delivery";
/** An address's fields on a screen, and the columns they are. */
export const ADDRESS_FIELDS = { line1: "address_line1", line2: "address_line2", postcode: "postcode", town: "town", note: "door_note" } as const;
/** Its address on one line, without what was let go. */
export const addressLine = (order: Record<string, unknown>): string =>
  [order["address_line1"], order["address_line2"], [order["postcode"], order["town"]].filter((part) => typeof part === "string" && part !== "").join(" ")]
    .filter((part): part is string => typeof part === "string" && part.trim() !== "")
    .join(", ");
/** The figure an order keeps of its stop (`orders.delivery_stage`). */
export const STAGE = { stopped: 0, waiting: 1, onVan: 2, onWay: 3, delivered: 4, failed: 5 } as const;
/** How far its stop is, as Deliveries last said (`STAGE`); null while nothing was heard. */
export const stageOf = (order: Record<string, unknown>): number | null => {
  const said = order["delivery_stage"];
  return said === null || said === undefined || said === "" ? null : Number(said);
};
