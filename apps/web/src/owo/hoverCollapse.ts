// @effect-diagnostics globalTimers:off -- A short DOM grace timer, outside any Effect fiber.
// owo: a menu that collapses when the mouse leaves it (and its button) for a moment. Moving into
// another popup it opened (a nested menu or list) doesn't count as leaving.
import { useRef, type PointerEvent } from "react";

const GRACE_MS = 300;
const STAYS_OPEN =
  "[data-owo-hover-collapse], [data-slot$='popup'], [role='listbox'], [role='menu']";

export function useOwoHoverCollapse(close: () => void) {
  const timer = useRef(0);
  const cancel = () => window.clearTimeout(timer.current);
  return {
    "data-owo-hover-collapse": "",
    onPointerEnter: cancel,
    onPointerLeave: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== "mouse") return;
      const to = event.relatedTarget;
      if (to instanceof Element && to.closest(STAYS_OPEN)) return;
      cancel();
      timer.current = window.setTimeout(close, GRACE_MS);
    },
  };
}
