// owo: hover cards for the sidebar footer's Pull requests, Issues and Usage buttons. Each card
// reads what its page reads, with the page's saved filters, and only while it is open: the shared
// tooltip mounts the card on open and unmounts it on close.
import { providerClients } from "@t3tools/client-runtime/provider-clients";
import type { IssueListInput, PullRequestListInput, ServerProvider } from "@t3tools/contracts";
import { formatCount, formatTokens, formatUsd, makeWindow } from "@t3tools/shared/usageFormat";
import {
  collectLimitAccounts,
  collectLimitPools,
  displayLimitWindows,
} from "@t3tools/shared/usageLimits";
import { useAtomValue } from "@effect/atom-react";
import { useGT, useLocale, useMessages } from "gt-react";
import { useState, type ReactNode } from "react";

import { issueStatePresentation } from "~/components/issue/issuePresentation";
import { readIssueListPreferences } from "~/components/issue/issueListPreferences";
import {
  issueFilterProjects,
  issueListTargets,
  issueProjectKeys,
} from "~/components/issue/issuesSearch.logic";
import {
  pullRequestChecksStatePresentation,
  resolvePullRequestState,
} from "~/components/pullRequest/pullRequestPresentation";
import { readPullRequestListPreferences } from "~/components/pullRequest/pullRequestListPreferences";
import type { PullRequestHostAvailability } from "~/components/pullRequest/pullRequestProjectAssignment.logic";
import {
  usePullRequestQueryFilters,
  usePullRequestScope,
} from "~/components/pullRequest/usePullRequestListView";
import { Skeleton } from "~/components/ui/skeleton";
import { readUsagePagePreferences } from "~/components/usage/usagePagePreferences";
import { PROVIDER_PRESENTATION } from "~/components/usage/usageProviders";
import { WINDOW_OPTIONS } from "~/components/usage/usageShortcuts";
import { cn } from "~/lib/utils";
import { useProjects } from "~/state/entities";
import { useEnvironments } from "~/state/environments";
import { useIssueList } from "~/state/issues";
import { environmentPresentations } from "~/state/presentation";
import { usePullRequestHostList } from "~/state/pullRequests";
import { useUsage } from "~/state/usage";
import {
  newestRows,
  PREVIEW_ROWS,
  previewCount,
  visibleIssueEntries,
} from "./footerPreviews.logic";

/** Swaps a footer button's name tooltip for its hover card. */
export function owoFooterPreviewTooltip(preview: ReactNode) {
  if (preview === undefined || preview === null) return {};
  return {
    label: preview,
    variant: "glass" as const,
    side: "top" as const,
    align: "start" as const,
    className: "max-w-80 text-left whitespace-normal",
  };
}

function PreviewCard(props: {
  readonly kind: string;
  readonly title: string;
  readonly count?: string | undefined;
  readonly children: ReactNode;
}) {
  const gt = useGT();
  return (
    <div
      data-owo-footer-preview={props.kind}
      className="flex w-72 min-w-0 flex-col gap-2 px-1 py-2"
    >
      <div className="flex min-w-0 items-baseline gap-2 text-xs leading-tight font-medium">
        <span className="min-w-0 truncate text-foreground">{props.title}</span>
        {props.count === undefined ? null : (
          <span className="ms-auto shrink-0 text-muted-foreground tabular-nums">{props.count}</span>
        )}
      </div>
      <div className="grid min-w-0 gap-1.5 text-xs text-muted-foreground">{props.children}</div>
      <div className="text-2xs text-muted-foreground/70">{gt("Click to open")}</div>
    </div>
  );
}

function PreviewLoading() {
  return (
    <>
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} className="h-3.5 w-full" />
      ))}
    </>
  );
}

function PreviewNote(props: { readonly children: ReactNode; readonly tone?: "error" }) {
  return (
    <p className={cn("leading-snug", props.tone === "error" && "text-destructive")}>
      {props.children}
    </p>
  );
}

function PreviewRow(props: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly meta: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="mt-px inline-flex shrink-0">{props.icon}</span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate text-foreground">{props.title}</span>
        <span className="flex min-w-0 items-center gap-1 truncate text-2xs">{props.meta}</span>
      </span>
    </div>
  );
}

const PULL_REQUEST_PAGE_SIZE = 99;
const NO_HOST_READS: PullRequestHostAvailability = new Map();

