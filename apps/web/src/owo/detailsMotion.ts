// @effect-diagnostics globalTimers:off -- Clears a DOM flag after a CSS transition, outside any Effect fiber.
// owo: opening or closing the thread details card moves the chat lane (ChatCanvas sets
// --chat-lane-inset-*). owo.css animates those insets, but only while this flag is set, so
// resizing the window still moves the lane instantly.
import { useRightPanelStore } from "../rightPanelStore";
import { panelAnimationMs } from "./panelAnimation";

const SLACK_MS = 50;

export function startOwoDetailsMotion(): void {
  let clearTimer = 0;
  useRightPanelStore.subscribe((state, previous) => {
    if (state.threadPanelVisibilityByThreadKey === previous.threadPanelVisibilityByThreadKey) {
      return;
    }
    const durationMs = panelAnimationMs();
    if (durationMs === 0) return;
    const canvases = document.querySelectorAll<HTMLElement>("[data-chat-canvas]");
    for (const canvas of canvases) canvas.dataset.owoDetailsMoving = "";
    window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => {
      for (const canvas of canvases) delete canvas.dataset.owoDetailsMoving;
    }, durationMs + SLACK_MS);
  });
}
