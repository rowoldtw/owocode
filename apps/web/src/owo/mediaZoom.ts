// owo: an expanded image or video grows out of the thumbnail you clicked instead of appearing at
// once, and the dark backdrop fades in under it. Stock mounts the media dialog already open, so
// Base UI's starting styles never run.

const MEDIA = '[role="region"][aria-label], video';
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const DURATION_MS = 340;
const SIZE_WAIT_MS = 250;

export function startOwoMediaZoom(): void {
  let origin: { rect: DOMRect; at: number } | null = null;

  document.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return;
      const thumb =
        event.target instanceof HTMLImageElement || event.target instanceof HTMLVideoElement
          ? event.target
          : event.target.closest("button, [role='button']")?.querySelector("img, video");
      if (!thumb || thumb.closest('[role="dialog"]')) return;
      origin = { rect: thumb.getBoundingClientRect(), at: performance.now() };
    },
    { capture: true, passive: true },
  );

  new MutationObserver((records) => {
    if (origin === null || performance.now() - origin.at > 1000) return;
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        const dialog = node.matches('[role="dialog"]')
          ? node
          : node.querySelector<HTMLElement>('[role="dialog"]');
        const media = dialog?.querySelector<HTMLElement>(MEDIA);
        if (!dialog || !media) continue;
        const from = origin.rect;
        origin = null;
        zoomIn(dialog, media, from);
        return;
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

function zoomIn(dialog: HTMLElement, media: HTMLElement, from: DOMRect) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const backdrop = [...(dialog.parentElement?.children ?? [])].find(
    (sibling) => sibling !== dialog && sibling.className.includes("bg-black/"),
  );
  backdrop?.animate({ opacity: [0, 1] }, { duration: 220, easing: "ease-out" });
  // Hidden until it has its final size: the image sizes itself once it loads.
  media.style.opacity = "0";
  let lastWidth = -1;
  const started = performance.now();
  const settle = () => {
    const to = media.getBoundingClientRect();
    const settled = to.width > 0 && to.width === lastWidth;
    if (!settled && performance.now() - started < SIZE_WAIT_MS) {
      lastWidth = to.width;
      requestAnimationFrame(settle);
      return;
    }
    media.style.opacity = "";
    if (to.width === 0 || to.height === 0) return;
    const scaleX = from.width / to.width;
    const scaleY = from.height / to.height;
    media.animate(
      [
        {
          transformOrigin: "top left",
          transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scaleX}, ${scaleY})`,
          opacity: 0.6,
          borderRadius: "6px",
        },
        { transformOrigin: "top left", transform: "none", opacity: 1 },
      ],
      { duration: DURATION_MS, easing: EASE },
    );
  };
  requestAnimationFrame(settle);
}
