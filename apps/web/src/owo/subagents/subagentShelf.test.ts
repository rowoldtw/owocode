import { ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  canSettleSubagent,
  glideTargetKey,
  PARENT_GLIDE_KEY,
  splitSettledSubagents,
} from "./subagentShelf";

const sub = (id: string, settledOverride: "settled" | "active" | null = null) => ({
  id: ThreadId.make(id),
  settledOverride,
});

describe("canSettleSubagent", () => {
  it.each([
    ["done", true],
    ["stopped", true],
    ["failed", true],
    ["working", false],
    ["needs-you", false],
  ] as const)("%s → %s", (state, expected) => {
    expect(canSettleSubagent(state)).toBe(expected);
  });
});

describe("splitSettledSubagents", () => {
  const subagents = [sub("a"), sub("b", "settled"), sub("c", "active"), sub("d", "settled")];

  it("moves settled sub-agents to the shelf and keeps un-settled ones as rows", () => {
    const { active, settled } = splitSettledSubagents(subagents, {
      openThreadId: null,
      shelfExpanded: false,
    });
    expect(active.map((s) => s.id)).toEqual(["a", "c"]);
    expect(settled.map((s) => s.id)).toEqual(["b", "d"]);
  });

  it("shows only the open settled sub-agent while the shelf is collapsed", () => {
    const collapsed = splitSettledSubagents(subagents, {
      openThreadId: ThreadId.make("d"),
      shelfExpanded: false,
    });
    expect(collapsed.shown.map((s) => s.id)).toEqual(["d"]);
    const expanded = splitSettledSubagents(subagents, {
      openThreadId: null,
      shelfExpanded: true,
    });
    expect(expanded.shown.map((s) => s.id)).toEqual(["b", "d"]);
  });
});

describe("glideTargetKey", () => {
  it("has no target while the parent is not open", () => {
    expect(glideTargetKey({ parentActive: false, openSubagentId: null })).toBeNull();
  });

  it("sits under the parent, or under an open sub-agent the parent stands in for", () => {
    expect(glideTargetKey({ parentActive: true, openSubagentId: null })).toBe(PARENT_GLIDE_KEY);
    expect(glideTargetKey({ parentActive: true, openSubagentId: ThreadId.make("a") })).toBe("a");
  });
});
