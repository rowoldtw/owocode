// @effect-diagnostics globalTimers:off -- A short DOM grace timer, outside any Effect fiber.
// owo: "open on click" for the Adaptive layout's tucked terminal, side panel and bots rail.
// Hovering a strip bulges it (owo.css) with a light tick; a click opens it (data-owo-expanded);
// leaving it for a moment tucks it away again, unless something in it has focus.

import { performOwoHaptic } from "./haptics";

const TUCKED = [
  '[data-workspace-area="panel"][data-preview-panel-mode="inline"][data-preview-panel-maximized="false"]',
  '.grid:not(.hidden):has(> * > [data-terminal-owner="drawer"])',
  "[data-owo-bots-rail]",
].join(", ");
const LEAVE_GRACE_MS = 250;

const clickMode = () => {
  const { dataset } = document.documentElement;
  return dataset.owoAutohidePanels !== undefined && dataset.owoOpenOnClick !== undefined;
};

export function startOwoTuckedPanels(): void {
  let hovered: HTMLElement | null = null;
  let leaveTimer = 0;

  const collapse = (element: HTMLElement) => {
    if (element.matches(":focus-within") || element === hovered) return;
    delete element.dataset.owoExpanded;
  };

  document.addEventListener(
    "pointerover",
    (event) => {
      if (!clickMode() || !(event.target instanceof Element)) return;
      const next = event.target.closest<HTMLElement>(TUCKED);
      if (next === hovered) return;
      const previous = hovered;
      hovered = next;
      window.clearTimeout(leaveTimer);
      if (previous?.dataset.owoExpanded !== undefined) {
        leaveTimer = window.setTimeout(() => collapse(previous), LEAVE_GRACE_MS);
      }
      if (next !== null && next.dataset.owoExpanded === undefined) performOwoHaptic();
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "click",
    (event) => {
      if (!clickMode() || !(event.target instanceof Element)) return;
      const tucked = event.target.closest<HTMLElement>(TUCKED);
      if (tucked === null || tucked.dataset.owoExpanded !== undefined) return;
      tucked.dataset.owoExpanded = "";
    },
    { capture: true },
  );
}
