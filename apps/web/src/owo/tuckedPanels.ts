// @effect-diagnostics globalTimers:off -- Short DOM grace and dwell timers, outside any Effect fiber.
// owo: the Adaptive layout's tucked strips around the chat card: the side panel on the right, the
// terminal along the bottom and the bots rail on the left (the top bar is owo.css's alone). A
// closed side panel or terminal keeps a strip of the card's own frame (owo.css) that opens it.
// Hover mode opens a strip on hover; click mode bulges it with a tick (data-owo-strip-hover on
// the card) and opens it on a click (data-owo-expanded). Either tucks away a moment after leaving.
// A panel opened any other way (its toggle, a shortcut, the command palette) comes out opened too,
// as does one the keyboard's focus moves into, and the top bar ticks as it slides out on hover.

import { performOwoHaptic } from "./haptics";

const SIDE_PANEL =
  '[data-workspace-area="panel"][data-preview-panel-mode="inline"][data-preview-panel-maximized="false"]:not([data-workspace-unavailable])';
const TERMINAL = '.grid:not(.hidden):has(> * > [data-terminal-owner="drawer"])';
const RAIL = "[data-owo-bots-rail]";
const TUCKED = [SIDE_PANEL, TERMINAL, RAIL].join(", ");
/** How long an opened strip stays out after the pointer leaves it. */
const LEAVE_GRACE_MS = 300;
/** How long the pointer rests on a closed panel's strip before it opens (hover mode). */
const DWELL_MS = 150;
/** How many frames a click or key watches for the panel it opened. */
const REVEAL_FRAMES = 30;

type Side = "right" | "bottom" | "left";
const ELEMENT: Record<Side, string> = { right: SIDE_PANEL, bottom: TERMINAL, left: RAIL };
/** What opens a closed panel on each side; the bots rail is never closed in Adaptive. */
const TOGGLE: Partial<Record<Side, string>> = {
  right: "[data-right-panel-toggle]:not(:disabled)",
  bottom: "[data-terminal-toggle]:not(:disabled)",
};

const adaptive = () => document.documentElement.dataset.owoAutohidePanels !== undefined;
const autohideBar = () => document.documentElement.dataset.owoAutohideHeader !== undefined;
/** The top bar and the window controls that come and go with it. */
const BAR = "[data-chat-header], [data-workspace-titlebar-controls], [data-sidebar-control]";
const clickMode = () => adaptive() && document.documentElement.dataset.owoOpenOnClick !== undefined;
const chatCard = () => document.querySelector("[data-chat-header]")?.parentElement ?? null;
/** Menus, dialogs, their backdrops and toasts sit over the strips, portalled outside the app. */
const overPopup = (target: EventTarget | null) =>
  target instanceof Element &&
  (target.closest('[role="dialog"], [role="menu"], [data-slot$="-popup"]') !== null ||
    document.getElementById("root")?.contains(target) === false);
