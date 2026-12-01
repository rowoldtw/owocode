import { describe, expect, it } from "vite-plus/test";

import { subagentState } from "./subagentState";

type Input = Parameters<typeof subagentState>[0];
const shell = (overrides: Partial<Input>): Input => ({
  status: "idle",
  pendingRuntimeRequest: null,
  activityRunStatus: null,
  ...overrides,
});

describe("subagentState", () => {
  it.each([
    ["queued", "working"],
    ["running", "working"],
    ["waiting", "working"],
    ["completed", "done"],
    ["failed", "failed"],
    ["interrupted", "stopped"],
    ["cancelled", "stopped"],
    ["idle", "done"],
  ] as const)("maps %s to %s", (status, expected) => {
    expect(subagentState(shell({ status }))).toBe(expected);
  });

  it("puts a pending question before everything else", () => {
    const pendingRuntimeRequest = {} as NonNullable<Input["pendingRuntimeRequest"]>;
    expect(subagentState(shell({ status: "running", pendingRuntimeRequest }))).toBe("needs-you");
  });

  it("counts follow-up work on an idle thread as working", () => {
    expect(subagentState(shell({ activityRunStatus: "running" }))).toBe("working");
  });
});
