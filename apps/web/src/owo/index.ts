// owo: entry point for owo-only renderer changes. main.tsx imports this once.
import "./owo.css";

import { isElectron } from "../env";
import { isMacPlatform } from "../lib/utils";
import { startOwoComposerUnderlay } from "./composerUnderlay";
import { startOwoDetailsMotion } from "./detailsMotion";
import { startOwoGlassUnderlay } from "./glassUnderlay";
import { startOwoMediaZoom } from "./mediaZoom";
import { startOwoQuietScrollbars } from "./quietScrollbars";
import { startOwoTuckedPanels } from "./tuckedPanels";
import { startOwoSettings } from "./settings";
import { startOwoWindowButtons } from "./windowButtons";

// Only in a real page (not under a test's stand-in document).
const page = typeof document !== "undefined" && document.documentElement !== undefined;

// The desktop window draws native vibrancy on macOS (apps/desktop/src/owo/vibrancy.ts).
// This attribute turns on the layout that lets it show through.
if (page && isElectron && isMacPlatform(navigator.platform)) {
  document.documentElement.dataset.owoVibrancy = "";
  startOwoWindowButtons();
  startOwoComposerUnderlay();
  startOwoGlassUnderlay();
}

// Everywhere (web too): OwO's own settings, and the chat lane easing aside when the thread
// details card opens.
if (page) {
  startOwoSettings();
  startOwoDetailsMotion();
  startOwoQuietScrollbars();
  startOwoTuckedPanels();
  startOwoMediaZoom();
}