/** The thread on screen, without the search a panel may keep in the address. */
const route = () => location.pathname + location.hash.split("?")[0];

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
  // Well inside the card is nowhere near a strip (this runs on every pointer move).
  const near = Math.max(reach, 32);
  if (
    x > cardRect.left + near &&
    x < cardRect.right - near &&
    y > cardRect.top &&
    y < cardRect.bottom - near
  )
    return null;
  const style = getComputedStyle(card);
  // The bar's height along the top belongs to the bar and the window's panel toggles over it.
  const barBottom =
    cardRect.top + (Number.parseFloat(style.getPropertyValue("--workspace-topbar-height")) || 0);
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
      if (x >= rect.right - depth && x <= rect.right && y >= barBottom && y <= rect.bottom)
        return side;
    } else if (side === "bottom") {
      const depth = Math.max(reach, element ? rect.height : padding);
      if (y >= rect.bottom - depth && y <= rect.bottom && x >= rect.left && x <= rect.right)
        return side;
    } else {
      const depth = Math.max(reach, rect.width);
      if (x >= rect.left && x <= rect.left + depth && y >= barBottom && y <= rect.bottom)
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
  const leaveTimers = new WeakMap<HTMLElement, number>();
  let dwellTimer = 0;
  let bulged: { readonly card: HTMLElement; readonly side: Side } | null = null;

  const unbulge = () => {
    if (bulged === null) return;
    delete bulged.card.dataset.owoStripHover;
    bulged = null;
  };
  const bulge = (side: Side) => {
    const card = chatCard();
    if (card === null || (bulged?.card === card && bulged.side === side)) return;
    unbulge();
    bulged = { card, side };
    card.dataset.owoStripHover = side;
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
    if (previous?.dataset.owoExpanded === undefined) return;
    // One timer per panel: entering or leaving another panel leaves this one's tuck pending.
    window.clearTimeout(leaveTimers.get(previous));
    leaveTimers.set(
      previous,
      window.setTimeout(() => {
        if (previous !== hovered) delete previous.dataset.owoExpanded;
      }, LEAVE_GRACE_MS),
    );
  };

  // Which strip the pointer is on goes by where it is, not what's under it: other things can
  // cover a strip, and a slow move into one may not enter any new element.
  let dwellSide: Side | null = null;
  const follow = (x: number, y: number, covered: boolean) => {
    const side = covered ? null : stripAt(x, y, bulged === null ? 0 : bulgeReach());
    if (clickMode()) {
      if (side === null) unbulge();
      else bulge(side);
      return;
    }
    if (side === dwellSide) return;
    dwellSide = side;
    window.clearTimeout(dwellTimer);
    if (side !== null) dwellTimer = window.setTimeout(() => open(side), DWELL_MS);
  };
  document.addEventListener(
    "pointermove",
    (event) => {
      if (!adaptive() || event.pointerType === "touch") return;
      follow(event.clientX, event.clientY, overPopup(event.target));
    },
    { passive: true },
  );

  // An opened strip tucks away a moment after the pointer leaves it.
  document.addEventListener(
    "pointerover",
    (event) => {
      if (!adaptive() || !(event.target instanceof Element)) return;
      const next = event.target.closest<HTMLElement>(TUCKED);
      if (next === hovered) return;
      const previous = hovered;
      hovered = next;
      leave(previous);
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "click",
    (event) => {
      if (!clickMode() || !(event.target instanceof Element)) return;
      // A click on something over a strip is that thing's click.
      const side = overPopup(event.target)
        ? null
        : stripAt(event.clientX, event.clientY, bulged === null ? 0 : bulgeReach());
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

  // Focus arriving in a panel that's tucked out of sight brings it out (Tab, or a shortcut that
  // focuses it), and it tucks again a moment after focus leaves, unless it went to a menu of the
  // panel's or the pointer is on the panel.
  document.addEventListener("focusin", (event) => {
    if (!adaptive() || !(event.target instanceof Element)) return;
    const tucked = event.target.closest<HTMLElement>(TUCKED);
    if (tucked !== null && tucked.dataset.owoExpanded === undefined)
      tucked.dataset.owoExpanded = "";
  });
  document.addEventListener("focusout", (event) => {
    // (the window losing focus isn't focus leaving the panel)
    if (!adaptive() || !(event.target instanceof Element) || !document.hasFocus()) return;
    const panel = event.target.closest<HTMLElement>(TUCKED);
    if (panel?.dataset.owoExpanded === undefined) return;
    const next = event.relatedTarget;
    if ((next instanceof Node && panel.contains(next)) || overPopup(next)) return;
    window.setTimeout(() => {
      if (panel !== hovered && !panel.contains(document.activeElement))
        delete panel.dataset.owoExpanded;
    }, LEAVE_GRACE_MS);
  });

  // A panel that opens by any other way comes out opened rather than tucked. Clicks and keys are
  // what open one (toggles, shortcuts, the command palette); compare what was open around them.
  const openSides = () =>
    (["right", "bottom"] as const).filter((side) => {
      const element = document.querySelector(ELEMENT[side]);
      return element !== null && !element.matches(".grid-rows-\\[0fr\\]");
    });
  const revealOpened = () => {
    if (!adaptive()) return;
    const before = openSides();
    // Another thread's panels were already open: they arrive tucked, as they'd be left.
    const from = route();
    // A panel can take a few frames to mount (lazy surfaces); watch briefly for it.
    let frames = 0;
    const check = () => {
      if (route() !== from) return;
      const opened = openSides().filter((side) => !before.includes(side));
      for (const side of opened)
        document.querySelector<HTMLElement>(ELEMENT[side])?.setAttribute("data-owo-expanded", "");
      if (opened.length === 0 && ++frames < REVEAL_FRAMES) requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  };
  document.addEventListener("click", revealOpened, { capture: true, passive: true });
  // (shortcuts, and Enter in the command palette; not every keystroke of typing)
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.key === "Enter") revealOpened();
    },
    { capture: true, passive: true },
  );

  // The top bar ticks as it slides out, once per reveal: not when the pointer moves between it and
  // the window controls, nor when it comes back before the bar has tucked away.
  let onBar = false;
  document.addEventListener(
    "pointerover",
    (event) => {
      if (!autohideBar() || !(event.target instanceof Element)) return;
      const bar = event.target.closest(BAR) !== null;
      if (bar === onBar) return;
      onBar = bar;
      const header = document.querySelector("[data-chat-header]");
      if (bar && header !== null && getComputedStyle(header).translate !== "0px")
        performOwoHaptic();
    },
    { capture: true, passive: true },
  );

  document.documentElement.addEventListener("pointerleave", () => {
    onBar = false;
    unbulge();
    dwellSide = null;
    window.clearTimeout(dwellTimer);
    const previous = hovered;
    hovered = null;
    leave(previous);
  });
}
