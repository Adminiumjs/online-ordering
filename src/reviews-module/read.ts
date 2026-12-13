/**
 * Reading published reviews through the app's public key, with the app's own raw fetch.
 *
 * Never `public-client`'s `list()`: a counted list's reply comes back from it as `{ data: [reply] }`, its rows lost.
 * The app hands its fetch (`get`), which answers the parsed JSON or throws an error carrying the HTTP `status` and
 * the engine's `code`; "not there" (404) or switched off reads as "no reviews to show".
 */
import type { RvPage, RvQuery, RvReview, RvSource, RvTotals } from "./types.ts";

type Row = Record<string, unknown>;
type Get = (path: string) => Promise<unknown>;

/** The two lists Forms & surveys serves an app: its published reviews and their totals, by their refs on the app's key. */
export interface RvRefs {
  reviews: string;
  totals: string;
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown): string | null => (v === null || v === undefined || v === "" ? null : String(v));

/** Whether an error means "nothing to show here": the list is not on this key, or reviews are switched off. */
export function isNotShown(error: unknown): boolean {
  const e = error as { status?: unknown; code?: unknown } | null;
  return e !== null && typeof e === "object" && (e.status === 404 || e.code === "PUBLIC_REF_NOT_FOUND" || e.code === "PUBLIC_SWITCHED_OFF");
}

export function totalsOf(row: Row | undefined): RvTotals | null {
  if (row === undefined) return null;
  const count = num(row["count"]);
  if (count <= 0) return null;
  return { count, sum: num(row["sum"]), bars: [num(row["c5"]), num(row["c4"]), num(row["c3"]), num(row["c2"]), num(row["c1"])] };
}

export function reviewOf(row: Row): RvReview {
  return {
    id: String(row["id"]),
    stars: Math.min(5, Math.max(1, Math.round(num(row["stars"])))),
    title: str(row["title"]),
    body: str(row["body"]),
    name: str(row["shown_name"]),
    at: str(row["submitted_at"]),
    about: str(row["about_key"]),
    reply: str(row["reply"]),
  };
}

/**
 * Past a shopper's offset (it stops at 1,000), older pages go on from the last review shown: the reviews after it in
 * the list's order (`submitted_at` desc, then the key desc), as two plain filters the engine coerces per column on
 * every engine. (A cursor built here would carry the date as the API writes it, which SQLite does not store; and the
 * engine nests filter groups only two deep, so the ties and the older ones are two reads.)
 */
export function afterFilters(review: RvReview): { ties: Row[]; older: Row[] } {
  const key: unknown = /^\d+$/.test(review.id) && Number.isSafeInteger(Number(review.id)) ? Number(review.id) : review.id;
  return {
    ties: [{ column: "submitted_at", op: "eq", value: review.at }, { column: "id", op: "lt", value: key }],
    older: [{ column: "submitted_at", op: "lt", value: review.at }],
  };
}

const whereOf = (conditions: Row[]): string | null => {
  if (conditions.length === 0) return null;
  return JSON.stringify(conditions.length === 1 ? conditions[0] : { and: conditions });
};

/**
 * A source over the app's key. `aboutTable`, where given, keeps to the totals of that table's things (an app whose
 * reviews are about one kind of thing reads the same).
 */
export function reviewsSource(get: Get, refs: RvRefs, aboutTable?: string): RvSource {
  const list = async (ref: string, params: URLSearchParams): Promise<{ data: Row[]; count?: { rows: number; atLeast: boolean } }> => {
    const reply = (await get(`/api/v1/public/records/${ref}?${params.toString()}`)) as { data?: Row[]; count?: { rows: number; atLeast: boolean } };
    return { data: Array.isArray(reply.data) ? reply.data : [], ...(reply.count === undefined ? {} : { count: reply.count }) };
  };
  const ofTable = (row: Row): boolean => aboutTable === undefined || String(row["about_table"] ?? "").endsWith(aboutTable);
  return {
    async totals(about) {
      try {
        const p = new URLSearchParams({ where: JSON.stringify({ column: "about_key", op: "eq", value: about ?? "" }), limit: "10" });
        const { data } = await list(refs.totals, p);
        // The app's own row has no table and no key; a thing's is its table's.
        return totalsOf(data.find((row) => (about === null ? String(row["about_table"] ?? "") === "" : ofTable(row))));
      } catch (error) {
        if (isNotShown(error)) return null;
        throw error;
      }
    },
    async things() {
      const out = new Map<string, RvTotals>();
      try {
        let offset = 0;
        for (let i = 0; i < 10; i += 1) {
          const { data } = await list(refs.totals, new URLSearchParams({ limit: "100", offset: String(offset) }));
          for (const row of data) {
            const key = String(row["about_key"] ?? "");
            const totals = totalsOf(row);
            if (key !== "" && totals !== null && ofTable(row)) out.set(key, totals);
          }
          if (data.length < 100) break;
          offset += 100;
        }
      } catch (error) {
        if (!isNotShown(error)) throw error;
      }
      return out;
    },
    async page(query: RvQuery): Promise<RvPage> {
      const conditions: Row[] = [];
      if (query.stars !== null) conditions.push({ column: "stars", op: "eq", value: query.stars });
      if (query.about !== null) conditions.push({ column: "about_key", op: "eq", value: query.about });
      const read = (more: Row[], offset: number) => {
        const p = new URLSearchParams({ order: "submitted_at.desc,id.desc", limit: String(query.limit), offset: String(offset) });
        const where = whereOf([...conditions, ...more]);
        if (where !== null) p.set("where", where);
        return list(refs.reviews, p);
      };
      try {
        if (query.after !== undefined && query.after !== null) {
          // The page after a review: first the ones sent in the same moment, then the older ones. No count past page 1.
          const { ties, older } = afterFilters(query.after);
          const same = (await read(ties, 0)).data;
          const rest = same.length >= query.limit || query.after.at === null ? [] : (await read(older, 0)).data;
          return { list: [...same, ...rest].slice(0, query.limit).map(reviewOf), count: null };
        }
        const reply = await read([], query.offset);
        return { list: reply.data.map(reviewOf), count: reply.count ?? null };
      } catch (error) {
        if (isNotShown(error)) return { list: [], count: null };
        throw error;
      }
    },
  };
}
