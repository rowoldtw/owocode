// owo: which row of a sub-agent group the sliding selected-row highlight sits under.
import type { ThreadId } from "@t3tools/contracts";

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
