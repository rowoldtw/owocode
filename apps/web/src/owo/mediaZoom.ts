// owo: an expanded image or video grows out of the thumbnail you clicked instead of appearing at
// once, and the dark backdrop fades in under it; closing shrinks it back into the thumbnail. Stock
// mounts the media dialog already open and unmounts it at once on close, so Base UI's starting and
// ending styles never run: the close plays on a copy left in its place.

const MEDIA = '[role="region"][aria-label], video';
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const DURATION_MS = 340;
const CLOSE_DURATION_MS = 280;
const SIZE_WAIT_MS = 250;

interface Open {
  readonly dialog: HTMLElement;
  readonly thumb: HTMLImageElement | HTMLVideoElement;
  readonly backdropColor: string;
  /** The media shown and where, as of the last input (the dialog is gone by the time it closes). */
  media: HTMLElement;
  rect: DOMRect;
}

export function startOwoMediaZoom(): void {
  let origin: { rect: DOMRect; at: number; thumb: HTMLImageElement | HTMLVideoElement } | null =
    null;
  let open: Open | null = null;

  // Closing comes from a click or a key; note what is on screen just before.
  const remember = () => {
    if (open === null || !open.dialog.isConnected) return;
    const media = open.dialog.querySelector<HTMLElement>(MEDIA);
    if (media === null) return;
    open.media = media;
    open.rect = media.getBoundingClientRect();
  };
  document.addEventListener("pointerdown", remember, { capture: true, passive: true });
  document.addEventListener("keydown", remember, { capture: true, passive: true });

  document.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return;
      const thumb =
        event.target instanceof HTMLImageElement || event.target instanceof HTMLVideoElement
          ? event.target
          : event.target
              .closest("button, [role='button']")
              ?.querySelector<HTMLImageElement | HTMLVideoElement>("img, video");
      if (!thumb || thumb.closest('[role="dialog"]')) return;
      origin = { rect: thumb.getBoundingClientRect(), at: performance.now(), thumb };
      watch();
    },
    { capture: true, passive: true },
  );

  // Watches the page only from a click on a thumbnail until its dialog has come and gone: an
  // observer left on would be handed every node the app adds, streamed messages included.
  let watching = false;
  const watch = () => {
    if (watching) return;
    watching = true;
    observer.observe(document.body, { childList: true, subtree: true });
  };
  const observer = new MutationObserver((records) => {
    if (open !== null && !open.dialog.isConnected) {
      const closed = open;
      open = null;
      zoomOut(closed);
    }
    if (origin === null || performance.now() - origin.at > 1000) {
      if (open === null) {
        observer.disconnect();
        watching = false;
      }
      return;
    }
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        const dialog = node.matches('[role="dialog"]')
          ? node
          : node.querySelector<HTMLElement>('[role="dialog"]');
        const media = dialog?.querySelector<HTMLElement>(MEDIA);
        if (!dialog || !media) continue;
        const { rect: from, thumb } = origin;
        origin = null;
        const backdrop = findBackdrop(dialog);
        open = {
          dialog,
          thumb,
          backdropColor: backdrop ? getComputedStyle(backdrop).backgroundColor : "",
          media,
          rect: from,
        };
        zoomIn(media, from, backdrop);
        requestAnimationFrame(() => requestAnimationFrame(remember));
        return;
      }
    }
  });
}

function findBackdrop(dialog: HTMLElement): Element | undefined {
  return [...(dialog.parentElement?.children ?? [])].find(
    (sibling) => sibling !== dialog && sibling.className.includes("bg-black/"),
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function zoomIn(media: HTMLElement, from: DOMRect, backdrop: Element | undefined) {
  if (reducedMotion()) return;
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

/** Shrinks a copy of the closed media back into its thumbnail, or fades it if that's gone. */
function zoomOut(closed: Open) {
  const from = closed.rect;
  if (reducedMotion() || from.width === 0 || from.height === 0) return;
  const layer = document.createElement("div");
  layer.style.cssText = "position:fixed;inset:0;z-index:2147483647;pointer-events:none;";
  const backdrop = document.createElement("div");
  backdrop.style.cssText = `position:absolute;inset:0;background:${closed.backdropColor || "transparent"};`;
  const copy = closed.media.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  copy.style.cssText += `;position:absolute;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;max-width:none;margin:0;overflow:hidden;`;
  layer.append(backdrop, copy);
  document.body.append(layer);

  const to = closed.thumb.isConnected ? closed.thumb.getBoundingClientRect() : null;
  const shownSrc = copy.querySelector("img")?.getAttribute("src");
  const sameMedia =
    closed.thumb instanceof HTMLVideoElement || shownSrc === closed.thumb.getAttribute("src");
  const onScreen =
    to !== null &&
    to.width > 0 &&
    to.bottom > 0 &&
    to.top < window.innerHeight &&
    to.right > 0 &&
    to.left < window.innerWidth;
  backdrop.animate({ opacity: [1, 0] }, { duration: 200, easing: "ease-out", fill: "forwards" });
  const animation =
    sameMedia && onScreen
      ? copy.animate(
          [
            { transformOrigin: "top left", transform: "none", opacity: 1 },
            {
              transformOrigin: "top left",
              transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`,
              opacity: 0.6,
              borderRadius: "6px",
            },
          ],
          { duration: CLOSE_DURATION_MS, easing: EASE, fill: "forwards" },
        )
      : copy.animate(
          { opacity: [1, 0], scale: [1, 0.96] },
          { duration: 200, easing: "ease-out", fill: "forwards" },
        );
  void animation.finished.finally(() => layer.remove());
}
