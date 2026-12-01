// owo: sub-agent threads by parent, so the sidebar can group them under the thread that spawned
// them. Upstream keeps sub-agents out of thread lists (isListedThreadLineage) and shows them only
// inside the parent's view. Covers both T3's delegated threads and providers' native sub-agents
// (Claude's Task tool), which are threads with relationshipToParent "subagent" too.
import { useAtomValue } from "@effect/atom-react";
import { arrayElementsEqual } from "@t3tools/client-runtime/state/entities";
import type { EnvironmentId, OrchestrationV2ThreadShell, ThreadId } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import { Atom } from "effect/reactivity";

import { environmentThreadShells } from "../../state/threads";

type Shell = OrchestrationV2ThreadShell;
const EMPTY_CHILDREN: ReadonlyArray<Shell> = [];
const EMPTY_BY_PARENT: ReadonlyMap<ThreadId, ReadonlyArray<Shell>> = new Map();

const byCreation = (left: Shell, right: Shell) =>
  DateTime.toEpochMillis(left.createdAt) - DateTime.toEpochMillis(right.createdAt);

// Built once per thread-list change for every row, like upstream's side-chats-by-parent index.
// Environments without sub-agents keep the same empty map, so their rows do no work.
const subagentsByParentAtom = Atom.family((environmentId: EnvironmentId) =>
  Atom.make((get) => {
    let byParent: Map<ThreadId, Shell[]> | undefined;
    for (const thread of get(environmentThreadShells.environmentThreadsAtom(environmentId))) {
      const parentId = thread.lineage.parentThreadId;
      if (thread.lineage.relationshipToParent !== "subagent" || parentId === null) continue;
      if (thread.archivedAt !== null) continue;
      byParent ??= new Map();
      const siblings = byParent.get(parentId);
      if (siblings) siblings.push(thread);
      else byParent.set(parentId, [thread]);
    }
    if (byParent === undefined) return EMPTY_BY_PARENT;
    for (const siblings of byParent.values()) siblings.sort(byCreation);
    return byParent;
  }).pipe(Atom.withLabel(`owo-subagents-by-parent:${environmentId}`)),
);

// Per parent, stable while its own children are unchanged, so one sub-agent's update re-renders
// only its parent's group.
const subagentsOfAtom = Atom.family((key: string) => {
  const [environmentId, threadId] = JSON.parse(key) as [EnvironmentId, ThreadId];
  let previous = EMPTY_CHILDREN;
  return Atom.make((get) => {
    const next = get(subagentsByParentAtom(environmentId)).get(threadId) ?? EMPTY_CHILDREN;
    if (arrayElementsEqual(previous, next)) return previous;
    previous = next;
    return next;
  }).pipe(Atom.withLabel(`owo-subagents-of:${key}`));
});

export function useSubagentsOf(
  environmentId: EnvironmentId,
  threadId: ThreadId,
): ReadonlyArray<Shell> {
  return useAtomValue(subagentsOfAtom(JSON.stringify([environmentId, threadId])));
}
