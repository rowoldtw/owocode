// @effect-diagnostics globalTimers:off -- A short DOM grace timer, outside any Effect fiber.
// owo: "open on click" for the Adaptive layout's tucked bar, terminal, side panel and bots rail.
// Hovering a strip bulges it (owo.css) with a light tick; a click opens it (data-owo-expanded);
// leaving it for a moment tucks it away again, unless something in it has focus. In either mode
// the app can open one itself (a sub-agent opened beside its parent), which then stays out until
// the pointer has been on it and left. Closed, the terminal and side panel leave only a strip of
// the chat card's own frame (owo.css), and that strip opens them the same way.

import { performOwoHaptic } from "./haptics";

const TUCKED = [
  "html[data-owo-autohide-header] [data-chat-header]",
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

type Strip = "terminal" | "panel";

/**
 * The closed terminal's or side panel's strip under the pointer on the chat card, if any: the card
 * pads itself by a strip's width (owo.css) only while that panel is closed. A bulged strip reaches
 * `reach` px in.
 */
function closedStripAt(card: Element, x: number, y: number, reach = 0) {
  const style = getComputedStyle(card);
  const rect = card.getBoundingClientRect();
  const bottom = Number.parseFloat(style.paddingBottom);
  const right = Number.parseFloat(style.paddingRight);
  if (bottom > 0 && y >= rect.bottom - Math.max(bottom, reach) && y <= rect.bottom)
    return "terminal" as const;
  if (right > 0 && x >= rect.right - Math.max(right, reach) && x <= rect.right)
    return "panel" as const;
  return null;
}
/** How far a hovered strip bulges in (owo.css's --owo-bulge, 1.5rem). */
const bulgeReach = () =>
  Number.parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5;

export function startOwoTuckedPanels(): void {
  let hovered: HTMLElement | null = null;
  let leaveTimer = 0;
  let dwellTimer = 0;
  // Open on click: the closed strip the pointer is on bulges (owo.css) until it moves off.
  let bulged: { readonly card: HTMLElement; readonly strip: Strip } | null = null;

  const unbulge = () => {
    if (bulged === null) return;
    delete bulged.card.dataset.owoStripHover;
    bulged = null;
    document.removeEventListener("pointermove", followBulge);
  };
  // The bulge covers the edge of the chat, so the pointer can be over the chat and still on it.
  function followBulge(event: PointerEvent) {
    if (bulged === null) return;
    if (closedStripAt(bulged.card, event.clientX, event.clientY, bulgeReach()) !== bulged.strip)
      unbulge();
  }
  const bulge = (card: HTMLElement, strip: Strip) => {
    if (bulged?.card === card && bulged.strip === strip) return;
    unbulge();
    bulged = { card, strip };
    card.dataset.owoStripHover = strip;
    document.addEventListener("pointermove", followBulge, { passive: true });
    performOwoHaptic();
  };

  /** Opens a closed panel from its strip, slid out under the pointer until the pointer leaves. */
  const openClosed = (strip: Strip) => {
    unbulge();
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
      const strip = isChatCard(event.target)
        ? closedStripAt(event.target, event.clientX, event.clientY)
        : null;
      if (strip !== null && event.target instanceof HTMLElement) {
        if (clickMode()) bulge(event.target, strip);
        else dwellTimer = window.setTimeout(() => openClosed(strip), DWELL_MS);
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
      if (bulged !== null) {
        const strip = closedStripAt(bulged.card, event.clientX, event.clientY, bulgeReach());
        if (strip !== null) {
          // It may have landed on the edge of the chat under the bulge.
          event.preventDefault();
          event.stopPropagation();
          openClosed(strip);
          return;
        }
      }
      const tucked = event.target.closest<HTMLElement>(TUCKED);
      if (tucked === null || tucked.dataset.owoExpanded !== undefined) return;
      tucked.dataset.owoExpanded = "";
    },
    { capture: true },
  );
  document.documentElement.addEventListener("pointerleave", unbulge);
}
