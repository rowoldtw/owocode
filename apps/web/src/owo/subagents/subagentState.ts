// owo: what a sub-agent row shows for a thread's run state.
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts";

type Shell = Pick<
  OrchestrationV2ThreadShell,
  "status" | "pendingRuntimeRequest" | "activityRunStatus"
>;

export type SubagentState = "working" | "needs-you" | "failed" | "stopped" | "done";

const WORKING_STATUSES: ReadonlySet<Shell["status"]> = new Set([
  "preparing",
  "queued",
  "starting",
  "running",
  "waiting",
]);

export function subagentState(thread: Shell): SubagentState {
  if (thread.pendingRuntimeRequest !== null) return "needs-you";
  if (WORKING_STATUSES.has(thread.status) || thread.activityRunStatus != null) return "working";
  if (thread.status === "failed") return "failed";
  if (thread.status === "interrupted" || thread.status === "cancelled") return "stopped";
  return "done";
}
