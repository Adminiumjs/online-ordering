/**
 * The kitchen's Landing pages as the order page holds them (`../app/pages.ts`):
 * the live ones its nav, phone menu and footer name, in Adminium's order, and
 * each page read by its address as it is opened (undefined while it is read,
 * null for none: a draft, a page switched off and one never made are one
 * answer). Read again when the tab is shown again, so a page switched on or
 * off meanwhile shows. A door that serves none (no Landing pages add-on) has
 * no pages and every `/pages/<address>` is the not-found page.
 */
import { create } from "zustand";

import type { PageEntry, ServedPage } from "../app/pages.ts";
import { sources } from "../data/sources.ts";
import { PAGE_ADDRESS } from "../surface-nav.ts";

interface PagesState {
  /** The live pages, in Adminium's order; none until the first answer. */
  list: PageEntry[];
  /** Each page read so far by its address: undefined while it is read, null for none. */
  read: Record<string, ServedPage | null | undefined>;
}

const NONE: PageEntry[] = [];

export const usePages = create<PagesState>(() => ({ list: NONE, read: {} }));

const get = usePages.getState;
const set = usePages.setState;

/** The live pages, read (again): none on a door that serves none, and none for a read that fails. */
export async function readPageList(): Promise<void> {
  const port = sources().diner;
  if (port.landingPages === undefined) return;
  const list = await port.landingPages().catch(() => NONE);
  set({ list });
}

/** A page by its address, read once while it is held: null at once for an address no page can have. */
export async function readPage(address: string): Promise<void> {
  if (Object.hasOwn(get().read, address)) return;
  const port = sources().diner;
  if (!PAGE_ADDRESS.test(address) || port.landingPage === undefined) {
    set({ read: { ...get().read, [address]: null } });
    return;
  }
  set({ read: { ...get().read, [address]: undefined } });
  const page = await port.landingPage(address).catch(() => null);
  set({ read: { ...get().read, [address]: page } });
}

/** Forget every page read: the next look reads it again (the tab was shown again). */
export function forgetPages(): void {
  set({ read: {} });
}

/** The page read at an address: undefined while it is read (or not asked yet), null for none. */
export const pageRead = (s: PagesState, address: string | null): ServedPage | null | undefined => (address === null ? null : s.read[address]);
