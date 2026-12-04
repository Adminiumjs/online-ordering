/**
 * The link the order page was opened with, read from its address before
 * anything rewrites it: an order's own (`/o#<code>`) or an e-mailed sign-in
 * (`/c#<code>`). A kitchen's page (`/pages/<address>`) is never one, whatever
 * its address is called: `/pages/o#x` is a page named `o`.
 */
export interface BootLink {
  kind: "track" | "signin";
  token: string;
}

export function bootLinkOf(pathname: string, hash: string): BootLink | null {
  const code = hash.startsWith("#") ? hash.slice(1) : hash;
  if (code === "") return null;
  const segments = pathname.replace(/\/+$/, "").split("/");
  const last = segments.pop();
  if (segments.pop() === "pages") return null;
  if (last === "o") return { kind: "track", token: code };
  if (last === "c") return { kind: "signin", token: code };
  return null;
}
