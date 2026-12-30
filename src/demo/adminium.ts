/**
 * The demo's Adminium, whole: one kitchen in memory, its engine, the order
 * page's door and the kitchen's, and the clock the demo card moves.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import { DemoDiner, NO_LATENCY, type Latency } from "./diner.ts";
import { Engine } from "./engine.ts";
import { DemoKitchen } from "./kitchen.ts";
import { MANIFEST_RULES } from "./rules.ts";
import { DEMO_START, World } from "./world.ts";

export class DemoAdminium {
  readonly world: World;
  readonly engine: Engine;
  readonly diner: DemoDiner;
  readonly kitchen: DemoKitchen;
  private clockListeners = new Set<(now: number) => void>();

  constructor(opts: { now?: number; latency?: Latency } = {}) {
    this.world = new World(opts.now ?? DEMO_START);
    this.engine = new Engine(this.world);
    this.diner = new DemoDiner(this.engine, opts.latency ?? NO_LATENCY);
    this.kitchen = new DemoKitchen(this.engine, this.diner.cards, this.diner.legalTexts, this.diner.reviews, this.diner.points);
    // A receipt is Invoices & Receipts' to draw: the card switches the add-on, and the feature with it.
    // A feature is on while every add-on it needs is attached (the manifest names them).
    const attached = (addOn: string) => (addOn === "invoices" ? this.kitchen.addOns.invoices : addOn === "holiday-calendars" ? this.kitchen.addOns.holidays : addOn === "forms" ? this.kitchen.formsOn : false);
    this.engine.vansOn = () => this.kitchen.addOns.deliveries;
    this.engine.featureOn = (feature) => {
      const needs = MANIFEST_RULES.features.find((f) => f.id === feature)?.requires;
      return needs !== undefined && needs.every(attached);
    };
  }

  get now(): number {
    return this.world.now;
  }

  /** Moves the clock to `at` (never back), and makes the moves and sends the emails that came due. */
  advanceTo(at: number): void {
    if (at < this.world.now) return;
    this.world.now = at;
    this.engine.runTimed();
    for (const listener of this.clockListeners) listener(at);
  }

  /** The card's Deliveries switch: the add-on comes with delivery switched on (Juniper Kitchen has its two areas), and leaves with it. */
  setDeliveries(on: boolean): void {
    this.kitchen.addOns.deliveries = on;
    this.world.update("settings", this.world.settings().id, { delivery_on: on });
    // Its nearer area is driven to free of charge from 50 on (the card shows what a kitchen can set).
    const near = this.world.all("delivery_areas")[0];
    if (near !== undefined) this.world.update("delivery_areas", near.id, { free_from: 50 });
  }

  /** The card's "+10 min". */
  advance(minutes: number): void {
    this.advanceTo(this.world.now + minutes * 60_000);
  }

  onClock(listener: (now: number) => void): () => void {
    this.clockListeners.add(listener);
    return () => this.clockListeners.delete(listener);
  }
}
