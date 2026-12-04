// @effect-diagnostics globalTimers:off -- A short DOM grace timer, outside any Effect fiber.
// owo: "open on click" for the Adaptive layout's tucked terminal, side panel and bots rail.
// Hovering a strip bulges it (owo.css) with a light tick; a click opens it (data-owo-expanded);
// leaving it for a moment tucks it away again, unless something in it has focus. In either mode
// the app can open one itself (a sub-agent opened beside its parent), which then stays out until
// the pointer has been on it and left.

import { performOwoHaptic } from "./haptics";

const TUCKED = [
  '[data-workspace-area="panel"][data-preview-panel-mode="inline"][data-preview-panel-maximized="false"]',
  '.grid:not(.hidden):has(> * > [data-terminal-owner="drawer"])',
  "[data-owo-bots-rail]",
].join(", ");
const LEAVE_GRACE_MS = 250;

const adaptive = () => document.documentElement.dataset.owoAutohidePanels !== undefined;
const clickMode = () => adaptive() && document.documentElement.dataset.owoOpenOnClick !== undefined;
const SIDE_PANEL =
  '[data-workspace-area="panel"][data-preview-panel-mode="inline"][data-preview-panel-maximized="false"]';

/** Slides the tucked side panel out (Adaptive layout), once it has rendered. */
export function revealOwoSidePanel(): void {
  if (!adaptive()) return;
  requestAnimationFrame(() => {
    const panel = document.querySelector<HTMLElement>(SIDE_PANEL);
    if (panel !== null) panel.dataset.owoExpanded = "";
  });
}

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
      if (!adaptive() || !(event.target instanceof Element)) return;
      const next = event.target.closest<HTMLElement>(TUCKED);
      if (next === hovered) return;
      const previous = hovered;
      hovered = next;
      window.clearTimeout(leaveTimer);
      if (previous?.dataset.owoExpanded !== undefined) {
        leaveTimer = window.setTimeout(() => collapse(previous), LEAVE_GRACE_MS);
      }
      if (clickMode() && next !== null && next.dataset.owoExpanded === undefined)
        performOwoHaptic();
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
