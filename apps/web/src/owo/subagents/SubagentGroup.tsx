// owo: a thread's sub-agents as condensed thread cards, indented under its sidebar row. The row
// and its sub-agents share one soft background, like a Dia tab group (owo.css).
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { resolveSideThreadOpenTarget } from "@t3tools/client-runtime/side-thread";
import type { RuntimeSubagentStatus } from "@t3tools/client-runtime/state/subagentRuntime";
import { formatSubagentDisplayTitle } from "@t3tools/client-runtime/state/subagent-display";
import type {
  EnvironmentId,
  OrchestrationV2ThreadShell,
  ScopedThreadRef,
  ThreadId,
} from "@t3tools/contracts";
import { formatModelSlugName } from "@t3tools/shared/model";
import { useNavigate } from "@tanstack/react-router";
import * as DateTime from "effect/DateTime";
import { useGT } from "gt-react";
import { CheckIcon, CircleAlertIcon, CircleDotIcon, CircleSlashIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, type MouseEvent, type ReactNode } from "react";

import { AgentElapsed } from "../../components/chat/AgentElapsed";
import { ThreadHoverCard, ThreadHoverCardTrigger } from "../../components/ThreadHoverCard";
import { Spinner } from "../../components/ui/spinner";
import { useThreadRouteTarget } from "../../hooks/useThreadRouteTarget";
import { getClientSettings } from "../../hooks/useSettings";
import { openSideThread } from "../../lib/sideChatPane";
import { selectThreadRightPanelState, useRightPanelStore } from "../../rightPanelStore";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { threadFamilies } from "../../state/threads";
import { buildThreadRouteParams } from "../../threadRoutes";
import { revealOwoSidePanel } from "../tuckedPanels";
import { SubagentGlide } from "./SubagentGlide";
import { useSubagentsOf } from "./subagentIndex";
import { glideTargetKey } from "./glideTarget";
import { subagentState, type SubagentState } from "./subagentState";
import { whenSeen } from "./whenSeen";
import "./subagents.css";

type Shell = OrchestrationV2ThreadShell;

export function OwoSubagentGroup(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  /** The parent is open, or stands in for one of its open sub-agents. */
  readonly parentActive: boolean;
}) {
  const { environmentId, threadId } = props;
  const subagents = useSubagentsOf(environmentId, threadId);
  const probeRef = useRef<HTMLSpanElement | null>(null);
  // The shell leaves finished sub-agents out; read each row's family (one cached request per
  // shell generation) so every group lists them, not only the open thread's. A row far down a
  // long list asks once it nears view, and keeps its family from then on.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- holds this row's family in the thread family registry once the row has neared view
  useEffect(() => {
    const probe = probeRef.current;
    if (probe === null) return;
    let release: (() => void) | null = null;
    const giveUp = whenSeen(probe, () => {
      release = threadFamilies.mount(appAtomRegistry, environmentId, threadId);
    });
    return () => {
      giveUp();
      release?.();
    };
  }, [environmentId, threadId]);
  return (
    <>
      <span ref={probeRef} data-owo-subagent-probe="" aria-hidden />
      {subagents.length === 0 ? null : <SubagentCards {...props} subagents={subagents} />}
    </>
  );
}

