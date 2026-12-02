// owo: a thread's sub-agents as condensed thread cards, indented under its sidebar row. The row
// and its sub-agents share one soft background, like a Dia tab group (owo.css). Finished ones
// settle into the group's own Settled shelf, since sub-agents never reach upstream's.
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
  type AtomCommandResult,
} from "@t3tools/client-runtime/state/runtime";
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
import { T, useGT } from "gt-react";
import {
  CheckIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  CircleDotIcon,
  CircleSlashIcon,
  Undo2Icon,
} from "lucide-react";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";

import { AgentElapsed } from "../../components/chat/AgentElapsed";
import { ThreadHoverCard, ThreadHoverCardTrigger } from "../../components/ThreadHoverCard";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { Spinner } from "../../components/ui/spinner";
import { stackedThreadToast, toastManager } from "../../components/ui/toast";
import { useThreadActions } from "../../hooks/useThreadActions";
import { useThreadRouteTarget } from "../../hooks/useThreadRouteTarget";
import { m } from "../../i18n/messages";
import { openSideThread } from "../../lib/sideChatPane";
import { selectThreadRightPanelState, useRightPanelStore } from "../../rightPanelStore";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { useServerConfigs } from "../../state/entities";
import { threadFamilies } from "../../state/threads";
import { buildThreadRouteParams } from "../../threadRoutes";
import { SubagentGlide } from "./SubagentGlide";
import { useSubagentsOf } from "./subagentIndex";
import { canSettleSubagent, glideTargetKey, splitSettledSubagents } from "./subagentShelf";
import { subagentState, type SubagentState } from "./subagentState";
import "./subagents.css";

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
  return <SubagentCards {...props} subagents={subagents} />;
}

function SubagentCards(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly parentActive: boolean;
  readonly subagents: ReadonlyArray<Shell>;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const { settleThread, unsettleThread } = useThreadActions();
  const settlementSupported = useServerConfigs().has(props.environmentId);
  const [shelfExpanded, setShelfExpanded] = useState(false);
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
  const { active, settled, shown } = splitSettledSubagents(props.subagents, {
    openThreadId: openSubagentId,
    shelfExpanded,
  });
  const glideKey = glideTargetKey({ parentActive: props.parentActive, openSubagentId });

  const navigateToThread = (threadRef: ScopedThreadRef) =>
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(threadRef),
    });

  const openSubagent = (event: MouseEvent, threadId: ThreadId) => {
    openSideThread({
      threadRef: scopeThreadRef(props.environmentId, threadId),
      panelRef: parentRef,
      intent: event.metaKey || event.ctrlKey ? "alternate" : "primary",
      navigate: navigateToThread,
    });
  };

  const reportFailure = (result: AtomCommandResult<unknown, unknown>, title: string): boolean => {
    if (result._tag !== "Failure") return false;
    if (!isAtomCommandInterrupted(result)) {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title,
          description:
            thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt("An error occurred."),
        }),
      );
    }
    return true;
  };

  const settle = (event: MouseEvent, threadId: ThreadId) => {
    event.stopPropagation();
    const wasRoute = threadId === routeThreadId;
    void (async () => {
      const result = await settleThread(scopeThreadRef(props.environmentId, threadId));
      if (reportFailure(result, gt("Failed to settle thread"))) return;
      // Like a settled thread leaving the list: a settled sub-agent's page gives way to its parent.
      if (wasRoute) navigateToThread(parentRef);
    })();
  };

  const unsettle = (event: MouseEvent, threadId: ThreadId) => {
    event.stopPropagation();
    void (async () => {
      const result = await unsettleThread(scopeThreadRef(props.environmentId, threadId));
      reportFailure(result, gt("Failed to un-settle thread"));
    })();
  };

  const stateLabel: Record<SubagentState, string> = {
    working: gt("Working"),
    "needs-you": gt("Needs you"),
    failed: gt("Failed"),
    stopped: gt("Stopped"),
    done: gt("Done"),
  };

  const renderRow = (subagent: Shell, isSettled: boolean) => {
    const state = subagentState(subagent);
    const title = formatSubagentDisplayTitle(subagent.title) || gt("Sub-agent");
    const status = (
      <>
        <SubagentStateIcon state={state} />
        <span>{stateLabel[state]}</span>
        <SubagentElapsed subagent={subagent} state={state} />
      </>
    );
    const action = !settlementSupported ? null : isSettled ? (
      <SharedTooltipTrigger
        side="right"
        render={
          <button
            type="button"
            data-owo-subagent-action=""
            aria-label={gt("Un-settle thread")}
            onClick={(event) => unsettle(event, subagent.id)}
          />
        }
        label={<T>Un-settle thread</T>}
      >
        <Undo2Icon aria-hidden className="size-3.5" />
      </SharedTooltipTrigger>
    ) : canSettleSubagent(state) ? (
      <SharedTooltipTrigger
        side="right"
        render={
          <button
            type="button"
            data-owo-subagent-action=""
            aria-label={gt("Settle thread")}
            onClick={(event) => settle(event, subagent.id)}
          />
        }
        label={<T>Settle thread</T>}
      >
        <CheckIcon aria-hidden className="size-3" />
      </SharedTooltipTrigger>
    ) : null;
    return (
      <li key={subagent.id} data-owo-subagent-item="">
        <ThreadHoverCardTrigger
          card={<SubagentPeek subagent={subagent} title={title} status={status} />}
          render={
            <button
              type="button"
              data-owo-subagent=""
              data-owo-subagent-id={subagent.id}
              data-state={state}
              aria-current={subagent.id === openThreadId ? "page" : undefined}
              onClick={(event) => openSubagent(event, subagent.id)}
            />
          }
        >
          <span data-owo-subagent-title="">{title}</span>
          <span data-owo-subagent-meta="">{status}</span>
        </ThreadHoverCardTrigger>
        {action}
      </li>
    );
  };

  return (
    <ul
      data-owo-subagent-group=""
      aria-label={gt("Sub-agents")}
      // Keep presses here from starting a drag of the parent row.
      onPointerDown={(event) => event.stopPropagation()}
    >
      {active.map((subagent) => renderRow(subagent, false))}
      {settled.length > 0 ? (
        <li>
          <button
            type="button"
            data-owo-subagent-shelf=""
            aria-expanded={shelfExpanded}
            onClick={() => setShelfExpanded((expanded) => !expanded)}
          >
            <ChevronRightIcon aria-hidden className="size-3" />
            <span>{gt("Settled ({count})", { count: settled.length })}</span>
          </button>
        </li>
      ) : null}
      {shown.map((subagent) => renderRow(subagent, true))}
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
