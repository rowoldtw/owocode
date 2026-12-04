// owo: the shared tooltip (one popup for many triggers, as along the sidebar's footer) grows or
// shrinks to the next trigger's content while it glides there, instead of snapping to size. The
// content is laid out at its new size at once; only the box catches up, clipping it meanwhile.

const DURATION_MS = 150;
/** The positioner's own glide (Tailwind's default transition curve). */
const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";

interface Size {
  readonly width: number;
  readonly height: number;
}
const shown = new Map<string, Size>();
const running = new Map<string, Animation>();

/** Call after every render of the popup with id `id`; `open` is whether it's showing. */
export function resizeOwoTooltip(id: string, open: boolean): void {
  const popup = open ? document.getElementById(id) : null;
  if (popup === null) {
    shown.delete(id);
    running.get(id)?.cancel();
    return;
  }
  const previous = running.get(id);
  // Mid-resize, it starts from where the box is now.
  const from: Size | undefined =
    previous === undefined
      ? shown.get(id)
      : { width: popup.offsetWidth, height: popup.offsetHeight };
  previous?.cancel();
  const to = { width: popup.offsetWidth, height: popup.offsetHeight };
  shown.set(id, to);
  if (from === undefined || (from.width === to.width && from.height === to.height)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const content = popup.firstElementChild instanceof HTMLElement ? popup.firstElementChild : null;
  content?.style.setProperty("width", `${content.offsetWidth}px`);
  popup.style.overflow = "clip";
  const animation = popup.animate(
    [
      { width: `${from.width}px`, height: `${from.height}px` },
      { width: `${to.width}px`, height: `${to.height}px` },
    ],
    { duration: DURATION_MS, easing: EASE },
  );
  running.set(id, animation);
  const settle = () => {
    if (running.get(id) === animation) running.delete(id);
    content?.style.removeProperty("width");
    popup.style.overflow = "";
  };
  animation.addEventListener("finish", settle);
  animation.addEventListener("cancel", settle);
}