export function OwoPullRequestsPreview() {
  const gt = useGT();
  const m = useMessages();
  const [preferences] = useState(readPullRequestListPreferences);
  const { environmentQueries, scopedProjectId, projectsKnown } = usePullRequestScope(
    preferences,
    NO_HOST_READS,
  );
  const { filters, hasFilters, sentParsed } = usePullRequestQueryFilters(
    preferences,
    (preferences.q ?? "").trim(),
  );
  // Built as the page builds its first page, so the card and the page share one cached read.
  const targets = environmentQueries.map(({ environmentId, projectIds }) => ({
    environmentId,
    input: {
      state: preferences.state,
      involvement: preferences.involvement,
      limit: PULL_REQUEST_PAGE_SIZE,
      ...(scopedProjectId ? { projectId: scopedProjectId } : {}),
      ...(projectIds ? { projectIds } : {}),
      ...(preferences.host ? { host: preferences.host } : {}),
      ...(hasFilters ? { filters } : {}),
      ...(sentParsed.text ? { query: sentParsed.text } : {}),
    } satisfies PullRequestListInput,
  }));
  const list = usePullRequestHostList(targets);
  const entries = list.data?.entries ?? [];
  const rows = newestRows(entries);
  const failed = list.error !== null || (list.data?.errors.length ?? 0) > 0;

  return (
    <PreviewCard
      kind="pull-requests"
      title={gt("Pull requests")}
      count={list.data ? previewCount(entries.length, list.data.truncated) : undefined}
    >
      {list.data === null && (targets.length > 0 || !projectsKnown) ? (
        list.error && !list.isPending ? (
          <PreviewNote tone="error">{gt("Pull requests could not be loaded.")}</PreviewNote>
        ) : (
          <PreviewLoading />
        )
      ) : rows.length === 0 && failed ? (
        <PreviewNote tone="error">{gt("Pull requests could not be loaded.")}</PreviewNote>
      ) : rows.length === 0 ? (
        <PreviewNote>{gt("No pull requests to show.")}</PreviewNote>
      ) : (
        <>
          {rows.map((entry) => {
            const state = resolvePullRequestState(entry, m);
            const checks =
              entry.checksState === undefined
                ? null
                : pullRequestChecksStatePresentation(entry.checksState, m);
            return (
              <PreviewRow
                key={`${entry.environmentId} ${entry.host} ${entry.repository} ${entry.number}`}
                icon={
                  <state.Icon
                    role="img"
                    aria-label={state.label}
                    className={cn("size-3.5", state.toneClassName)}
                  />
                }
                title={entry.title}
                meta={
                  <>
                    <span className="truncate">{entry.repository}</span>
                    <span className="shrink-0 tabular-nums">#{entry.number}</span>
                    {checks ? (
                      <checks.Icon
                        role="img"
                        aria-label={checks.label}
                        className={cn("ms-auto size-3 shrink-0", checks.toneClassName)}
                      />
                    ) : null}
                  </>
                }
              />
            );
          })}
          {entries.length > PREVIEW_ROWS ? (
            <PreviewNote>
              {gt("{count} more", {
                count: previewCount(entries.length - PREVIEW_ROWS, list.data?.truncated === true),
              })}
            </PreviewNote>
          ) : null}
        </>
      )}
    </PreviewCard>
  );
}

const ISSUE_PAGE_SIZE = 50;

export function OwoIssuesPreview() {
  const gt = useGT();
  const [preferences] = useState(readIssueListPreferences);
  const { environments } = useEnvironments();
  const projects = useProjects();
  const capableEnvironmentIds = environments.flatMap((environment) =>
    environment.serverConfig?.environment.capabilities.issues === true
      ? [environment.environmentId]
      : [],
  );
  const filterProjects = issueFilterProjects(
    projects.filter((project) => capableEnvironmentIds.includes(project.environmentId)),
    new Map(environments.map((environment) => [environment.environmentId, environment.label])),
  );
  const hiddenProjects = issueProjectKeys(preferences.hideProjects);
  const listInput: IssueListInput = {
    state: preferences.status,
    involvement: preferences.who,
    limit: ISSUE_PAGE_SIZE,
    ...(preferences.host ? { host: preferences.host } : {}),
    ...(preferences.q ? { query: preferences.q } : {}),
    ...(preferences.label?.length ? { labels: preferences.label } : {}),
    ...(preferences.assignee ? { assignee: preferences.assignee } : {}),
    ...(preferences.order ? { sort: preferences.order } : {}),
  };
  const everyProjectHidden =
    filterProjects.length > 0 &&
    filterProjects.every((project) =>
      hiddenProjects.has(JSON.stringify([project.environmentId, project.id])),
    );
  const targets = everyProjectHidden
    ? []
    : issueListTargets(capableEnvironmentIds, filterProjects, preferences.hideProjects, listInput);
  const list = useIssueList(targets);
  const entries = visibleIssueEntries(list.answers, hiddenProjects);
  const rows = newestRows(entries, preferences.order === "created" ? "createdAt" : "updatedAt");
  const more = list.answers.some(([, answer]) => Object.keys(answer.nextCursors).length > 0);
  const answered = list.answers.length > 0;
  const failed = list.error !== null || list.answers.some(([, answer]) => answer.errors.length > 0);

  return (
    <PreviewCard
      kind="issues"
      title={gt("Issues", { $context: "sidebar link to the list of issues" })}
      count={answered ? previewCount(entries.length, more) : undefined}
    >
      {!answered && targets.length > 0 ? (
        list.error && !list.isPending ? (
          <PreviewNote tone="error">{gt("Issues could not be loaded.")}</PreviewNote>
        ) : (
          <PreviewLoading />
        )
      ) : rows.length === 0 && failed ? (
        <PreviewNote tone="error">{gt("Issues could not be loaded.")}</PreviewNote>
      ) : rows.length === 0 ? (
        <PreviewNote>{gt("No issues to show.")}</PreviewNote>
      ) : (
        <>
          {rows.map((entry) => {
            const state = issueStatePresentation(entry.state);
            return (
              <PreviewRow
                key={`${entry.tracker} ${entry.host} ${entry.scope} ${entry.key}`}
                icon={
                  <state.Icon
                    role="img"
                    aria-label={state.label}
                    className={cn("size-3.5", state.toneClassName)}
                  />
                }
                title={entry.title}
                meta={
                  <>
                    <span className="truncate">{entry.projectTitle}</span>
                    <span className="shrink-0 tabular-nums">{entry.displayKey}</span>
                  </>
                }
              />
            );
          })}
          {entries.length > PREVIEW_ROWS ? (
            <PreviewNote>
              {gt("{count} more", { count: previewCount(entries.length - PREVIEW_ROWS, more) })}
            </PreviewNote>
          ) : null}
        </>
      )}
    </PreviewCard>
  );
}

