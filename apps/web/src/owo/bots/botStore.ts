// owo: the bot roster in localStorage, and whether the rail is shown (Settings → Labs → OwO).
import { useSyncExternalStore } from "react";

import { useOwoSettings } from "../settings";
import { addBot, editBot, parseBotRoster, removeBot, type OwoBot } from "./botRoster";

const STORAGE_KEY = "owo:bots:v1";

function read(): ReadonlyArray<OwoBot> {
  try {
    return parseBotRoster(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

let roster: ReadonlyArray<OwoBot> = typeof window === "undefined" ? [] : read();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function commit(next: ReadonlyArray<OwoBot>) {
  roster = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable; the change still holds for this session.
  }
  emit();
}

// Other windows of the app share the roster.
function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  roster = read();
  emit();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function useOwoBots(): ReadonlyArray<OwoBot> {
  return useSyncExternalStore(subscribe, () => roster);
}

export function saveOwoBot(bot: OwoBot): void {
  commit(addBot(roster, bot));
}

export function editOwoBot(id: string, patch: Partial<Pick<OwoBot, "name" | "icon">>): void {
  commit(editBot(roster, id, patch));
}

export function removeOwoBot(id: string): void {
  commit(removeBot(roster, id));
}

export function useOwoBotsRailVisible(): boolean {
  return useOwoSettings().botsShown;
}
