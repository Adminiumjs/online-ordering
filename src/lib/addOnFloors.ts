/** Inventory from the release whose movements name the order they were for: an older one is asked nothing by this app. */
export const INVENTORY_FROM = "1.0.65";

/** The installed version when it is older than the app can work with; null when it will do, or is not known. */
export function olderThan(version: string | null | undefined, from: string): string | null {
  const parts = (text: string) => /^(\d+)\.(\d+)\.(\d+)/.exec(text)?.slice(1).map(Number);
  const [have, need] = [parts(version ?? ""), parts(from)];
  if (have === undefined || need === undefined) return null;
  const at = have.findIndex((part, i) => part !== need[i]);
  return at !== -1 && have[at]! < need[at]! ? version! : null;
}