const MAX_LIMIT_ROWS = 3;

export function OwoUsagePreview() {
  const gt = useGT();
  const m = useMessages();
  const locale = useLocale();
  // Held in state: useUsage compares its window and hidden providers by identity.
  const [view] = useState(() => {
    const preferences = readUsagePagePreferences();
    return {
      windowDays: preferences.windowDays,
      window: makeWindow(
        preferences.windowDays,
        undefined,
        preferences.windowDays === 1 ? "hour" : "day",
      ),
      hiddenProviders: new Set(preferences.hiddenProviders),
      now: Date.now(),
    };
  });
  const usage = useUsage(view.window, null, view.hiddenProviders);
  const presentations = useAtomValue(environmentPresentations.presentationsWithProvidersAtom);
  const hiddenDrivers = new Set(
    [...view.hiddenProviders].map((provider) => PROVIDER_PRESENTATION[provider].driverKind),
  );
  const limits = collectLimitPools(collectLimitAccounts(presentations), view.now)
    .filter((pool) => !hiddenDrivers.has(pool.driver))
    .flatMap((pool) => {
      const tightest = displayLimitWindows(pool).toSorted(
        (left, right) => left.remainingPercent - right.remainingPercent,
      )[0];
      return tightest ? [{ driver: pool.driver, window: tightest }] : [];
    })
    .slice(0, MAX_LIMIT_ROWS);
  const windowOption = WINDOW_OPTIONS.find((option) => option.days === view.windowDays);
  const answered = usage.environments.some((environment) => environment.summary !== null);
  const merged = usage.shown?.merged ?? usage.merged;

  return (
    <PreviewCard
      kind="usage"
      title={gt("Usage")}
      count={windowOption ? m(windowOption.label) : undefined}
    >
      {usage.environments.length === 0 ? (
        <PreviewNote>{gt("Connect an environment to see usage.")}</PreviewNote>
      ) : usage.shown === null ? (
        <PreviewLoading />
      ) : answered ? (
        <div className="grid grid-cols-3 gap-2">
          <UsageFigure label={gt("API estimate")} value={formatUsd(merged.costUsd, locale)} />
          <UsageFigure label={gt("Tokens")} value={formatTokens(merged.totalTokens)} />
          <UsageFigure label={gt("Sessions")} value={formatCount(merged.sessions, locale)} />
        </div>
      ) : (
        <PreviewNote>{gt("Usage isn't available here.")}</PreviewNote>
      )}
      {limits.length > 0 ? (
        <div className="grid gap-1 border-t border-border/50 pt-1.5">
          {limits.map(({ driver, window }) => (
            <LimitRow
              key={`${driver} ${window.id}`}
              driver={driver}
              label={window.label}
              remaining={window.remainingPercent}
            />
          ))}
        </div>
      ) : null}
    </PreviewCard>
  );
}

function UsageFigure(props: { readonly label: string; readonly value: string }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <span className="truncate text-sm font-semibold text-foreground tabular-nums">
        {props.value}
      </span>
      <span className="truncate text-2xs">{props.label}</span>
    </div>
  );
}

function LimitRow(props: {
  readonly driver: ServerProvider["driver"];
  readonly label: string;
  readonly remaining: number;
}) {
  const gt = useGT();
  const remaining = Math.round(props.remaining);
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_3rem_auto] items-center gap-2">
      <span className="truncate">
        {providerClients.get(props.driver)?.label ?? props.driver}
        <span className="text-muted-foreground/70"> · {props.label}</span>
      </span>
      <span aria-hidden className="relative h-1 overflow-hidden rounded-full bg-muted">
        <span
          className={cn(
            "absolute inset-y-0 left-0 rounded-full",
            remaining <= 10 ? "bg-destructive" : remaining <= 30 ? "bg-warning" : "bg-primary",
          )}
          style={{ width: `${remaining}%` }}
        />
      </span>
      <span className="shrink-0 text-foreground tabular-nums">
        {gt("{remaining}% left", { remaining })}
      </span>
    </div>
  );
}
