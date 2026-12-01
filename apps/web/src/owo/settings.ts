// owo: OwO-only preferences, per device (Settings → Labs → OwO). Each one is mirrored onto
// <html> as a data attribute so owo.css can react without React re-rendering anything.
import { useSyncExternalStore } from "react";

export interface OwoSettings {
  /** Hide the chat's top bar until the pointer reaches the top of the chat. */
  readonly autoHideChatHeader: boolean;
}

const STORAGE_KEY = "owo:settings:v1";
const DEFAULTS: OwoSettings = { autoHideChatHeader: false };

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

function applyToDocument(settings: OwoSettings) {
  const root = document.documentElement;
  if (settings.autoHideChatHeader) root.dataset.owoAutohideHeader = "";
  else delete root.dataset.owoAutohideHeader;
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
