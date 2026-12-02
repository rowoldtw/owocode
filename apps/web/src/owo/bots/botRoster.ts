// owo: bots are named, long-lived threads kept on a rail beside the chat. The roster is this
// device's alone (localStorage) until bots get a wire contract of their own.
import {
  EnvironmentId,
  type OrchestrationV2ProjectedTurnItem,
  ProjectId,
  ThreadId,
  TrimmedNonEmptyString,
} from "@t3tools/contracts";
import * as Schema from "effect/Schema";

import type { SidebarThreadStatus } from "../../components/Sidebar.logic";

export const OwoBot = Schema.Struct({
  id: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
  /** An emoji or a few letters; empty falls back to the name's initials. */
  icon: Schema.String,
  environmentId: EnvironmentId,
  projectId: Schema.NullOr(ProjectId),
  threadId: Schema.NullOr(ThreadId),
  /** The setup message the bot's thread started with. */
  instructions: Schema.String,
});
export type OwoBot = typeof OwoBot.Type;

const decodeBot = Schema.decodeUnknownOption(OwoBot);

/** Entries that no longer decode are dropped rather than losing the whole roster. */
export function parseBotRoster(raw: string | null): ReadonlyArray<OwoBot> {
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((entry) => {
    const bot = decodeBot(entry);
    return bot._tag === "Some" ? [bot.value] : [];
  });
}

export function addBot(roster: ReadonlyArray<OwoBot>, bot: OwoBot): ReadonlyArray<OwoBot> {
  return [...roster.filter((entry) => entry.id !== bot.id), bot];
}

export function editBot(
  roster: ReadonlyArray<OwoBot>,
  id: string,
  patch: Partial<Pick<OwoBot, "name" | "icon">>,
): ReadonlyArray<OwoBot> {
  return roster.map((bot) => (bot.id === id ? { ...bot, ...patch } : bot));
}

/** Only forgets the bot; its thread stays. */
export function removeBot(roster: ReadonlyArray<OwoBot>, id: string): ReadonlyArray<OwoBot> {
  return roster.filter((bot) => bot.id !== id);
}

const MAX_ICON_GRAPHEMES = 3;
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function firstGraphemes(text: string, count: number): string {
  let out = "";
  let taken = 0;
  for (const { segment } of graphemes.segment(text)) {
    if (taken === count) break;
    out += segment;
    taken += 1;
  }
  return out;
}

/** What a bot's tile shows: its icon text, or the first letters of its first two words. */
export function botIconText(bot: Pick<OwoBot, "name" | "icon">): string {
  const icon = bot.icon.trim();
  if (icon !== "") return firstGraphemes(icon, MAX_ICON_GRAPHEMES);
  return bot.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => firstGraphemes(word, 1).toLocaleUpperCase())
    .join("");
}

export function normalizeBotIcon(icon: string): string {
  return firstGraphemes(icon.trim(), MAX_ICON_GRAPHEMES);
}

export type BotActivity = "running" | "needs-you" | "failed" | "idle";

export function botActivity(status: SidebarThreadStatus): BotActivity {
  switch (status) {
    case "approval":
    case "input":
    case "request":
      return "needs-you";
    case "preparing":
    case "working":
      return "running";
    case "failed":
    case "limited":
      return "failed";
    case "waiting":
    case "ready":
      return "idle";
  }
}

/** The newest user or assistant message with text, for a bot's hover card. */
export function latestMessageText(items: ReadonlyArray<OrchestrationV2ProjectedTurnItem>): string {
  for (const { item } of items.toReversed()) {
    if (item.type !== "assistant_message" && item.type !== "user_message") continue;
    const text = item.text.trim();
    if (text !== "") return text;
  }
  return "";
}
