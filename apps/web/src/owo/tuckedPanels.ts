// @effect-diagnostics globalTimers:off -- Short DOM grace and dwell timers, outside any Effect fiber.
// owo: the Adaptive layout's tucked strips around the chat card: the bar along the top (owo.css
// alone), the side panel on the right, the terminal along the bottom and the bots rail on the
// left. A closed side panel or terminal isn't on the page at all, so the card keeps its strip of
// frame itself (owo.css), and that strip opens it. Without "open on click", hovering a strip
// opens it (owo.css :hover; a closed panel's strip after a short rest). With it, hovering a strip
// bulges it (the card's edge springs in, data-owo-strip-hover on the card) with a light tick, and
// a click opens it (data-owo-expanded). Either way it tucks away a moment after the pointer leaves.
// The app can also open one itself (a sub-agent opened beside its parent), which then stays out
// until the pointer has been on it and left.

import { performOwoHaptic } from "./haptics";

const SIDE_PANEL =
  '[data-workspace-area="panel"][data-preview-panel-mode="inline"][data-preview-panel-maximized="false"]:not([data-workspace-unavailable])';
const TERMINAL = '.grid:not(.hidden):has(> * > [data-terminal-owner="drawer"])';
const RAIL = "[data-owo-bots-rail]";
const TUCKED = [
  "html[data-owo-autohide-header] [data-chat-header]",
  SIDE_PANEL,
  TERMINAL,
  RAIL,
].join(", ");
/** How long an opened strip stays out after the pointer leaves it. */
const LEAVE_GRACE_MS = 300;
/** How long the pointer rests on a closed panel's strip before it opens (hover mode). */
const DWELL_MS = 150;

type Side = "right" | "bottom" | "left";
const ELEMENT: Record<Side, string> = { right: SIDE_PANEL, bottom: TERMINAL, left: RAIL };
/** What opens a closed panel on each side; the bots rail is never closed in Adaptive. */
const TOGGLE: Partial<Record<Side, string>> = {
  right: "[data-right-panel-toggle]:not(:disabled)",
  bottom: "[data-terminal-toggle]:not(:disabled)",
};

const adaptive = () => document.documentElement.dataset.owoAutohidePanels !== undefined;
const clickMode = () => adaptive() && document.documentElement.dataset.owoOpenOnClick !== undefined;
const chatCard = () => document.querySelector("[data-chat-header]")?.parentElement ?? null;

/** Slides the tucked side panel out (Adaptive layout), once it has rendered. */
export function revealOwoSidePanel(): void {
  if (!adaptive()) return;
  requestAnimationFrame(() => {
    const panel = document.querySelector<HTMLElement>(SIDE_PANEL);
    if (panel !== null) panel.dataset.owoExpanded = "";
  });
}

/**
 * The tucked or closed strip at a point, if any: the element's own strip when it's on the page and
 * tucked, else the card's padding while that panel is closed. A bulged strip reaches `reach` px in.
 */
function stripAt(x: number, y: number, reach = 0): Side | null {
  const card = chatCard();
  if (card === null) return null;
  const cardRect = card.getBoundingClientRect();
  const style = getComputedStyle(card);
  for (const side of ["right", "bottom", "left"] as const) {
    const element = document.querySelector<HTMLElement>(ELEMENT[side]);
    if (element?.dataset.owoExpanded !== undefined) continue;
    const padding =
      side === "right"
        ? Number.parseFloat(style.paddingRight)
        : side === "bottom"
          ? Number.parseFloat(style.paddingBottom)
          : 0;
    if (element === null && padding === 0) continue;
    const rect = element?.getBoundingClientRect() ?? cardRect;
    if (side === "right") {
      const depth = Math.max(reach, element ? rect.width : padding);
      if (x >= rect.right - depth && x <= rect.right && y >= rect.top && y <= rect.bottom)
        return side;
    } else if (side === "bottom") {
      const depth = Math.max(reach, element ? rect.height : padding);
      if (y >= rect.bottom - depth && y <= rect.bottom && x >= rect.left && x <= rect.right)
        return side;
    } else {
      const depth = Math.max(reach, rect.width);
      if (x >= rect.left && x <= rect.left + depth && y >= rect.top && y <= rect.bottom)
        return side;
    }
  }
  return null;
}
/** How far a hovered strip bulges in (owo.css's --owo-bulge, 1.5rem). */
const bulgeReach = () =>
  Number.parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5;

