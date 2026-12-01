import { describe, expect, it } from "vite-plus/test";

import { ALL_SPACE, nextSpaceKey } from "./spaceOrder";

const keys = [ALL_SPACE, "app", "site", "cli"];

describe("nextSpaceKey", () => {
  it("steps forward and back", () => {
    expect(nextSpaceKey(keys, "app", "next")).toBe("site");
    expect(nextSpaceKey(keys, "app", "previous")).toBe(ALL_SPACE);
  });

  it("stops at either end", () => {
    expect(nextSpaceKey(keys, "cli", "next")).toBeNull();
    expect(nextSpaceKey(keys, ALL_SPACE, "previous")).toBeNull();
  });

  it("lands on an end when several projects are picked at once", () => {
    expect(nextSpaceKey(keys, null, "next")).toBe(ALL_SPACE);
    expect(nextSpaceKey(keys, null, "previous")).toBe("cli");
  });

  it("does nothing without spaces", () => {
    expect(nextSpaceKey([], ALL_SPACE, "next")).toBeNull();
  });
});
