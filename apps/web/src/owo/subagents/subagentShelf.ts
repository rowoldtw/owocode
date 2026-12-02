// owo: which of a group's sub-agents sit in its rows and which in its own Settled shelf, and
// which row the group's sliding highlight sits under.
import type { OrchestrationV2ThreadShell, ThreadId } from "@t3tools/contracts";

import type { SubagentState } from "./subagentState";

type Settleable = Pick<OrchestrationV2ThreadShell, "id" | "settledOverride">;

/** Finished sub-agents can be settled, like a finished thread. */
export function canSettleSubagent(state: SubagentState): boolean {
  return state === "done" || state === "stopped" || state === "failed";
}

/**
 * Upstream's Settled shelf never lists sub-agents, so the group keeps its own. Like upstream's, a
 * collapsed shelf still shows the open sub-agent.
 */
export function splitSettledSubagents<T extends Settleable>(
  subagents: ReadonlyArray<T>,
  options: { readonly openThreadId: ThreadId | null; readonly shelfExpanded: boolean },
): {
  readonly active: ReadonlyArray<T>;
  readonly settled: ReadonlyArray<T>;
  readonly shown: ReadonlyArray<T>;
} {
  const active: T[] = [];
  const settled: T[] = [];
  for (const subagent of subagents) {
    (subagent.settledOverride === "settled" ? settled : active).push(subagent);
  }
  const shown = options.shelfExpanded
    ? settled
    : settled.filter((subagent) => subagent.id === options.openThreadId);
  return { active, settled, shown };
}

export const PARENT_GLIDE_KEY = "parent";

/**
 * The parent stands in for an open sub-agent, so both can be current at once; the highlight then
 * sits under the sub-agent.
 */
export function glideTargetKey(input: {
  readonly parentActive: boolean;
  readonly openSubagentId: ThreadId | null;
}): string | null {
  if (!input.parentActive) return null;
  return input.openSubagentId ?? PARENT_GLIDE_KEY;
}
