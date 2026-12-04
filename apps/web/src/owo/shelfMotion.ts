// owo: the Working, Snoozed and Settled shelves open with their rows growing in under the header
// and close with them folding away, instead of jumping (Sidebar.tsx's own list motion sits shelf
// toggles out). Closing folds the rows first and only then drops them; toggling again midway
// turns it around.
import { flushSync } from "react-dom";

const DURATION_MS = 220;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

type Shelf = "working" | "snoozed" | "settled";
const running = new Map<Shelf, { readonly opening: boolean; readonly animations: Animation[] }>();

/** The shelf's row items, less the open thread's, which stays when the shelf is closed. */
function foldingRows(shelf: Shelf) {
  const rows = new Set<HTMLElement>();
  for (const row of document.querySelectorAll<HTMLElement>(
    `[data-sidebar-parent="shelf:${shelf}"]`,
  )) {
    const item = row.closest("li");
    if (item !== null && row.getAttribute("aria-current") !== "page") rows.add(item);
  }
  return [...rows];
}

/** The size a row folds from or grows to, as keyframe values. */
function openFrame(item: HTMLElement): Keyframe {
  const style = getComputedStyle(item);
  return {
    height: `${item.offsetHeight}px`,
    paddingTop: style.paddingTop,
    paddingBottom: style.paddingBottom,
    marginTop: style.marginTop,
    marginBottom: style.marginBottom,
    opacity: 1,
  };
}
const FOLDED: Keyframe = {
  height: "0px",
  paddingTop: "0px",
  paddingBottom: "0px",
  marginTop: "0px",
  marginBottom: "0px",
  opacity: 0,
};

function animateRows(rows: HTMLElement[], opening: boolean) {
  return rows.map((item) => {
    const open = openFrame(item);
    item.style.overflow = "clip";
    const animation = item.animate(opening ? [FOLDED, open] : [open, FOLDED], {
      duration: DURATION_MS,
      easing: EASE,
      fill: "forwards",
    });
    const release = () => {
      animation.cancel();
      item.style.overflow = "";
    };
    animation.addEventListener("cancel", () => {
      item.style.overflow = "";
    });
    if (opening) void animation.finished.then(release, () => {});
    return animation;
  });
}

/** Toggles a shelf (`toggle` flips its state) with its rows folding or growing. */
export function toggleOwoShelf(shelf: Shelf, expanded: boolean, toggle: () => void): void {
  const previous = running.get(shelf);
  running.delete(shelf);
  // Still closing, so still open: the rows grow back from where they are.
  if (previous !== undefined && !previous.opening) {
    for (const animation of previous.animations) {
      animation.reverse();
      void animation.finished.then(
        () => animation.cancel(),
        () => {},
      );
    }
    return;
  }
  for (const animation of previous?.animations ?? []) animation.cancel();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return toggle();

  if (!expanded) {
    flushSync(toggle);
    const animations = animateRows(foldingRows(shelf), true);
    if (animations.length === 0) return;
    running.set(shelf, { opening: true, animations });
    void Promise.all(animations.map((animation) => animation.finished)).then(
      () => running.delete(shelf),
      () => {},
    );
    return;
  }

  const animations = animateRows(foldingRows(shelf), false);
  if (animations.length === 0) return toggle();
  const entry = { opening: false, animations };
  running.set(shelf, entry);
  void Promise.all(animations.map((animation) => animation.finished)).then(
    () => {
      if (running.get(shelf) !== entry) return;
      running.delete(shelf);
      flushSync(toggle);
      for (const animation of animations) animation.cancel();
    },
    () => {},
  );
}
