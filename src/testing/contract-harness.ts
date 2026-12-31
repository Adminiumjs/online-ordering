/**
 * The contract's Adminium: the BUILT server of an Adminium checkout
 * (`ADMINIUM_REPO`), booted by its own e2e script on one engine, with this
 * repo's own `manifest.json` and sample packed as an operator would upload
 * them — and, where a check needs it, the Invoices & Receipts add-on packed
 * from an add-ons checkout (`ADD_ONS_REPO`).
 *
 * Everything is spoken over HTTP, as the dashboard and a client's page speak
 * it: nothing here reaches into the server's modules.
 *
 * Tests only; nothing that ships imports it.
 */
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { bundle, fetchablePorts, filesUnder, recordedRelease as kitRecordedRelease, rawTables as kitRawTables, untar, type Bundle, type RawTable } from "@adminiumjs/app-kit/testing";

export { solve, until, untar, type Bundle, type RawTable } from "@adminiumjs/app-kit/testing";

export type Engine = "sqlite" | "postgres" | "mysql";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const read = (path: string) => readFileSync(path, "utf8");

// ── what the contract needs, and whether it is here ─────────────────────────

export const ADMINIUM_REPO = process.env["ADMINIUM_REPO"] ?? "";
export const ADD_ONS_REPO = process.env["ADD_ONS_REPO"] ?? join(REPO, "..", "add-ons");
/** An add-ons checkout of the release before points (`v1.0.57`), built: an Offers that keeps none. */
export const OLD_ADD_ONS_REPO = process.env["CONTRACT_OLD_ADD_ONS_REPO"] ?? "";
const E2E_SERVER = join(ADMINIUM_REPO, "apps", "e2e", "scripts", "e2e-server.mjs");
/** An add-on's package in the add-ons checkout, by its key. */
const addOnDir = (key: string, repo = ADD_ONS_REPO) => join(repo, "packages", key);

/** Why the contract cannot run here, or null when it can. */
export function missing(): string | null {
  // It boots servers: asked for, never a side effect of the ordinary suite.
  if (process.env["CONTRACT"] !== "1" && process.env["ADMINIUM_REQUIRE_CONTRACT"] !== "1") return "set CONTRACT=1 to run it";
  if (ADMINIUM_REPO === "") return "ADMINIUM_REPO is not set";
  if (!existsSync(join(ADMINIUM_REPO, "apps", "server", "dist", "app.js"))) return `no built server in ${ADMINIUM_REPO} (pnpm turbo run build --filter=@adminium/e2e...)`;
  if (!existsSync(join(ADMINIUM_REPO, "apps", "dashboard", "dist", "index.html"))) return `no built dashboard in ${ADMINIUM_REPO}`;
  if (!existsSync(E2E_SERVER)) return `no e2e server script in ${ADMINIUM_REPO}`;
  return null;
}

/** Why the checks that need an add-on cannot run here, or null when they can: its build has every file its manifest names. */
export function missingAddOn(key = "invoices", repo = ADD_ONS_REPO): string | null {
  const dir = addOnDir(key, repo);
  if (!existsSync(join(dir, "manifest.json"))) return `no ${key} add-on in ${repo}`;
  const manifest = JSON.parse(read(join(dir, "manifest.json"))) as { addOn?: { slots?: { client?: string }[] } };
  // Its screens; and a renderer's server half, which the host loads by its place in the package.
  const built = [...(manifest.addOn?.slots ?? []).map((s) => s.client), ...(existsSync(join(dir, "src", "server.ts")) ? ["dist/server.js"] : [])].filter((f): f is string => typeof f === "string");
  const absent = built.find((file) => !existsSync(join(dir, file)));
  return absent === undefined && existsSync(join(dir, "dist")) ? null : `no built ${key} add-on in ${repo}`;
}

/** `CONTRACT_ENGINES=postgres,mysql` runs only those (a machine with few free ports runs them one at a time). */
const ONLY = (process.env["CONTRACT_ENGINES"] ?? "").split(",").map((e) => e.trim()).filter((e) => e !== "");
const wanted = (engine: Engine) => ONLY.length === 0 || ONLY.includes(engine);

