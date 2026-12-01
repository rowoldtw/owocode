// @effect-diagnostics globalTimers:off -- Clears a DOM flag once the window stops resizing, outside any Effect fiber.
// owo: the chat lane eases aside whenever ChatCanvas moves it (--chat-lane-inset-*): the thread
// details card opening or closing, or popping in because a side panel changed the room it has.
// owo.css animates the insets except while the window is resizing, so dragging the window edge
// still moves the lane instantly. The resize event fires before that frame is styled, so the
// flag is always in place before the insets change. (Flagging moves after the fact is too late:
// ChatCanvas measures layout during its own update, which locks the new inset in first.)

const RESIZE_QUIET_MS = 150;

export function startOwoDetailsMotion(): void {
  let quietTimer = 0;
  window.addEventListener("resize", () => {
    const root = document.documentElement;
    root.dataset.owoResizing = "";
    window.clearTimeout(quietTimer);
    quietTimer = window.setTimeout(() => {
      delete root.dataset.owoResizing;
    }, RESIZE_QUIET_MS);
  });
}
