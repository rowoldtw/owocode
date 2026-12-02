import type { EnvironmentId, IssueListResult } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { newestRows, previewCount, visibleIssueEntries } from "./footerPreviews.logic";

const row = (id: string, updatedAt: string, createdAt = "2026-01-01T00:00:00Z") => ({
  id,
  updatedAt,
  createdAt,
});

describe("newestRows", () => {
  it("keeps the five most recently updated rows, newest first", () => {
    const rows = ["03", "01", "06", "02", "05", "04"].map((day) =>
      row(day, `2026-01-${day}T00:00:00Z`),
    );
    expect(newestRows(rows).map(({ id }) => id)).toEqual(["06", "05", "04", "03", "02"]);
  });

  it("orders by creation when asked", () => {
    const rows = [
      row("old", "2026-02-01T00:00:00Z", "2026-01-01T00:00:00Z"),
      row("new", "2026-01-15T00:00:00Z", "2026-01-10T00:00:00Z"),
    ];
    expect(newestRows(rows, "createdAt").map(({ id }) => id)).toEqual(["new", "old"]);
  });
});

describe("previewCount", () => {
  it("marks a count the server cut short", () => {
    expect(previewCount(99, true)).toBe("99+");
    expect(previewCount(4, false)).toBe("4");
  });
});

describe("visibleIssueEntries", () => {
  it("leaves out issues from hidden projects", () => {
    const environmentId = "env-1" as EnvironmentId;
    const entry = (projectId: string) =>
      ({ projectId, key: projectId }) as unknown as IssueListResult["entries"][number];
    const answer = { entries: [entry("shown"), entry("hidden")] } as unknown as IssueListResult;
    const hidden = new Set([JSON.stringify([environmentId, "hidden"])]);
    expect(
      visibleIssueEntries([[environmentId, answer]], hidden).map(({ projectId }) => projectId),
    ).toEqual(["shown"]);
  });
});
