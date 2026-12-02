import type { EnvironmentId, IssueListEntry, IssueListResult } from "@t3tools/contracts";

export const PREVIEW_ROWS = 5;

/** The newest rows first, cut to what a hover card has room for. */
export function newestRows<Row extends { readonly updatedAt: string; readonly createdAt: string }>(
  rows: ReadonlyArray<Row>,
  by: "updatedAt" | "createdAt" = "updatedAt",
  limit = PREVIEW_ROWS,
): ReadonlyArray<Row> {
  return rows
    .toSorted((left, right) => Date.parse(right[by]) - Date.parse(left[by]))
    .slice(0, limit);
}

export function previewCount(count: number, more: boolean): string {
  return more ? `${count}+` : String(count);
}

/** Issues the page would show: a server older than `excludeProjectIds` still sends hidden ones. */
export function visibleIssueEntries(
  answers: ReadonlyArray<readonly [EnvironmentId, IssueListResult]>,
  hiddenProjects: ReadonlySet<string>,
): ReadonlyArray<IssueListEntry> {
  return answers.flatMap(([environmentId, answer]) =>
    answer.entries.filter(
      (entry) => !hiddenProjects.has(JSON.stringify([environmentId, entry.projectId])),
    ),
  );
}
