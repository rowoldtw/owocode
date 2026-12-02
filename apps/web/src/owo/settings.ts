// owo: OwO-only preferences, per device (Settings → Labs → OwO). Each one is mirrored onto
// <html> as a data attribute so owo.css can react without React re-rendering anything.
import { useSyncExternalStore } from "react";

export interface OwoSettings {
  /** Hide the chat's top bar until the pointer reaches the top of the chat. */
  readonly autoHideChatHeader: boolean;
  /** Tuck the terminal and side panel to their edge, over the chat, until hovered. */
  readonly autoHidePanels: boolean;
  /** One-row composer, with the model picker as just its icon. */
  readonly compactComposer: boolean;
  /** Curve the chat and panels into the sidebar, bars and each other, with soft depth. */
  readonly roundedFrame: boolean;
  /** Let the window's glass show through the sidebar and pages (macOS). */
  readonly windowTransparency: boolean;
}

const STORAGE_KEY = "owo:settings:v1";
const DEFAULTS: OwoSettings = {
  autoHideChatHeader: false,
  autoHidePanels: false,
  compactComposer: true,
  roundedFrame: true,
  windowTransparency: true,
};

let current: OwoSettings = load();
const listeners = new Set<() => void>();

function load(): OwoSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === null ? DEFAULTS : { ...DEFAULTS, ...(JSON.parse(raw) as Partial<OwoSettings>) };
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
  setFlag("owoAutohideHeader", settings.autoHideChatHeader);
  setFlag("owoAutohidePanels", settings.autoHidePanels);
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
