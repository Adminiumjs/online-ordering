/**
 * What is on the screen: which side and view, the theme, the toast, and the
 * one dialog or sheet open over the page. The URL follows the view
 * (`urlSync.ts`), so a reload or a shared link lands where it was.
 */
import { create } from "zustand";

import { mountKey } from "../lib/mountKey.ts";

export type Persona = "diner" | "kitchen";

import type { DinerView, KitchenView, View } from "./views.ts";

export type { DinerView, KitchenView, View };

export type ToastKind = "ok" | "warn" | "bell";

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
  /** A short note after the message, "(sound off)". */
  suffix?: string;
  /** The kitchen's Undo (or another action, named by `actionLabel`), for ten seconds. */
  undo?: () => void;
  actionLabel?: string;
}

export type Theme = "light" | "dark";

interface UiState {
  persona: Persona;
  dinerView: DinerView;
  kitchenView: KitchenView;
  /** The menu's chosen category, or every one. */
  category: number | "all";
  theme: Theme;
  toast: Toast | null;
  /** The diner's mobile navigation sheet. */
  mobileMenu: boolean;
  /** The address of the page asked for at `pages/<address>`; null on every other screen. */
  page: string | null;
  /** The kitchen's screen the address names: its board (`kitchen`) or its Skin tab (`skin`, a manager's). */
  staffScreen: "kitchen" | "skin";
}

/** This install's own (`mountKey`): two installs on one host keep their own choice. */
const STORAGE = mountKey("online-ordering-theme");

function initialTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // No storage: the system's preference decides.
  }
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export const useUi = create<UiState>(() => ({
  persona: "diner",
  dinerView: "home",
  kitchenView: "queue",
  category: "all",
  theme: initialTheme(),
  toast: null,
  mobileMenu: false,
  page: null,
  staffScreen: "kitchen",
}));

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let toastId = 0;

/** Says something for a moment: 3.2 seconds, or ten with an Undo. */
export function toast(message: string, kind: ToastKind = "ok", extra: { suffix?: string; undo?: () => void; actionLabel?: string } = {}): void {
  toastId += 1;
  useUi.setState({ toast: { id: toastId, message, kind, ...extra } });
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => useUi.setState({ toast: null }), extra.undo === undefined ? 3200 : 10_000);
}

/** Holds the toast while the pointer or focus is on it (its Undo must not run out under a finger). */
export function holdToast(held: boolean, undoable: boolean): void {
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = null;
  if (!held) toastTimer = setTimeout(() => useUi.setState({ toast: null }), undoable ? 10_000 : 3200);
}

export function dismissToast(): void {
  if (toastTimer !== null) clearTimeout(toastTimer);
  useUi.setState({ toast: null });
}

export function setTheme(theme: Theme): void {
  useUi.setState({ theme });
  try {
    localStorage.setItem(STORAGE, theme);
  } catch {
    // Not remembered, still applied.
  }
}

/** Goes to a diner view from the top of the page, every overlay closed. */
export function goDiner(view: DinerView, extra: Partial<UiState> = {}): void {
  // A page's address belongs to the screen it was asked for: every move forgets it.
  useUi.setState({ dinerView: view, mobileMenu: false, page: null, ...extra });
  if (typeof window !== "undefined") window.scrollTo({ top: 0 });
}

/** Goes to a screen by its address's view: the kitchen's, or one of the diner's (with a page's address, `pages/<address>`). */
export function goView(view: View, rest?: string): void {
  // The kitchen's Skin tab has an address of its own (`skin`); the kitchen's screen opens the tab it names.
  if (view === "kitchen" || view === "skin") useUi.setState({ persona: "kitchen", staffScreen: view });
  else goDiner(view, { persona: "diner", page: rest ?? null });
}

/** The screen the address shows. */
export const currentView = (): View => (useUi.getState().persona === "kitchen" ? useUi.getState().staffScreen : useUi.getState().dinerView);

/** The address of the page the screen shows (`pages/<address>`), or null. */
export const currentRest = (): string | null => (useUi.getState().persona === "kitchen" ? null : useUi.getState().page);

export function goKitchen(view: KitchenView): void {
  useUi.setState({ kitchenView: view });
}
