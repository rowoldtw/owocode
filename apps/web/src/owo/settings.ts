// owo: OwO-only preferences, per device (Settings → Labs → OwO). Each one is mirrored onto
// <html> as a data attribute so owo.css can react without React re-rendering anything.
import { useSyncExternalStore } from "react";

/**
 * Default: the top bar and panels sit beside the chat as usual. Adaptive: the top bar hides until
 * the pointer reaches it, and the terminal, side panel and bots rail tuck against their edges,
 * peeking out, until hovered.
 */
export type OwoLayout = "default" | "adaptive";

export interface OwoSettings {
  readonly layout: OwoLayout;
  /** Adaptive: tucked panels open on hover, or bulge on hover and open on a click. */
  readonly adaptiveOpen: "hover" | "click";
  /** A rail of bots along the chat's left edge. (Was `botsRail`, on by default; that one is
   * ignored so an empty rail stops showing until it's asked for.) */
  readonly botsShown: boolean;
  /** One-row composer, with the model picker as just its icon. */
  readonly compactComposer: boolean;
  /** Curve the chat and panels into the sidebar, bars and each other, with soft depth. */
  readonly roundedFrame: boolean;
  /** Let the window's glass show through the sidebar and pages (macOS). */
  readonly windowTransparency: boolean;
}

const STORAGE_KEY = "owo:settings:v1";
const DEFAULTS: OwoSettings = {
  layout: "default",
  adaptiveOpen: "hover",
  botsShown: false,
  compactComposer: true,
  roundedFrame: true,
  windowTransparency: true,
};

let current: OwoSettings = load();
const listeners = new Set<() => void>();

function load(): OwoSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULTS;
    const stored = JSON.parse(raw) as Partial<OwoSettings> & {
      autoHideChatHeader?: boolean;
      autoHidePanels?: boolean;
    };
    // Before layouts there were separate auto-hide switches; either one on means adaptive.
    const layout: OwoLayout =
      stored.layout ??
      (stored.autoHideChatHeader === true || stored.autoHidePanels === true
        ? "adaptive"
        : "default");
    return { ...DEFAULTS, ...stored, layout };
  } catch {
    return DEFAULTS;
  }
}

function setFlag(name: string, on: boolean) {
  const root = document.documentElement;
  if (on) root.dataset[name] = "";
  else delete root.dataset[name];
}

function applyToDocument(settings: OwoSettings) {
  setFlag("owoAutohideHeader", settings.layout === "adaptive");
  setFlag("owoAutohidePanels", settings.layout === "adaptive");
  setFlag("owoBots", settings.botsShown);
  setFlag("owoOpenOnClick", settings.adaptiveOpen === "click");
  setFlag("owoCompactComposer", settings.compactComposer);
  setFlag("owoFlat", !settings.roundedFrame);
  setFlag("owoOpaque", !settings.windowTransparency);
}

export function startOwoSettings(): void {
  applyToDocument(current);
}

export function updateOwoSettings(patch: Partial<OwoSettings>): void {
  current = { ...current, ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage can be unavailable; the change still holds for this session.
  }
  applyToDocument(current);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOwoSettings(): OwoSettings {
  return useSyncExternalStore(subscribe, () => current);
}