/** The engines this run can reach: SQLite always, the others with their URLs. */
export const ENGINES: [Engine, boolean][] = [
  ["sqlite", wanted("sqlite")],
  ["postgres", wanted("postgres") && (process.env["TEST_POSTGRES_URL"] ?? "") !== ""],
  ["mysql", wanted("mysql") && (process.env["TEST_MYSQL_URL"] ?? "") !== ""],
];

// ── the packages, as an operator uploads them ───────────────────────────────

/**
 * The version the app asks of an add-on (`addOns.requires[].range` `>=x.y.z`), and the
 * version the checkout carries.
 */
export function addOnVersions(key = "invoices"): { floor: string | null; checkout: string } {
  const app = JSON.parse(read(join(REPO, "manifest.json"))) as { addOns?: { requires?: { key: string; range: string }[]; suggests?: { key: string; range: string }[] } };
  const range = [...(app.addOns?.requires ?? []), ...(app.addOns?.suggests ?? [])].find((r) => r.key === key)?.range ?? "";
  const floor = /^>=\s*(\d+\.\d+\.\d+)$/.exec(range.trim())?.[1] ?? null;
  const checkout = (JSON.parse(read(join(addOnDir(key), "manifest.json"))) as { version: string }).version;
  return { floor, checkout };
}

const newer = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i += 1) if (x![i] !== y![i]) return x![i]! > y![i]!;
  return false;
};

/**
 * The version the add-on is packed as. The checkout is the next release of the
 * add-on BEFORE its release bumps the number (the add-ons repo stamps it when
 * it releases), so when the app already asks for that next number, the
 * checkout is packed as it — a rehearsal of the release, said in the test's
 * name — rather than failing on a number nobody has stamped yet.
 */
export function packedAddOnVersion(key = "invoices"): { version: string; rehearsed: boolean } {
  const { floor, checkout } = addOnVersions(key);
  if (floor !== null && newer(floor, checkout)) return { version: floor, rehearsed: true };
  return { version: checkout, rehearsed: false };
}

/** Whether an add-on of the checkout keeps a table: what it can be told is asked of that, not of its version. */
export const addOnHasTable = (key: string, table: string, repo = ADD_ONS_REPO): boolean =>
  (JSON.parse(read(join(addOnDir(key, repo), "manifest.json"))) as { requiredSchema: { tables: { ref: string }[] } }).requiredSchema.tables.some((one) => one.ref === table);

/**
 * An add-on, packed as its release packs it: `files[]`, the name rewritten, no dev-only fields. From another checkout
 * (`repo`), as the version that checkout says it is.
 */
