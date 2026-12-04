// @effect-diagnostics globalTimers:off -- A short DOM grace timer, outside any Effect fiber.
// owo: "open on click" for the Adaptive layout's tucked terminal, side panel and bots rail.
// Hovering a strip bulges it (owo.css) with a light tick; a click opens it (data-owo-expanded);
// leaving it for a moment tucks it away again, unless something in it has focus. In either mode
// the app can open one itself (a sub-agent opened beside its parent), which then stays out until
// the pointer has been on it and left. Closed, the terminal and side panel leave only a strip of
// the chat card's own frame (owo.css), and that strip opens them the same way.

import { performOwoHaptic } from "./haptics";

const TUCKED = [
  '[data-workspace-area="panel"][data-preview-panel-mode="inline"][data-preview-panel-maximized="false"]',
  '.grid:not(.hidden):has(> * > [data-terminal-owner="drawer"])',
  "[data-owo-bots-rail]",
].join(", ");
const LEAVE_GRACE_MS = 250;
/** How long the pointer rests on a closed panel's strip before it opens (hover mode). */
const DWELL_MS = 150;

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

const isChatCard = (element: Element) =>
  element.firstElementChild?.matches("[data-chat-header]") === true;

/**
 * The closed terminal's or side panel's strip under the pointer on the chat card, if any: the card
 * pads itself by a strip's width (owo.css) only while that panel is closed.
 */
function closedStripAt(card: Element, x: number, y: number) {
  const style = getComputedStyle(card);
  const rect = card.getBoundingClientRect();
  const bottom = Number.parseFloat(style.paddingBottom);
  const right = Number.parseFloat(style.paddingRight);
  if (bottom > 0 && y >= rect.bottom - bottom) return "terminal" as const;
  if (right > 0 && x >= rect.right - right) return "panel" as const;
  return null;
}

export function startOwoTuckedPanels(): void {
  let hovered: HTMLElement | null = null;
  let leaveTimer = 0;
  let dwellTimer = 0;

  /** Opens a closed panel from its strip, slid out under the pointer until the pointer leaves. */
  const openClosed = (strip: "terminal" | "panel") => {
    const toggle = document.querySelector<HTMLElement>(
      strip === "terminal"
        ? "[data-terminal-toggle]:not(:disabled)"
        : "[data-right-panel-toggle]:not(:disabled)",
    );
    if (toggle === null) return;
    toggle.click();
    requestAnimationFrame(() => {
      const opened = document.querySelector<HTMLElement>(
        strip === "terminal"
          ? '.grid:not(.hidden):has(> * > [data-terminal-owner="drawer"])'
          : SIDE_PANEL,
      );
      if (opened === null) return;
      opened.dataset.owoExpanded = "";
      hovered = opened;
    });
  };

  const collapse = (element: HTMLElement) => {
    if (element.matches(":focus-within") || element === hovered) return;
    delete element.dataset.owoExpanded;
  };

  document.addEventListener(
    "pointerover",
    (event) => {
      if (!adaptive() || !(event.target instanceof Element)) return;
      window.clearTimeout(dwellTimer);
      if (isChatCard(event.target)) {
        const strip = closedStripAt(event.target, event.clientX, event.clientY);
        if (strip !== null) {
          if (clickMode()) performOwoHaptic();
          else dwellTimer = window.setTimeout(() => openClosed(strip), DWELL_MS);
        }
      }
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
      if (isChatCard(event.target)) {
        const strip = closedStripAt(event.target, event.clientX, event.clientY);
        if (strip !== null) openClosed(strip);
        return;
      }
      const tucked = event.target.closest<HTMLElement>(TUCKED);
      if (tucked === null || tucked.dataset.owoExpanded !== undefined) return;
      tucked.dataset.owoExpanded = "";
    },
    { capture: true },
  );
}
