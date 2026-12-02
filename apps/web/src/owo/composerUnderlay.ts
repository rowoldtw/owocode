// @effect-diagnostics globalTimers:off -- A plain DOM poll that re-finds the composer across routes, outside any Effect fiber.
// owo: no message passes behind the composer. This follows the composer card and tells owo.css
// how far above the list's bottom edge it starts (--owo-composer-clear, on the list), where the
// list fades out. With nothing behind it, the composer's frosting needs no opaque patch either.

import { observeResize } from "../lib/observeResize";

const REATTACH_INTERVAL_MS = 500;
/** Room between the last visible line of the conversation and the composer. */
const CLEARANCE_PX = 0;

export function startOwoComposerUnderlay(): void {
  let card: HTMLElement | null = null;
  let column: HTMLElement | null = null;
  let scroller: HTMLElement | null = null;

  const update = () => {
    if (card === null || scroller === null || !card.isConnected || !scroller.isConnected) return;
    const clear =
      scroller.getBoundingClientRect().bottom - card.getBoundingClientRect().top + CLEARANCE_PX;
    scroller.style.setProperty("--owo-composer-clear", `${Math.max(0, clear)}px`);
  };
  let stopObserving: (() => void) | null = null;

  const attach = () => {
    const nextCard = document.querySelector<HTMLElement>('[data-slot="composer-host"]');
    const nextColumn = nextCard?.closest<HTMLElement>(":has(> [data-chat-header])") ?? null;
    const nextScroller =
      nextColumn?.querySelector<HTMLElement>(".messages-timeline-scroll") ?? null;
    if (nextCard === card && nextColumn === column && nextScroller === scroller) return;
    stopObserving?.();
    stopObserving = null;
    card = nextCard;
    column = nextColumn;
    scroller = nextScroller;
    if (card === null || column === null || scroller === null) return;
    stopObserving = observeResize([card, column], update);
    update();
  };

  // The chat lane can slide without the composer resizing (the details card easing it aside),
  // which a resize observer never sees. Follow it frame by frame while that transition runs.
  let lanesMoving = 0;
  const follow = () => {
    update();
    if (lanesMoving > 0) requestAnimationFrame(follow);
  };
  const isLaneInset = (event: TransitionEvent) =>
    event.propertyName.startsWith("--chat-lane-inset");
  document.addEventListener("transitionrun", (event) => {
    if (!isLaneInset(event)) return;
    lanesMoving += 1;
    if (lanesMoving === 1) requestAnimationFrame(follow);
  });
  const settle = (event: TransitionEvent) => {
    if (!isLaneInset(event)) return;
    lanesMoving = Math.max(0, lanesMoving - 1);
    update();
  };
  document.addEventListener("transitionend", settle);
  document.addEventListener("transitioncancel", settle);

  window.setInterval(attach, REATTACH_INTERVAL_MS);
  attach();
}