export function startOwoTuckedPanels(): void {
  let hovered: HTMLElement | null = null;
  let leaveTimer = 0;
  let dwellTimer = 0;
  let bulged: { readonly card: HTMLElement; readonly side: Side } | null = null;

  const unbulge = () => {
    if (bulged === null) return;
    delete bulged.card.dataset.owoStripHover;
    bulged = null;
    document.removeEventListener("pointermove", followBulge);
  };
  // The bulge covers the edge of the chat, so the pointer can be over the chat and still on it.
  function followBulge(event: PointerEvent) {
    if (bulged !== null && stripAt(event.clientX, event.clientY, bulgeReach()) !== bulged.side)
      unbulge();
  }
  const bulge = (side: Side) => {
    const card = chatCard();
    if (card === null || (bulged?.card === card && bulged.side === side)) return;
    unbulge();
    bulged = { card, side };
    card.dataset.owoStripHover = side;
    document.addEventListener("pointermove", followBulge, { passive: true });
    performOwoHaptic();
  };

  /** Opens a strip's panel in place, out under the pointer until the pointer leaves. */
  const open = (side: Side) => {
    unbulge();
    const expand = () => {
      const element = document.querySelector<HTMLElement>(ELEMENT[side]);
      if (element === null) return;
      element.dataset.owoExpanded = "";
      hovered = element;
    };
    if (document.querySelector(ELEMENT[side]) !== null) return expand();
    const toggle = TOGGLE[side];
    const button = toggle === undefined ? null : document.querySelector<HTMLElement>(toggle);
    if (button === null) return;
    button.click();
    requestAnimationFrame(expand);
  };

  const leave = (previous: HTMLElement | null) => {
    window.clearTimeout(leaveTimer);
    if (previous?.dataset.owoExpanded === undefined) return;
    leaveTimer = window.setTimeout(() => {
      if (previous !== hovered) delete previous.dataset.owoExpanded;
    }, LEAVE_GRACE_MS);
  };

  document.addEventListener(
    "pointerover",
    (event) => {
      if (!adaptive() || !(event.target instanceof Element)) return;
      window.clearTimeout(dwellTimer);
      const next = event.target.closest<HTMLElement>(TUCKED);
      const onCard = event.target === chatCard();
      if (next !== null || onCard) {
        const side = stripAt(event.clientX, event.clientY);
        if (side !== null && clickMode()) bulge(side);
        else if (side !== null && onCard)
          dwellTimer = window.setTimeout(() => open(side), DWELL_MS);
      }
      if (next === hovered) return;
      const previous = hovered;
      hovered = next;
      leave(previous);
      // The bar bulges through owo.css alone, but ticks the same.
      if (
        clickMode() &&
        next?.matches("[data-chat-header]") === true &&
        next.dataset.owoExpanded === undefined
      )
        performOwoHaptic();
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "click",
    (event) => {
      if (!clickMode() || !(event.target instanceof Element)) return;
      const side = stripAt(event.clientX, event.clientY, bulged === null ? 0 : bulgeReach());
      if (side !== null) {
        // It may have landed on the edge of the chat under the bulge.
        event.preventDefault();
        event.stopPropagation();
        open(side);
        return;
      }
      const tucked = event.target.closest<HTMLElement>(TUCKED);
      if (tucked === null || tucked.dataset.owoExpanded !== undefined) return;
      tucked.dataset.owoExpanded = "";
    },
    { capture: true },
  );

  document.documentElement.addEventListener("pointerleave", () => {
    unbulge();
    const previous = hovered;
    hovered = null;
    leave(previous);
  });
}
