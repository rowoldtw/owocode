// owo: native macOS vibrancy behind the whole window. The renderer decides how much of it
// shows through (apps/web/src/owo/owo.css), so the sidebar and chat card can sit at different
// translucency levels over the same material.

const TRANSPARENT = "#00000000";

function owoVibrancyEnabled(platform: NodeJS.Platform): boolean {
  return platform === "darwin" && process.env.OWO_DISABLE_VIBRANCY !== "1";
}

export function owoVibrancyWindowOptions(
  platform: NodeJS.Platform,
): Pick<
  Electron.BrowserWindowConstructorOptions,
  "vibrancy" | "visualEffectState" | "backgroundColor" | "transparent"
> {
  if (!owoVibrancyEnabled(platform)) return {};
  return {
    // hud: the strongest, darkest blur of the macOS materials
    vibrancy: "hud",
    // stay vibrant when the window loses focus, like Dia
    visualEffectState: "active",
    // electron ignores the background's alpha unless the window is transparent
    transparent: true,
    backgroundColor: TRANSPARENT,
  };
}

/** The opaque fallback paints over the vibrancy, so keep the window clear when it's on. */
export function owoWindowBackgroundColor(platform: NodeJS.Platform, fallback: string): string {
  return owoVibrancyEnabled(platform) ? TRANSPARENT : fallback;
}

/**
 * OwO's compact top bar (apps/web/src/owo/owo.css), which the traffic lights center in. Only read
 * on macOS paths; the layout goes with vibrancy, so the opt-out restores the stock height too.
 */
export function owoMacTopbarHeight(stockHeight: number): number {
  // 38px bar (owo.css), with the window buttons centered 3px below its middle, level with the
  // sidebar's top row.
  return process.env.OWO_DISABLE_VIBRANCY === "1" ? stockHeight : 38 + 2 * 3;
}
