// @effect-diagnostics globalTimers:off -- A per-scroller DOM timer, outside any Effect fiber.
// owo: scrollbars stay hidden until their scroller moves, then fade out shortly after it stops
// (owo.css keys on data-owo-scrolling, and data-owo-scroller marks scrollers that can fade). One
// listener for the whole app, writing attributes only when a scroll starts.

const IDLE_MS = 900;

export function startOwoQuietScrollbars(): void {
  const timers = new WeakMap<HTMLElement, number>();
  document.addEventListener(
    "scroll",
    (event) => {
      const scroller = event.target;
      if (!(scroller instanceof HTMLElement)) return;
      if (scroller.dataset.owoScroller === undefined) scroller.dataset.owoScroller = "";
      if (scroller.dataset.owoScrolling === undefined) scroller.dataset.owoScrolling = "";
      window.clearTimeout(timers.get(scroller));
      timers.set(
        scroller,
        window.setTimeout(() => delete scroller.dataset.owoScrolling, IDLE_MS),
      );
    },
    { capture: true, passive: true },
  );
}
