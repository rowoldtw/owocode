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
    // "sidebar" lets more wallpaper color through than the grayer "under-window"
    vibrancy: "sidebar",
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
