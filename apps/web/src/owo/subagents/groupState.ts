// owo: which sub-agent groups the user opened or closed by hand. A group without a choice
// follows its default (open while a sub-agent works or the parent is open). Per device.
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "owo:subagent-groups:v1";
const MAX_REMEMBERED = 200;

type Choice = "open" | "closed";
let choices: Map<string, Choice> = load();
const listeners = new Set<() => void>();

function load(): Map<string, Choice> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === null ? new Map() : new Map(JSON.parse(raw) as Array<[string, Choice]>);
  } catch {
    return new Map();
  }
}

function save() {
  try {
    // Oldest choices drop off so the map never grows without bound.
    const entries = [...choices].slice(-MAX_REMEMBERED);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Storage can be unavailable; the choice still holds for this session.
  }
}

export function setSubagentGroupOpen(key: string, open: boolean) {
  const next = new Map(choices);
  next.delete(key);
  next.set(key, open ? "open" : "closed");
  choices = next;
  save();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSubagentGroupChoice(key: string): Choice | undefined {
  return useSyncExternalStore(subscribe, () => choices.get(key));
}
