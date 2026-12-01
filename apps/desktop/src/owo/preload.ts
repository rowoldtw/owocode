// owo: renderer → window hooks that upstream's desktopBridge doesn't have.
import { contextBridge, ipcRenderer } from "electron";

import { OWO_WINDOW_BUTTONS_CHANNEL } from "./channels.ts";

contextBridge.exposeInMainWorld("owoBridge", {
  setWindowButtonsVisible: (visible: boolean) =>
    ipcRenderer.send(OWO_WINDOW_BUTTONS_CHANNEL, visible === true),
});
