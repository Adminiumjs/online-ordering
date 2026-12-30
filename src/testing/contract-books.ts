/**
 * THE BUSINESS'S BOOKS, FOR THE CONTRACTS: the kitchen connected to the demo
 * accounting company, every line matched and every day sent by itself, and
 * what the books then hold a day. Tests only.
 */
import { ok } from "./contract-harness.ts";
import type { Stand } from "./contract-stand.ts";

/** A day's money, by what was sold, its tax and each way of paying; in the currency's smallest coin. */
export type Day = Record<string, number>;
export type Days = Record<string, Day>;
interface Line { line: string; net: number; tax: number }
interface AskedLine { line: string; group: string; taxed: boolean; rateBp: number | null }

/** Without what comes to nothing, in one order: two of them are compared as text. */
export const bare = (days: Days): Days =>
  Object.fromEntries(
    Object.entries(days)
      .map(([day, sums]) => [day, Object.fromEntries(Object.entries(sums).filter(([, sum]) => sum !== 0).sort())] as const)
      .filter(([, sums]) => Object.keys(sums).length > 0)
      .sort(),
  );

export async function connectBooks(stand: Stand, startDay: string) {
  const install = ok(await stand.staff.get<{ apps: { id?: string; installId?: string; key: string }[] }>("/api/v1/apps")).apps.find((one) => one.key === "ordering")!;
  const { accountId } = ok(await stand.staff.post<{ accountId: string }>("/api/v1/books/demo", { install: install.installId ?? install.id, company: "acme", name: "Acme Ltd" }));
  const { id } = ok(await stand.staff.post<{ id: string }>("/api/v1/books/company", { accountId, company: "acme", name: "Acme Ltd", startDay }));
  const books = `/api/v1/books/company/${id}`;
  const { taxCodes } = ok(await stand.staff.get<{ taxCodes: { id: string; rateBp: number | null }[] }>(`${books}/lists`));
  const codeOf = (rate: number | null) => taxCodes.find((one) => one.rateBp === rate)?.id ?? null;
  const lines = async () => ok(await stand.staff.get<{ lines: AskedLine[] }>(`${books}/lines`)).lines;
  /** Every line the books ask an account for gets one, as the owner would do on the page. */
  const match = async () =>
    void ok(await stand.staff.put(`${books}/lines`, { lines: (await lines()).filter((one) => !one.taxed || codeOf(one.rateBp) !== null).map((one) => ({ line: one.line, account: one.group === "money" || one.group === "debts" ? "acc-cash" : "acc-sales", taxCode: one.taxed ? codeOf(one.rateBp) : null })) }));
  await match();
  const { company } = ok(await stand.staff.get<{ company: { questions: { question: string; about: string | null; needed: string | null }[]; rules: { rule: string }[] } }>("/api/v1/books"));
  for (const one of company.questions) if (one.needed !== null) ok(await stand.staff.put(`${books}/answers/${encodeURIComponent(one.question)}`, { answer: one.needed, about: one.about }));
  for (const one of company.rules) if (one.rule.startsWith("days:")) ok(await stand.staff.put(`${books}/switches/${encodeURIComponent(one.rule)}`, { gear: "self", sinceDay: startDay }));

  /** What the books hold a day; the way to the door is a line of its own there. */
  const booked = async (): Promise<Days> => {
    const days: Days = {};
    for (const one of ok(await stand.staff.get<{ entries: { id: string; day: string }[] }>(`${books}/entries?list=sent&limit=100`)).entries) {
      const { sides } = ok(await stand.staff.get<{ sides: { lines: Line[]; money: { line: string; amount: number }[] } }>(`/api/v1/books/entries/${one.id}`));
      const day = (days[one.day] ??= {});
      const add = (what: string, sum: number) => void (day[what] = (day[what] ?? 0) + sum);
      for (const line of sides.lines) {
        const what = line.line.startsWith("open") ? "open" : line.line === "rounding" ? "rounding" : "sold";
        add(what, line.net + line.tax);
        if (what === "sold") add("tax", line.tax);
      }
      for (const line of sides.money) add(line.line.replace(/^online.*/, "online"), line.amount);
    }
    return bare(days);
  };
  /** Every sales line with its rate, as the entries of a day hold it. */
  const linesOn = async (day: string): Promise<Line[]> => {
    const out: Line[] = [];
    for (const one of ok(await stand.staff.get<{ entries: { id: string; day: string }[] }>(`${books}/entries?list=sent&limit=100`)).entries.filter((entry) => entry.day === day)) out.push(...ok(await stand.staff.get<{ sides: { lines: Line[] } }>(`/api/v1/books/entries/${one.id}`)).sides.lines);
    return out;
  };
  /** What is not sent yet, and why: read when the days do not come. */
  const said = async () => {
    const out: Record<string, unknown> = {};
    for (const list of ["needs-you", "waiting"]) out[list] = (await stand.staff.get(`${books}/entries?list=${list}&limit=100`)).body;
    return JSON.stringify(out).slice(0, 5000);
  };
  const proof = async (to: string) => ok(await stand.staff.get<{ equal: boolean; undated: { count: number }; apps: { whole: Record<string, { count: number }> }[] }>(`${books}/proof?from=${startDay}&to=${to}`));
  return { match, booked, linesOn, lines, said, proof };
}
