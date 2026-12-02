import { ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { glideTargetKey, PARENT_GLIDE_KEY } from "./glideTarget";

describe("glideTargetKey", () => {
  it("has no target while the parent is not open", () => {
    expect(glideTargetKey({ parentActive: false, openSubagentId: null })).toBeNull();
  });

  it("sits under the parent, or under an open sub-agent the parent stands in for", () => {
    expect(glideTargetKey({ parentActive: true, openSubagentId: null })).toBe(PARENT_GLIDE_KEY);
    expect(glideTargetKey({ parentActive: true, openSubagentId: ThreadId.make("a") })).toBe("a");
  });
});
