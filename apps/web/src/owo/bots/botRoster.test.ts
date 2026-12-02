import {
  EnvironmentId,
  type OrchestrationV2ProjectedTurnItem,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  addBot,
  botActivity,
  botIconText,
  editBot,
  latestMessageText,
  normalizeBotIcon,
  parseBotRoster,
  removeBot,
  type OwoBot,
} from "./botRoster";

const bot = (id: string, overrides: Partial<OwoBot> = {}): OwoBot => ({
  id,
  name: `Bot ${id}`,
  icon: "",
  environmentId: EnvironmentId.make("env-1"),
  projectId: ProjectId.make("project-1"),
  threadId: ThreadId.make(`thread-${id}`),
  instructions: "Watch the build.",
  ...overrides,
});

describe("parseBotRoster", () => {
  it("round-trips a saved roster", () => {
    const roster = [bot("a"), bot("b", { projectId: null, threadId: null, icon: "🤖" })];
    expect(parseBotRoster(JSON.stringify(roster))).toEqual(roster);
  });

  it("reads nothing from missing or broken storage", () => {
    expect(parseBotRoster(null)).toEqual([]);
    expect(parseBotRoster("{not json")).toEqual([]);
    expect(parseBotRoster(JSON.stringify({ id: "a" }))).toEqual([]);
  });

  it("drops only the entries that no longer decode", () => {
    const raw = JSON.stringify([bot("a"), { id: "b", name: "" }, bot("c")]);
    expect(parseBotRoster(raw).map(({ id }) => id)).toEqual(["a", "c"]);
  });
});

describe("roster edits", () => {
  it("adds to the end, replacing a bot with the same id", () => {
    const roster = addBot([bot("a"), bot("b")], bot("a", { name: "Again" }));
    expect(roster.map(({ id, name }) => [id, name])).toEqual([
      ["b", "Bot b"],
      ["a", "Again"],
    ]);
  });

  it("renames and re-icons one bot, keeping its thread", () => {
    const roster = editBot([bot("a"), bot("b")], "b", { name: "Scout", icon: "🔭" });
    expect(roster[1]).toEqual(bot("b", { name: "Scout", icon: "🔭" }));
    expect(roster[0]).toEqual(bot("a"));
  });

  it("removes a bot from the roster only", () => {
    expect(removeBot([bot("a"), bot("b")], "a")).toEqual([bot("b")]);
  });
});

describe("botIconText", () => {
  it("uses the icon when there is one, cut to three characters", () => {
    expect(botIconText({ name: "Scout", icon: " 🔭 " })).toBe("🔭");
    expect(botIconText({ name: "Scout", icon: "ABCD" })).toBe("ABC");
  });

  it("keeps multi-codepoint emoji whole", () => {
    expect(normalizeBotIcon("👩‍💻👨‍👩‍👧‍👦🏳️‍🌈🐙")).toBe("👩‍💻👨‍👩‍👧‍👦🏳️‍🌈");
  });

  it("falls back to the initials of the first two words", () => {
    expect(botIconText({ name: "release  notes writer", icon: "" })).toBe("RN");
    expect(botIconText({ name: "scout", icon: "  " })).toBe("S");
  });
});

describe("botActivity", () => {
  it("folds sidebar statuses into what a bot is doing", () => {
    expect(botActivity("working")).toBe("running");
    expect(botActivity("preparing")).toBe("running");
    expect(botActivity("input")).toBe("needs-you");
    expect(botActivity("approval")).toBe("needs-you");
    expect(botActivity("limited")).toBe("failed");
    expect(botActivity("waiting")).toBe("idle");
    expect(botActivity("ready")).toBe("idle");
  });
});

describe("latestMessageText", () => {
  const turnItem = (item: { type: string; text?: string }) =>
    ({ item }) as unknown as OrchestrationV2ProjectedTurnItem;

  it("takes the newest user or assistant message that has text", () => {
    const items = [
      turnItem({ type: "user_message", text: "Watch the build." }),
      turnItem({ type: "assistant_message", text: "  On it.  " }),
      turnItem({ type: "assistant_message", text: "" }),
      turnItem({ type: "reasoning", text: "thinking" }),
    ];
    expect(latestMessageText(items)).toBe("On it.");
  });

  it("is empty without messages", () => {
    expect(latestMessageText([turnItem({ type: "reasoning", text: "thinking" })])).toBe("");
  });
});
