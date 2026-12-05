// owo: the bots rail, a condensed strip on the chat's left edge mirroring the side panel on its
// right. Each tile opens its bot's thread; hovering shows what the bot is doing.
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { PlusIcon } from "lucide-react";
import { useState, type ComponentProps, type MouseEvent } from "react";

import { contextMenuSourceOf } from "../../contextMenuSource";
import { resolveSidebarThreadStatus } from "../../components/Sidebar.logic";
import { ThreadHoverCard, ThreadHoverCardTrigger } from "../../components/ThreadHoverCard";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { useThreadRouteRef } from "../../hooks/useThreadRouteTarget";
import { readLocalApi } from "../../localApi";
import { useThreadShell, useThreadVisibleTurnItems } from "../../state/entities";
import { buildThreadRouteParams } from "../../threadRoutes";
import { OwoBotDialog } from "./BotDialog";
import {
  botActivity,
  botIconText,
  latestMessageText,
  type BotActivity,
  type OwoBot,
} from "./botRoster";
import { removeOwoBot, useOwoBots, useOwoBotsRailVisible } from "./botStore";
import "./bots.css";

type RailDialog = { readonly kind: "create" } | { readonly kind: "edit"; readonly bot: OwoBot };

export function OwoBotsRail(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId | null;
}) {
  if (!useOwoBotsRailVisible()) return null;
  return <BotsRail {...props} />;
}

function BotsRail(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId | null;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const bots = useOwoBots();
  const routeRef = useThreadRouteRef();
  const [dialog, setDialog] = useState<RailDialog | null>(null);

  const open = (bot: OwoBot) => {
    if (bot.threadId === null) return;
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(bot.environmentId, bot.threadId)),
    });
  };

  const showMenu = async (event: MouseEvent, bot: OwoBot) => {
    event.preventDefault();
    const api = readLocalApi();
    if (!api) return;
    const action = await api.contextMenu.show(
      [
        { id: "edit", label: gt("Edit…") },
        { id: "remove", label: gt("Remove from rail"), destructive: true },
      ],
      { x: event.clientX, y: event.clientY },
      contextMenuSourceOf(event),
    );
    if (action === "edit") setDialog({ kind: "edit", bot });
    else if (action === "remove") removeOwoBot(bot.id);
  };

  return (
    <nav data-owo-bots-rail="" aria-label={gt("Bots")}>
      <ul data-owo-bots-list="">
        {bots.map((bot) => (
          <li key={bot.id}>
            <ThreadHoverCardTrigger
              card={<BotPeek bot={bot} />}
              render={
                <BotTileButton
                  bot={bot}
                  aria-label={bot.name}
                  aria-current={
                    routeRef !== null &&
                    routeRef.environmentId === bot.environmentId &&
                    routeRef.threadId === bot.threadId
                      ? "page"
                      : undefined
                  }
                  onClick={() => open(bot)}
                  onContextMenu={(event) => void showMenu(event, bot)}
                />
              }
            >
              {botIconText(bot)}
            </ThreadHoverCardTrigger>
          </li>
        ))}
      </ul>
      <SharedTooltipTrigger
        label={gt("New bot")}
        side="right"
        render={
          <button
            type="button"
            data-owo-bot-add=""
            aria-label={gt("New bot")}
            onClick={() => setDialog({ kind: "create" })}
          />
        }
      >
        <PlusIcon aria-hidden className="size-4" />
      </SharedTooltipTrigger>
      {dialog ? (
        <OwoBotDialog
          bot={dialog.kind === "edit" ? dialog.bot : undefined}
          defaultProject={{ environmentId: props.environmentId, projectId: props.projectId }}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </nav>
  );
}

/** A tile shows what its bot is doing (bots.css animates by data-owo-bot-activity). */
function BotTileButton({
  bot,
  children,
  ...props
}: ComponentProps<"button"> & { readonly bot: OwoBot }) {
  const threadRef = bot.threadId === null ? null : scopeThreadRef(bot.environmentId, bot.threadId);
  const shell = useThreadShell(threadRef);
  const activity = shell === null ? "idle" : botActivity(resolveSidebarThreadStatus(shell));
  return (
    <button type="button" data-owo-bot-tile="" data-owo-bot-activity={activity} {...props}>
      {/* The working sweep: a ring (outer) around a turning gradient (inner), bots.css. */}
      <span data-owo-bot-sweep="" aria-hidden>
        <span />
      </span>
      {children}
    </button>
  );
}

const PEEK_MESSAGE_CHARS = 280;

/**
 * Mounted only while its hover card is open. Shells carry no message text, so the card reads the
 * thread's detail, which closes again with the card.
 */
function BotPeek(props: { readonly bot: OwoBot }) {
  const gt = useGT();
  const { bot } = props;
  const threadRef = bot.threadId === null ? null : scopeThreadRef(bot.environmentId, bot.threadId);
  const shell = useThreadShell(threadRef);
  const message = latestMessageText(useThreadVisibleTurnItems(threadRef));
  const activityLabel: Record<BotActivity, string> = {
    running: gt("Working"),
    "needs-you": gt("Waiting for input"),
    failed: gt("Failed"),
    idle: gt("Idle"),
  };
  if (shell === null) {
    return (
      <ThreadHoverCard title={bot.name}>
        <div>{gt("Its thread isn't available right now.")}</div>
      </ThreadHoverCard>
    );
  }
  const activity = botActivity(resolveSidebarThreadStatus(shell));
  const excerpt =
    message.length > PEEK_MESSAGE_CHARS ? `${message.slice(0, PEEK_MESSAGE_CHARS)}…` : message;
  return (
    <ThreadHoverCard title={bot.name}>
      <div data-owo-bot-peek-status={activity}>
        <span aria-hidden data-owo-bot-dot="" />
        {activityLabel[activity]}
      </div>
      {excerpt ? <div data-owo-bot-peek-message="">{excerpt}</div> : null}
    </ThreadHoverCard>
  );
}
