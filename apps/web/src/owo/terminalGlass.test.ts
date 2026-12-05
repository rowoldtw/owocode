import { describe, expect, it } from "vite-plus/test";

import { owoTerminalHasOwnColor } from "./terminalGlass";
import { OWO_THEME } from "./theme";

describe("owoTerminalHasOwnColor", () => {
  it("is false when the terminal shares the page's color, however it's written", () => {
    expect(owoTerminalHasOwnColor("#f3f3f3", "#F3F3F3")).toBe(false);
    expect(owoTerminalHasOwnColor(" #fff ", "#ffffff")).toBe(false);
  });

  it("is true when a theme gives the terminal a different color", () => {
    expect(owoTerminalHasOwnColor("#1e1e2e", "#f3f3f3")).toBe(true);
  });

  // The OwO theme's terminal joins the frame; giving it a color of its own would end that.
  it("is false for the OwO theme, dark and light", () => {
    const { colors, variants } = OWO_THEME;
    expect(owoTerminalHasOwnColor(colors.terminalBackground, colors.canvas)).toBe(false);
    const light = variants?.light;
    expect(owoTerminalHasOwnColor(light?.terminalBackground ?? "", light?.canvas ?? "#")).toBe(
      false,
    );
  });

  it("is false without a theme's colors to compare", () => {
    expect(owoTerminalHasOwnColor("", "#f3f3f3")).toBe(false);
    expect(owoTerminalHasOwnColor("#141414", "")).toBe(false);
  });
});
