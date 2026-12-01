// owo: a thread's sub-agents, nested under its sidebar row like a Dia tab group.
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, OrchestrationV2ThreadShell, ThreadId } from "@t3tools/contracts";
import { formatSubagentDisplayTitle } from "@t3tools/client-runtime/state/subagent-display";
import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { CheckIcon, ChevronRightIcon, CircleAlertIcon, CircleDotIcon } from "lucide-react";
import { useEffect, type MouseEvent } from "react";

import { Spinner } from "../../components/ui/spinner";
import { useThreadRouteTarget } from "../../hooks/useThreadRouteTarget";
import { openSideThread } from "../../lib/sideChatPane";
import { selectThreadRightPanelState, useRightPanelStore } from "../../rightPanelStore";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { threadFamilies } from "../../state/threads";
import { buildThreadRouteParams } from "../../threadRoutes";
import { setSubagentGroupOpen, useSubagentGroupChoice } from "./groupState";
import { useSubagentsOf } from "./subagentIndex";
import { subagentState, type SubagentState } from "./subagentState";

type Shell = OrchestrationV2ThreadShell;
export function OwoSubagentGroup(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  /** The parent is open, or stands in for one of its open sub-agents. */
  readonly parentActive: boolean;
}) {
  const { environmentId, threadId, parentActive } = props;
  const subagents = useSubagentsOf(environmentId, threadId);
  // The shell leaves finished sub-agents out; read the open thread's whole family so its group
  // shows them too. Other rows show only what is running, which the shell always carries.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- holds the open parent's family in the thread family registry while it is open
  useEffect(() => {
    if (!parentActive) return;
    return threadFamilies.mount(appAtomRegistry, environmentId, threadId);
  }, [environmentId, threadId, parentActive]);
  if (subagents.length === 0) return null;
  return <SubagentList {...props} subagents={subagents} />;
}

function SubagentList(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly parentActive: boolean;
  readonly subagents: ReadonlyArray<Shell>;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const parentRef = scopeThreadRef(props.environmentId, props.threadId);
  const groupKey = scopedThreadKey(parentRef);
  const choice = useSubagentGroupChoice(groupKey);
  const routeTarget = useThreadRouteTarget();
  const routeThreadId =
    routeTarget?.kind === "server" && routeTarget.threadRef.environmentId === props.environmentId
      ? routeTarget.threadRef.threadId
      : null;
  // A sub-agent shows either as the route or as the active tab of its open parent's right panel.
  const panelThreadId = useRightPanelStore((state) => {
    const panel = selectThreadRightPanelState(state.byThreadKey, parentRef);
    const surfaceId = panel.isOpen ? panel.activeSurfaceId : null;
    return surfaceId?.startsWith("thread:") ? surfaceId.slice("thread:".length) : null;
  });
  const openThreadId = routeThreadId === props.threadId ? panelThreadId : routeThreadId;

  const states = props.subagents.map(subagentState);
  const working = states.filter((state) => state === "working").length;
  const needsYou = states.filter((state) => state === "needs-you").length;
  const open =
    choice === undefined ? props.parentActive || working + needsYou > 0 : choice === "open";

  const summary = [
    props.subagents.length === 1
      ? gt("1 agent")
      : gt("{count} agents", { count: props.subagents.length }),
    working > 0 ? gt("{count} working", { count: working }) : null,
    needsYou > 0 ? gt("{count} need you", { count: needsYou }) : null,
  ]
    .filter((part) => part !== null)
    .join(" · ");

  const openSubagent = (event: MouseEvent, threadId: ThreadId) => {
    openSideThread({
      threadRef: scopeThreadRef(props.environmentId, threadId),
      panelRef: parentRef,
      intent: event.metaKey || event.ctrlKey ? "alternate" : "primary",
      navigate: (threadRef) =>
        void navigate({
          to: "/$environmentId/$threadId",
          params: buildThreadRouteParams(threadRef),
        }),
    });
  };

  return (
    // Keep pointer presses here from starting a drag of the parent row.
    <div
      data-owo-subagent-group=""
      data-open={open ? "true" : "false"}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        data-owo-subagent-toggle=""
        aria-expanded={open}
        onClick={() => setSubagentGroupOpen(groupKey, !open)}
      >
        <ChevronRightIcon aria-hidden className="size-3 shrink-0" />
        <span className="truncate">{summary}</span>
      </button>
      {open ? (
        <ul data-owo-subagent-list="">
          {props.subagents.map((subagent, index) => (
            <li key={subagent.id}>
              <button
                type="button"
                data-owo-subagent=""
                data-state={states[index]}
                aria-current={subagent.id === openThreadId ? "page" : undefined}
                onClick={(event) => openSubagent(event, subagent.id)}
              >
                <SubagentStateIcon state={states[index] ?? "done"} />
                <span className="truncate">
                  {formatSubagentDisplayTitle(subagent.title) || gt("Sub-agent")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function SubagentStateIcon(props: { readonly state: SubagentState }) {
  switch (props.state) {
    case "working":
      return <Spinner aria-hidden className="size-3 shrink-0" />;
    case "needs-you":
      return <CircleDotIcon aria-hidden className="size-3 shrink-0" />;
    case "failed":
      return <CircleAlertIcon aria-hidden className="size-3 shrink-0" />;
    case "stopped":
    case "done":
      return <CheckIcon aria-hidden className="size-3 shrink-0" />;
  }
}
