// owo: the shared tooltip (one popup for many triggers, as along the sidebar's footer) moves to the
// next trigger as one box: its background (the popup's ::before, owo.css) morphs from the old
// tooltip's place and size to the new one's, the new text fading in clipped to it. The popup
// itself jumps straight there, so nothing it measures for positioning ever animates.

const DURATION_MS = 200;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
const shown = new Map<string, Box>();
const running = new Map<string, { animation: Animation; from: Box; to: Box }>();

/** Where a running morph's background is now. */
function boxNow({ animation, from, to }: { animation: Animation; from: Box; to: Box }): Box {
  const t = animation.effect?.getComputedTiming().progress ?? 1;
  const at = (a: number, b: number) => a + (b - a) * t;
  return {
    x: at(from.x, to.x),
    y: at(from.y, to.y),
    width: at(from.width, to.width),
    height: at(from.height, to.height),
  };
}

/** Call after every render of the popup with id `id`; `open` is whether it's showing. */
export function resizeOwoTooltip(id: string, open: boolean): void {
  const popup = open ? document.getElementById(id) : null;
  if (popup === null) {
    shown.delete(id);
    running.get(id)?.animation.cancel();
    running.delete(id);
    return;
  }
  const previous = running.get(id);
  const from = previous === undefined ? shown.get(id) : boxNow(previous);
  // The positioner catches up with the new trigger and size before the next frame.
  requestAnimationFrame(() => {
    if (!popup.isConnected) return;
    const rect = popup.getBoundingClientRect();
    const to: Box = { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    shown.set(id, to);
    if (from === undefined) return;
    const moved =
      Math.abs(from.x - to.x) + Math.abs(from.y - to.y) > 0.5 ||
      Math.abs(from.width - to.width) + Math.abs(from.height - to.height) > 0.5;
    if (!moved || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    previous?.animation.cancel();
    const animation = popup.animate(
      [
        {
          top: `${from.y - to.y}px`,
          left: `${from.x - to.x}px`,
          width: `${from.width}px`,
          height: `${from.height}px`,
        },
        { top: "0px", left: "0px", width: `${to.width}px`, height: `${to.height}px` },
      ],
      { duration: DURATION_MS, easing: EASE, pseudoElement: "::before" },
    );
    const entry = { animation, from, to };
    running.set(id, entry);
    const settle = () => {
      if (running.get(id) === entry) running.delete(id);
    };
    animation.addEventListener("finish", settle);
    animation.addEventListener("cancel", settle);
    // The new text stays inside the moving box, fading in as it goes.
    const dx = from.x - to.x;
    const dy = from.y - to.y;
    const clip = `inset(${dy}px ${to.width - dx - from.width}px ${to.height - dy - from.height}px ${dx}px)`;
    popup.firstElementChild?.animate(
      [
        { clipPath: clip, opacity: 0 },
        { clipPath: "inset(0px 0px 0px 0px)", opacity: 1 },
      ],
      { duration: DURATION_MS, easing: EASE },
    );
  });
}
