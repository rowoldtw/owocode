// @effect-diagnostics globalTimers:off -- The titlebar relayout retry runs in an ipcMain callback outside any Effect fiber.
// owo: the traffic lights travel with the sidebar. The renderer reports when the page covers
// them (apps/web/src/owo/windowButtons.ts) and the window hides or shows them.
import * as Electron from "electron";

import { OWO_WINDOW_BUTTONS_CHANNEL } from "./channels.ts";

let installed = false;

export function installOwoWindowButtons(
  platform: NodeJS.Platform,
  // macOS drops a custom button position when the buttons are shown again; this restores it
  restorePosition: (window: Electron.BrowserWindow) => void,
): void {
  if (installed || platform !== "darwin") return;
  installed = true;
  Electron.ipcMain.on(OWO_WINDOW_BUTTONS_CHANNEL, (event, visible: unknown) => {
    const window = Electron.BrowserWindow.fromWebContents(event.sender);
    if (window === null || window.isDestroyed() || typeof visible !== "boolean") return;
    if (!visible) {
      window.setWindowButtonVisibility(false);
      return;
    }
    restorePosition(window);
    window.setWindowButtonVisibility(true);
    restorePosition(window);
    // AppKit can relayout the titlebar on the next pass and move them back
    setTimeout(() => {
      if (!window.isDestroyed()) restorePosition(window);
    }, 0);
  });
}
