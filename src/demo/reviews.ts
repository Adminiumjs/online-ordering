/**
 * The demo kitchen's reviews, as Forms & surveys would keep them for its install: a few diners' reviews of Juniper
 * Kitchen, written for the demo (each a sample's, never a real person's), published but for one still waiting and one
 * hidden. The order page reads the published ones through the reviews module; the kitchen's Reviews tab reads them
 * all and publishes, hides and answers them.
 *
 * Only the demo's world carries them: the sample an install adds has no review (Adminium's sample is the kitchen's
 * own data, and a review is a diner's). The demo sends no review e-mail, so one link stands for the e-mail's:
 * `DEMO_REVIEW_LINK` and an order's number (`/review#juniper-kitchen-demo-review-link-for-order-2108`), which reviews that
 * picked-up order, once. A review sent there goes out as the kitchen's settings say (checked first, or on the page at
 * once); the demo runs no filter, so it holds nothing, and the one waiting review in caps shows the filter's advice.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { ReviewChange } from "../data/ports.ts";
import { ApiError, type Id, type Row } from "../data/wire.ts";
import { modeOf, type RvHold, type RvOpen, type RvReason, type RvReview, type RvSent, type RvSource, type RvTaken, type RvTotals } from "../reviews-module/index.ts";
import type { Engine } from "./engine.ts";

/** The demo's stand-in for a review e-mail's link: this, then a picked-up order's number. */
export const DEMO_REVIEW_LINK = "juniper-kitchen-demo-review-link-for-order-";

const DAY = 24 * 60 * 60_000;

/** The demo's reviews: stars, title, words, the name shown, days before the demo's morning, and how each stands. */
const SAMPLE: { stars: number; title: string | null; body: string | null; name: string; days: number; state: "published" | "waiting" | "hidden"; reply?: string; reason?: string; found?: RvHold["reasons"] }[] = [
  { stars: 5, title: "Hot and on time", body: "Ordered at my desk, walked over, and the bowl was on the shelf with my number. Still hot.", name: "Maya L.", days: 1, state: "published" },
  { stars: 4, title: "Great pizza, small salad", body: "The margherita is the best on Junction Ave. The side salad was smaller than I expected.", name: "Owen P.", days: 2, state: "published", reply: "Thanks, Owen. We've made the side salad bigger since." },
  { stars: 5, title: null, body: "Picked up for the whole office. Every order was labelled, nothing missing.", name: "Priya S.", days: 3, state: "published" },
  { stars: 2, title: "Waited at the counter", body: "My pickup time was 12:30 and it was ready at 12:45. The food was good.", name: "Leo M.", days: 5, state: "published", reply: "Sorry, Leo. Lunchtime ran late that day; we now tell you by text when it's ready." },
  { stars: 5, title: "Lemonade!", body: "Come for the bowls, stay for the lemonade.", name: "Hana K.", days: 0, state: "waiting" },
  // What the filter's advice looks like on a review that waits: 20 capitals and more, most of them shouted.
  { stars: 5, title: null, body: "BEST MARGHERITA ON JUNCTION AVE, EVERY SINGLE TIME", name: "Tom B.", days: 0, state: "waiting", found: ["shouting"] },
  { stars: 1, title: null, body: "This review names a person and was taken down.", name: "Sam D.", days: 4, state: "hidden", reason: "names-someone" },
];

/** A name as a published review shows it: the first name and the last name's initial. */
const shownNameOf = (full: unknown): string => {
  const name = String(full ?? "").trim().split(/\s+/).filter(Boolean);
  return name.length > 1 ? `${name[0]!} ${name.at(-1)!.charAt(0)}.` : (name[0] ?? "");
};

const answer = <T>(run: () => T): Promise<T> => {
  try {
    return Promise.resolve(run());
  } catch (error) {
    return Promise.reject(error);
  }
};

export class DemoReviews {
  private readonly engine: Engine;
  private rows: Row[];
  private nextId: number;
  /** What the filter found, by review: the demo's own advice (it runs no filter on a review sent here). */
  private readonly found = new Map<string, RvHold["reasons"]>();
  private source$: RvSource | null = null;

  constructor(engine: Engine) {
    this.engine = engine;
    const now = engine.world.now;
    const settings = engine.world.settings();
    this.rows = SAMPLE.map((r, i) => ({
      id: i + 1,
      app: "ordering",
      subject_table: "orders",
      subject_key: null,
      about_table: "settings",
      about_key: String(settings.id),
      about_name: settings["venue_name"] ?? null,
      about_detail: null,
      stars: r.stars,
      title: r.title,
      body: r.body,
      shown_name: r.name,
      state: r.state,
      hide_reason: r.reason ?? null,
      reply: r.reply ?? null,
      replied_at: r.reply === undefined ? null : new Date(now - r.days * DAY + 3 * 60 * 60_000).toISOString(),
      submitted_at: new Date(now - r.days * DAY - 2 * 60 * 60_000).toISOString(),
    }));
    SAMPLE.forEach((r, i) => r.found !== undefined && this.found.set(String(i + 1), r.found));
    this.nextId = this.rows.length + 1;
  }

  /** Every review, newest first (the kitchen's tab). */
  all(): Row[] {
    return [...this.rows].sort((a, b) => String(b["submitted_at"]).localeCompare(String(a["submitted_at"]))).map((r) => ({ ...r }));
  }