function SubagentCards(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly parentActive: boolean;
  readonly subagents: ReadonlyArray<Shell>;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const parentRef = scopeThreadRef(props.environmentId, props.threadId);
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
  const openSubagentId =
    props.subagents.find((subagent) => subagent.id === openThreadId)?.id ?? null;
  const glideKey = glideTargetKey({ parentActive: props.parentActive, openSubagentId });

  // Picking the parent's own row while one of its sub-agents shows beside it goes back to just
  // the parent: the side panel closes.
  const groupRef = useRef<HTMLUListElement | null>(null);
  const closeSubagentPanel = useEffectEvent(() => {
    if (
      panelThreadId === null ||
      !props.subagents.some((subagent) => subagent.id === panelThreadId)
    )
      return;
    useRightPanelStore.getState().close(parentRef);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- listens for clicks on the parent row, which upstream's sidebar renders outside this component
  useEffect(() => {
    const item = groupRef.current?.parentElement;
    if (!item) return;
    const onClick = (event: globalThis.MouseEvent) => {
      if (!(event.target instanceof Element) || groupRef.current?.contains(event.target)) return;
      if (event.target.closest("[data-sidebar-row]")) closeSubagentPanel();
    };
    item.addEventListener("click", onClick);
    return () => item.removeEventListener("click", onClick);
  }, []);

  const goTo = (threadRef: ScopedThreadRef) =>
    navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(threadRef) });
  const openSubagent = async (event: MouseEvent, threadId: ThreadId) => {
    const intent = event.metaKey || event.ctrlKey ? "alternate" : "primary";
    const besideParent =
      resolveSideThreadOpenTarget({
        preference: getClientSettings().sideThreadOpenTarget,
        intent,
        panelAvailable: true,
      }) === "panel";
    // Beside its parent means on the parent's page. Go there first: opening the panel before
    // leaving flashed it open on the page being left.
    if (besideParent && !props.parentActive) await goTo(parentRef);
    const target = openSideThread({
      threadRef: scopeThreadRef(props.environmentId, threadId),
      panelRef: parentRef,
      intent,
      navigate: (threadRef) => void goTo(threadRef),
    });
    if (target === "panel") revealOwoSidePanel();
  };

  const stateLabel: Record<SubagentState, string> = {
    working: gt("Working"),
    "needs-you": gt("Needs you"),
    failed: gt("Failed"),
    stopped: gt("Stopped"),
    done: gt("Done"),
  };

  return (
    <ul
      ref={groupRef}
      data-owo-subagent-group=""
      aria-label={gt("Sub-agents")}
      // Keep presses here from starting a drag of the parent row.
      onPointerDown={(event) => event.stopPropagation()}
    >
      {props.subagents.map((subagent) => {
        const state = subagentState(subagent);
        const title = formatSubagentDisplayTitle(subagent.title) || gt("Sub-agent");
        const status = (
          <>
            <SubagentStateIcon state={state} />
            <span>{stateLabel[state]}</span>
            <SubagentElapsed subagent={subagent} state={state} />
          </>
        );
        return (
          <li key={subagent.id}>
            <ThreadHoverCardTrigger
              card={<SubagentPeek subagent={subagent} title={title} status={status} />}
              render={
                <button
                  type="button"
                  data-owo-subagent=""
                  data-owo-subagent-id={subagent.id}
                  data-state={state}
                  aria-current={subagent.id === openThreadId ? "page" : undefined}
                  onClick={(event) => void openSubagent(event, subagent.id)}
                />
              }
            >
              <span data-owo-subagent-title="">{title}</span>
              <span data-owo-subagent-meta="">{status}</span>
            </ThreadHoverCardTrigger>
          </li>
        );
      })}
      {glideKey === null ? null : <SubagentGlide targetKey={glideKey} />}
    </ul>
  );
}

const PEEK_MESSAGE_CHARS = 280;

/** What a sub-agent is up to, on hover: its status, model and latest message or error. */
function SubagentPeek(props: {
  readonly subagent: Shell;
  readonly title: string;
  readonly status: ReactNode;
}) {
  const gt = useGT();
  const { subagent } = props;
  const message = subagent.latestVisibleMessage?.text.trim() ?? "";
  const excerpt =
    message.length > PEEK_MESSAGE_CHARS ? `${message.slice(0, PEEK_MESSAGE_CHARS)}…` : message;
  return (
    <ThreadHoverCard
      title={props.title}
      footer={
        <div data-owo-subagent-peek-hint="">
          {gt("Click to open beside · ⌘-click to open here")}
        </div>
      }
    >
      <div data-owo-subagent-peek-status="">{props.status}</div>
      <div>{formatModelSlugName(subagent.modelSelection.model)}</div>
      {subagent.lastError ? (
        <div data-owo-subagent-peek-error="">{subagent.lastError}</div>
      ) : excerpt ? (
        <div data-owo-subagent-peek-message="">{excerpt}</div>
      ) : null}
    </ThreadHoverCard>
  );
}

const ELAPSED_STATUS: Record<SubagentState, RuntimeSubagentStatus> = {
  working: "running",
  "needs-you": "waiting",
  failed: "failed",
  stopped: "cancelled",
  done: "completed",
};

function SubagentElapsed(props: { readonly subagent: Shell; readonly state: SubagentState }) {
  const { latestRunStartedAt, latestRunCompletedAt } = props.subagent;
  if (latestRunStartedAt == null) return null;
  return (
    <>
      <span aria-hidden>·</span>
      <AgentElapsed
        compact
        agent={{
          status: ELAPSED_STATUS[props.state],
          startedAt: DateTime.formatIso(latestRunStartedAt),
          completedAt:
            latestRunCompletedAt == null ? null : DateTime.formatIso(latestRunCompletedAt),
        }}
      />
    </>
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
      return <CircleSlashIcon aria-hidden className="size-3 shrink-0" />;
    case "done":
      return <CheckIcon aria-hidden className="size-3 shrink-0" />;
  }
}