export function addOnBundle(key = "invoices", repo = ADD_ONS_REPO): Bundle & { key: string; version: string } {
  const dir = addOnDir(key, repo);
  const pkg = JSON.parse(read(join(dir, "package.json"))) as Record<string, unknown> & { name: string; version: string; files: string[] };
  const files: Record<string, Buffer> = {};
  const add = (path: string) => {
    const absolute = join(dir, path);
    if (!existsSync(absolute)) return;
    if (statSync(absolute).isDirectory()) {
      for (const name of readdirSync(absolute)) add(join(path, name));
      return;
    }
    files[relative(dir, absolute).split("\\").join("/")] = readFileSync(absolute);
  };
  for (const entry of pkg.files) add(entry);
  const version = repo === ADD_ONS_REPO ? packedAddOnVersion(key).version : pkg.version;
  const { devDependencies: _dev, scripts: _scripts, ...shipped } = pkg;
  files["package.json"] = Buffer.from(JSON.stringify({ ...shipped, name: pkg.name.replace(/^@adminium\//, "@adminiumjs/"), version }));
  const manifest = JSON.parse(read(join(dir, "manifest.json"))) as { key: string; version: string };
  files["manifest.json"] = Buffer.from(JSON.stringify({ ...manifest, version }));
  return { ...bundle(files), key: manifest.key, version };
}

/**
 * A kitchen's own skin package from a folder of this repo (`skins/fernlight`),
 * as an owner uploads it: every file under it, changed by `change` first (a
 * hostile copy, another kitchen's renamed one).
 */
export function skinBundle(dir: string, change: (files: Record<string, Buffer>) => void = () => undefined): Bundle & { key: string; version: string } {
  const files: Record<string, Buffer> = {};
  filesUnder(join(REPO, dir), "", files);
  change(files);
  const manifest = JSON.parse((files["manifest.json"] ?? Buffer.from("{}")).toString("utf8")) as { key: string; version: string };
  return { ...bundle(files), key: manifest.key, version: manifest.version };
}

/**
 * A released version, packed from its own commit (`git show <commit>:…`): its
 * manifest and its samples, with a stand-in page for each side (a server hands
 * every install the newest build of an app's pages anyway). For where the
 * published tarball is not at hand; `releasedBundle` reads that one.
 */
export function commitBundle(commit: string): Bundle & { key: string; version: string; manifest: string } {
  const show = (path: string) => execFileSync("git", ["-C", REPO, "show", `${commit}:${path}`], { maxBuffer: 64_000_000 });
  const text = show("manifest.json").toString("utf8");
  const manifest = JSON.parse(text) as { key: string; version: string; sampleData?: { file: string; addOns?: Record<string, { file: string }> } };
  const files: Record<string, Buffer> = {
    "package.json": Buffer.from(JSON.stringify({ name: `@adminiumjs/app-${manifest.key}`, version: manifest.version })),
    "manifest.json": Buffer.from(text),
  };
  for (const side of ["staff", "customer"]) files[`${side}/index.html`] = Buffer.from(`<!doctype html><html><body data-app="${manifest.key}-${side}"></body></html>`);
  for (const file of [manifest.sampleData?.file, ...Object.values(manifest.sampleData?.addOns ?? {}).map((one) => one.file)]) if (file !== undefined) files[file] = show(file);
  return { ...bundle(files), key: manifest.key, version: manifest.version, manifest: text };
}

/**
 * An app package: this repo's manifest and sample (or another app's, given),
 * and a page for each side — a placeholder page, or with `built: true` the
 * surfaces `npm run build:surface` made (`dist-surface/<key>/<side>`), as a
 * release packs them: what a browser test opens.
 */
export function appBundle(options: { built?: boolean; manifest?: string; sample?: string } = {}): Bundle & { key: string; version: string } {
  const text = options.manifest ?? read(join(REPO, "manifest.json"));
  const manifest = JSON.parse(text) as { key: string; version: string; sampleData?: { file: string; addOns?: Record<string, { file: string }> } };
  const files: Record<string, Buffer> = {
    "package.json": Buffer.from(JSON.stringify({ name: `@adminiumjs/app-${manifest.key}`, version: manifest.version })),
    "manifest.json": Buffer.from(text),
  };
  for (const side of ["staff", "customer"]) {
    const built = join(REPO, "dist-surface", manifest.key, side);
    if (options.built !== true) files[`${side}/index.html`] = Buffer.from(`<!doctype html><html><body data-app="${manifest.key}-${side}"></body></html>`);
    else if (!existsSync(join(built, "index.html"))) throw new Error(`no built ${side} surface in ${built} — run \`npm run build:surface\` first`);
    else filesUnder(built, `${side}/`, files);
  }
  // Another app's manifest brings its own sample (`sample`); this repo's is read from its file.
  if (manifest.sampleData !== undefined) files[manifest.sampleData.file] = options.sample !== undefined ? Buffer.from(options.sample) : readFileSync(join(REPO, manifest.sampleData.file));
  // …and the rows it adds to an add-on's tables, one file for each add-on.
  if (options.manifest === undefined) for (const section of Object.values(manifest.sampleData?.addOns ?? {})) files[section.file] = readFileSync(join(REPO, section.file));
  // The app's own words, as a release packs them: a point to check may name one, and Adminium refuses a word it can't find.
  if ("points" in manifest) {
    const words: Record<string, Buffer> = {};
    filesUnder(join(REPO, "translations"), "translations/", words);
    for (const [path, content] of Object.entries(words)) if (!path.startsWith("translations/status/")) files[path] = content;
  }
  return { ...bundle(files), key: manifest.key, version: manifest.version };
}

// ── the server ──────────────────────────────────────────────────────────────

export interface Server {
  base: string;
  sink: string;
  /** What the server has said so far (its log), for a failure to show. */
  log(): string;
  /** Set the server's clock to `at` (epoch ms); it runs on from there, or with `still` stands at it until set again. */
  setClock(at: number, still?: boolean): Promise<void>;
  stop(): Promise<void>;
}

/**
 * The ports one engine's server takes: the server at `port`, its SMTP sink
 * and the sink's mailbox on the next two. The script's scripted LLM, which
 * nothing here calls, takes whatever port is free.
 */
export const PORTS_PER_ENGINE = 3;

/**
 * Boot the built Adminium on one engine, its clock starting at `now`; resolves once it serves.
 * `database` names the Postgres/MySQL database the run owns (dropped and made again at boot).
 */
export interface BootOptions {
  database?: string;
  /** The built Adminium checkout to run (default `ADMINIUM_REPO`). */
  adminium?: string;
  /**
   * A kitchen kept between boots (`studio-server.mjs`): its data directory,
   * secret and source database, made on the first boot in this directory and
   * served again by every later one — of this checkout or another.
   */
  keep?: string;
  /** More of the server's environment (a switch its e2e boot reads, such as `E2E_EXPERIMENTAL_SITES`). */
  env?: NodeJS.ProcessEnv;
}

export async function boot(engine: Engine, port: number, now: number, options: BootOptions = {}): Promise<Server> {
  // A port fetch refuses (the Fetch standard's bad ports) fails here, named, rather than at the first call's deadline.
  fetchablePorts(port, PORTS_PER_ENGINE, `the ${engine} server (move CONTRACT_PORT_BASE)`);
  const clockFile = join(tmpdir(), `oo-contract-clock-${String(port)}`);
  const checkout = options.adminium ?? ADMINIUM_REPO;
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...(options.keep === undefined ? {} : { STUDIO_ADMINIUM: checkout, STUDIO_DIR: options.keep }),
    // An add-on packed from a checkout has no catalogue to vouch for its bytes:
    // a developer's server runs it by name. Ignored in production. Every add-on
    // a contract packs is here: one left out never loads its server half, so
    // Invoices' receipt is never made at install (FEATURE_OFF).
    ADMINIUM_ADD_ON_DEV_TRUST: "inventory,offers,invoices,holiday-calendars,pages,forms,deliveries",
    E2E_ENGINE: engine,
    E2E_PORT: String(port),
    E2E_SMTP_PORT: String(port + 1),
    E2E_SINK_PORT: String(port + 2),
    E2E_FAKE_LLM_PORT: "0",
    // Its own database, so a contract never meets another run's rows (`CONTRACT_DB_SUFFIX` keeps two checkouts' runs apart).
    E2E_DATABASE: options.database ?? `oo_contract_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`,
    CONTRACT_NOW: String(now),
    CONTRACT_CLOCK_FILE: clockFile,
    NODE_OPTIONS: `${process.env["NODE_OPTIONS"] ?? ""} --import=${pathToFileURL(fileURLToPath(new URL("../contract/clock.mjs", import.meta.url))).href}`.trim(),
    ...options.env,
  };
  const script = options.keep === undefined ? join(checkout, "apps", "e2e", "scripts", "e2e-server.mjs") : fileURLToPath(new URL("../contract/studio-server.mjs", import.meta.url));
  const child: ChildProcess = spawn(process.execPath, [script], { cwd: join(checkout, "apps", "e2e"), env, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  child.stdout?.on("data", (chunk: Buffer) => (log += chunk.toString()));
  child.stderr?.on("data", (chunk: Buffer) => (log += chunk.toString()));
  const base = `http://127.0.0.1:${String(port)}`;
  const deadline = Date.now() + 180_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`the ${engine} server exited:\n${log.slice(-4000)}`);
    try {
      const res = await fetch(`${base}/api/v1/healthz`);
      if (res.ok) break;
    } catch {
      // not listening yet
    }
    if (Date.now() > deadline) {
      child.kill("SIGKILL");
      throw new Error(`the ${engine} server never answered:\n${log.slice(-4000)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return {
    base,
    sink: `http://127.0.0.1:${String(port + 2)}`,
    log: () => log,
    setClock: async (at, still = false) => {
      writeFileSync(clockFile, still ? `${String(at)} still` : String(at));
      child.kill("SIGUSR2");
      // The signal is handled on the server's next turn of its loop.
      await new Promise((resolve) => setTimeout(resolve, 300));
    },
    stop: () =>
      new Promise<void>((resolve) => {
        if (child.exitCode !== null) return resolve();
        child.once("exit", () => resolve());
        child.kill("SIGTERM");
        setTimeout(() => child.kill("SIGKILL"), 5_000);
      }),
  };
}

// ── speaking to it ──────────────────────────────────────────────────────────

export interface Reply<T = unknown> {
  status: number;
  body: T;
  code: string | undefined;
  details: Record<string, unknown>;
}

/** A caller: the operator (a session cookie) or a client's page (a browser key, a public session). */
export class Caller {
  private cookie = "";
  /** The session cookie(s) this caller holds, `name=value; …` — for a browser to carry the same session. */
  get cookies(): string {
    return this.cookie;
  }
  private csrf = "";
  readonly base: string;
  private readonly headers: Record<string, string>;
  constructor(base: string, headers: Record<string, string> = {}) {
    this.base = base;
    this.headers = headers;
  }

  async send<T = unknown>(method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<Reply<T>> {
    for (let attempt = 0; ; attempt += 1) {
      const res = await fetch(`${this.base}${path}`, {
        method,
        headers: {
          ...this.headers,
          ...(this.cookie === "" ? {} : { cookie: this.cookie }),
          // Node's fetch says `sec-fetch-mode`, so the server asks what a browser page is asked: the session's token.
          ...(this.csrf === "" || method === "GET" ? {} : { "x-adminium-csrf": this.csrf }),
          ...(body === undefined ? {} : Buffer.isBuffer(body) ? { "content-type": "application/octet-stream" } : { "content-type": "application/json" }),
          ...extra,
        },
        ...(body === undefined ? {} : { body: Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body) }),
      });
      const set = res.headers.getSetCookie?.() ?? [];
      if (set.length > 0) this.cookie = set.map((c) => c.split(";")[0]).join("; ");
      // A burst the rate limit refused is the limit's, not the contract's: wait it out.
      if (res.status === 429 && attempt < 6) {
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        continue;
      }
      const text = await res.text();
      let parsed: unknown = text;
      try {
        parsed = text === "" ? null : JSON.parse(text);
      } catch {
        // not JSON
      }
      const error = (parsed as { error?: { code?: string; details?: Record<string, unknown> } } | null)?.error;
      return { status: res.status, body: parsed as T, code: error?.code, details: error?.details ?? {} };
    }
  }

  /** Sign in as the operator, and take the session's write token as the dashboard does. */
  async signIn(email: string, password: string): Promise<void> {
    ok(await this.post("/api/v1/auth/login", { email, password }));
    this.csrf = ok(await this.get<{ data: { csrfToken: string } }>("/api/v1/bootstrap")).data.csrfToken;
  }

  /**
   * Sign in as someone whose role opens the app's own screens and not the
   * dashboard (the kitchen's tablet): the write token comes with the screens'
   * own config, as the kitchen itself takes it.
   */
  async signInToScreens(email: string, password: string, app = "ordering"): Promise<void> {
    ok(await this.post("/api/v1/auth/login", { email, password }));
    this.csrf = ok(await this.get<{ csrfToken: string }>(`/apps/${app}/staff/surface-config.json`)).csrfToken;
  }

  /** The session this caller holds, for a screen that speaks to the same server through its own transport. */
  session(): { cookie: string; csrfToken: string } {
    return { cookie: this.cookie, csrfToken: this.csrf };
  }

  /**
   * A `fetch` that goes to this server with this caller's session: what the
   * kitchen's own transport is handed, so the kitchen's code runs
   * unchanged against the contract's Adminium.
   */
  fetchAs(): typeof fetch {
    return (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (this.cookie !== "") headers.set("cookie", this.cookie);
      headers.set("origin", this.base);
      return fetch(new URL(String(input), this.base), { ...init, headers });
    }) as typeof fetch;
  }

  get = <T = unknown>(path: string, extra?: Record<string, string>) => this.send<T>("GET", path, undefined, extra);
  post = <T = unknown>(path: string, body?: unknown, extra?: Record<string, string>) => this.send<T>("POST", path, body ?? {}, extra);
  patch = <T = unknown>(path: string, body: unknown, extra?: Record<string, string>) => this.send<T>("PATCH", path, body, extra);
  put = <T = unknown>(path: string, body: unknown, extra?: Record<string, string>) => this.send<T>("PUT", path, body, extra);
}

/** Expect a status, and hand back the body. */
export function ok<T>(reply: Reply<T>, status = 200): T {
  if (reply.status !== status) throw new Error(`expected ${String(status)}, got ${String(reply.status)}: ${JSON.stringify(reply.body).slice(0, 1500)}`);
  return reply.body;
}

// ── the update of a released install ────────────────────────────────────────

/** One release as RELEASES.json records it: the integrity the published tarball must hash to. */
export const recordedRelease = (version: string) => kitRecordedRelease(REPO, version);

/**
 * THE RELEASED APP, as its operator's Adminium was handed it: the published
 * tarball's own bytes (`CONTRACT_FROM_TARBALL`, e.g. `npm pack
 * the 0.3.10 package from downloads.adminium.dev`), refused unless it hashes to the integrity
 * RELEASES.json recorded for its version — so the update is proved from what
 * was really shipped, never from a rebuild of its tag.
 */
export const FROM_TARBALL = process.env["CONTRACT_FROM_TARBALL"] ?? "";

/**
 * THE ADMINIUM THE RELEASE WAS INSTALLED UNDER: a built checkout of the
 * Adminium a kitchen ran the released app on (`CONTRACT_FROM_ADMINIUM`, for
 * 0.3.10 Adminium 0.3.99), so the update is proved on the path a kitchen
 * takes: installed there, that Adminium upgraded in place
 * to `ADMINIUM_REPO` on the same data, and only then the app updated.
 */
export const FROM_ADMINIUM = process.env["CONTRACT_FROM_ADMINIUM"] ?? "";

/** Why the released tarball, or the Adminium it was installed under, cannot be used here, or null when they can. */
export function releasedMissing(): string | null {
  if (FROM_TARBALL === "") return "CONTRACT_FROM_TARBALL is not set (the published tarball of the release this one updates)";
  if (!existsSync(FROM_TARBALL)) return `no tarball at ${FROM_TARBALL}`;
  if (FROM_ADMINIUM === "") return "CONTRACT_FROM_ADMINIUM is not set (a built checkout of the Adminium the released version was installed under)";
  if (!existsSync(join(FROM_ADMINIUM, "apps", "server", "dist", "app.js"))) return `no built server in ${FROM_ADMINIUM}`;
  if (!existsSync(join(FROM_ADMINIUM, "apps", "dashboard", "dist", "index.html"))) return `no built dashboard in ${FROM_ADMINIUM}`;
  return null;
}

/**
 * The published 0.3.14 (`CONTRACT_MONEY_FROM`): the last release that counted money given back the old way and took any
 * Inventory. The proofs of what an update does about either start there, whatever release came last.
 */
export const MONEY_FROM = process.env["CONTRACT_MONEY_FROM"] ?? "";
export const moneyFromMissing = (): string | null => (MONEY_FROM === "" ? "CONTRACT_MONEY_FROM is not set (the published 0.3.14 package)" : existsSync(MONEY_FROM) ? null : `no package at ${MONEY_FROM}`);

export function releasedBundle(path = FROM_TARBALL): Bundle & { key: string; version: string; files: Record<string, Buffer>; manifest: Record<string, unknown> } {
  const buffer = readFileSync(path);
  const integrity = `sha512-${createHash("sha512").update(buffer).digest("base64")}`;
  const files = untar(buffer);
  const pkg = JSON.parse(files["package.json"]!.toString("utf8")) as { version: string };
  const recorded = recordedRelease(pkg.version);
  if (recorded === null) throw new Error(`RELEASES.json records no ${pkg.version}`);
  if (recorded.integrity !== integrity) throw new Error(`${path} is not the published ${pkg.version}: ${integrity} ≠ ${recorded.integrity}`);
  const manifest = JSON.parse(files["manifest.json"]!.toString("utf8")) as Record<string, unknown> & { key: string; version: string };
  return { buffer, integrity, key: manifest.key, version: manifest.version, files, manifest };
}

/**
 * What the update's plan must be, exactly: this build's tables less the released ones, read from the two manifests. (Written
 * out, the list was right for one release and wrong from the next on.) A table or column gone, or one of another type, is
 * said here as itself, and fails.
 */
interface Declared { ref: string; columns: { ref: string; type: string; enum?: string[]; nullable?: boolean }[] }
export const tablesOf = (manifest: string): Map<string, Declared> => new Map((JSON.parse(manifest) as { requiredSchema: { tables: Declared[] } }).requiredSchema.tables.map((table) => [table.ref, table]));
export function planned(from: string, to: string): Record<string, { action: string; added: string[]; values: Record<string, string[]>; empty: string[] }> {
  const [old, now] = [tablesOf(from), tablesOf(to)];
  return Object.fromEntries(
    [...now].map(([ref, table]) => {
      const had = old.get(ref);
      if (had === undefined) return [ref, { action: "create", added: [], values: {}, empty: [] }];
      const was = new Map(had.columns.map((column) => [column.ref, column]));
      const kept = table.columns.filter((column) => was.has(column.ref));
      return [
        ref,
        {
          action: "reuse",
          added: table.columns.filter((column) => !was.has(column.ref)).map((column) => column.ref).sort(),
          values: Object.fromEntries(kept.flatMap((column) => {
            const more = (column.enum ?? []).filter((value) => was.get(column.ref)!.enum?.includes(value) !== true);
            return more.length === 0 ? [] : [[column.ref, more]];
          })),
          empty: kept.filter((column) => column.nullable === true && was.get(column.ref)!.nullable !== true).map((column) => column.ref),
        },
      ];
    }),
  );
}

/**
 * Every table whose name starts with `prefix`, read past HTTP from the
 * engine's source database (the drivers are the Adminium checkout's own; this
 * repo adds none): what "byte for byte" is measured on.
 */
export const rawTables = (engine: Engine, port: number, database: string, prefix: string): Promise<Record<string, RawTable>> =>
  kitRawTables(engine, port, database, prefix, { adminiumRepo: ADMINIUM_REPO });

/**
 * One statement past HTTP, on the engine's source database: for a state only a live payment service brings a row to, and
 * none runs in the contract. Never for what a person, or Adminium, could have done.
 */
export async function writePast(engine: Engine, port: number, database: string, statement: string): Promise<void> {
  const load = createRequire(join(ADMINIUM_REPO, "apps", "e2e", "package.json"));
  if (engine === "sqlite") {
    const Database = load("better-sqlite3") as new (file: string) => { exec(sql: string): void; close(): void };
    const db = new Database(join(tmpdir(), `adminium-e2e-source-sqlite-${String(port)}.db`));
    try {
      db.exec(statement);
    } finally {
      db.close();
    }
    return;
  }
  const url = new URL(process.env[engine === "postgres" ? "TEST_POSTGRES_URL" : "TEST_MYSQL_URL"] ?? "");
  url.pathname = `/${database}`;
  if (engine === "postgres") {
    const { Client } = load("pg") as { Client: new (options: object) => { connect(): Promise<void>; query(sql: string): Promise<unknown>; end(): Promise<void> } };
    const client = new Client({ connectionString: url.toString() });
    await client.connect();
    await client.query(statement).finally(() => client.end());
    return;
  }
  const mysql = load("mysql2/promise") as { createConnection(uri: string): Promise<{ query(sql: string): Promise<unknown>; end(): Promise<void> }> };
  const client = await mysql.createConnection(url.toString());
  await client.query(statement).finally(() => client.end());
}