  change(id: Id, values: ReviewChange): Row {
    const row = this.rows.find((r) => r.id === Number(id));
    if (row === undefined) throw new ApiError(404, "NOT_FOUND", "No such review.");
    if (values.state === "hidden" && (values.hide_reason ?? row["hide_reason"]) === null) throw new ApiError(422, "VALIDATION_FAILED", "Say why it is hidden.", { fields: { hide_reason: { code: "required" } } });
    Object.assign(row, values, values.state === "published" ? { hide_reason: null } : {}, values.reply !== undefined ? { replied_at: values.reply === null ? null : new Date(this.engine.now).toISOString() } : {});
    return { ...row };
  }

  /** Why each waits, as Adminium keeps it beside a review taken with the filter: only those with something found. */
  holds(ids: readonly string[]): Map<string, RvHold> {
    const mode = modeOf(this.engine.world.settings()["reviews_publish"]);
    const out = new Map<string, RvHold>();
    for (const id of ids) {
      const reasons = this.found.get(String(id));
      if (reasons !== undefined) out.set(String(id), { id: String(id), reasons, private: null, mode, held: mode === "hold" });
    }
    return out;
  }

  /** Deleted for good: gone from the list and the totals, its order never reviewed again. */
  remove(id: Id, reason: RvReason): void {
    void reason;
    const at = this.rows.findIndex((r) => r.id === Number(id));
    if (at < 0) throw new ApiError(404, "NOT_FOUND", "No such review.");
    this.rows.splice(at, 1);
    this.found.delete(String(id));
  }

  /** The published ones and their totals, as the reviews module reads them. */
  source(): RvSource {
    const published = (): RvReview[] =>
      this.all()
        .filter((r) => r["state"] === "published")
        .map((r) => ({ id: String(r.id), stars: Number(r["stars"]), title: (r["title"] as string | null) ?? null, body: (r["body"] as string | null) ?? null, name: (r["shown_name"] as string | null) ?? null, at: (r["submitted_at"] as string | null) ?? null, about: String(r["about_key"]), reply: (r["reply"] as string | null) ?? null }));
    const totalsOf = (list: RvReview[]): RvTotals | null =>
      list.length === 0 ? null : { count: list.length, sum: list.reduce((sum, r) => sum + r.stars, 0), bars: [5, 4, 3, 2, 1].map((s) => list.filter((r) => r.stars === s).length) as unknown as RvTotals["bars"] };
    this.source$ ??= {
      // One kitchen: its totals are the app's.
      totals: () => answer(() => totalsOf(published())),
      things: () => answer(() => new Map<string, RvTotals>()),
      page: (query) =>
        answer(() => {
          const list = published().filter((r) => query.stars === null || r.stars === query.stars);
          // Past the offsets, by cursor: here a cursor is where the page after it starts.
          const by = query.after !== undefined && query.after !== null;
          const from = (by && query.after !== "" ? Number(query.after) : 0) + query.offset;
          const to = from + query.limit;
          return { list: list.slice(from, to), count: from === 0 ? { rows: list.length, atLeast: false } : null, next: by && to < list.length ? String(to) : null };
        }),
    };
    return this.source$;
  }

  /** The picked-up order a demo link reviews; any other link no longer works. */
  private orderOf(token: string): Row {
    const number = token.startsWith(DEMO_REVIEW_LINK) ? token.slice(DEMO_REVIEW_LINK.length) : "";
    const order = this.engine.world.all("orders").find((o) => o["number"] === number);
    if (order === undefined || order["status"] !== "picked_up") throw new ApiError(404, "PUBLIC_REF_NOT_FOUND", "This link no longer works.");
    return order;
  }

  readLink(token: string): Promise<RvOpen> {
    return answer(() => {
      const order = this.orderOf(token);
      const at = (order["reviewed_at"] as string | null | undefined) ?? null;
      return { open: at === null, reviewedAt: at, shownName: shownNameOf(order["name"]), about: String(this.engine.world.settings()["venue_name"] ?? ""), detail: null };
    });
  }

  send(token: string, review: RvSent): Promise<RvTaken> {
    return answer(() => {
      const order = this.orderOf(token);
      if (order["reviewed_at"] !== null && order["reviewed_at"] !== undefined) throw new ApiError(409, "PUBLIC_UNIQUE", "Already reviewed.");
      const settings = this.engine.world.settings();
      const at = new Date(this.engine.now).toISOString();
      // As the kitchen's settings say when it is sent: shown on the page now (no filter here holds it), or checked first;
      // never while the page shows no reviews.
      const shown = settings["reviews_public"] !== false && settings["reviews_public"] !== 0;
      const state = shown && modeOf(settings["reviews_publish"]) !== "check" ? "published" : "waiting";
      this.rows.push({
        id: this.nextId++,
        app: "ordering",
        subject_table: "orders",
        subject_key: String(order.id),
        about_table: "settings",
        about_key: String(settings.id),
        about_name: settings["venue_name"] ?? null,
        about_detail: null,
        stars: review.stars,
        title: review.title,
        body: review.body,
        shown_name: shownNameOf(order["name"]) || null,
        state,
        hide_reason: null,
        reply: null,
        replied_at: null,
        submitted_at: at,
      });
      this.engine.world.update("orders", order.id, { reviewed_at: at });
      return { state };
    });
  }
}
