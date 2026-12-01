// owo: the traffic lights travel with the sidebar. The renderer reports when the page covers
// them (apps/web/src/owo/windowButtons.ts) and the window hides or shows them.
import * as Electron from "electron";

import { OWO_WINDOW_BUTTONS_CHANNEL } from "./channels.ts";

let installed = false;

export function installOwoWindowButtons(platform: NodeJS.Platform): void {
  if (installed || platform !== "darwin") return;
  installed = true;
  Electron.ipcMain.on(OWO_WINDOW_BUTTONS_CHANNEL, (event, visible: unknown) => {
    const window = Electron.BrowserWindow.fromWebContents(event.sender);
    if (window === null || window.isDestroyed() || typeof visible !== "boolean") return;
    window.setWindowButtonVisibility(visible);
  });
}
