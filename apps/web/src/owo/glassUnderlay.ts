// owo: glass popups (menus, popovers, tooltips, dialogs) blur what's behind them, which only
// hides it over an opaque backdrop; over the see-through window Chromium leaves a crisp copy.
// While one is open, a patch of page color in its shape sits beneath the whole page (owo.css
// styles [data-owo-glass-underlays]), so it blurs a solid backdrop. Only portaled popups count.

const GLASS = ".surface-glass, .dropdown-glass, .dialog-glass, .alert-glass";

function effectiveOpacity(element: Element): number {
  let opacity = 1;
  for (
    let node: Element | null = element;
    node && node !== document.body;
    node = node.parentElement
  ) {
    opacity *= Number.parseFloat(getComputedStyle(node).opacity) || 0;
  }
  return opacity;
}

export function startOwoGlassUnderlay(): void {
  const layer = document.createElement("div");
  layer.dataset.owoGlassUnderlays = "";
  layer.setAttribute("aria-hidden", "true");
  document.body.prepend(layer);
  const patches = new Map<Element, HTMLElement>();
  let frame = 0;

  const portaledGlass = () => {
    const found = new Set<Element>();
    for (const child of document.body.children) {
      if (child.id === "root" || child === layer) continue;
      if (child.matches(GLASS)) found.add(child);
      for (const element of child.querySelectorAll(GLASS)) found.add(element);
    }
    return found;
  };

  // Popups move and animate (scale, fade) while open, so follow them frame by frame, and only
  // while any are open.
  const sync = () => {
    frame = 0;
    const popups = portaledGlass();
    for (const [popup, patch] of patches) {
      if (popups.has(popup)) continue;
      patch.remove();
      patches.delete(popup);
    }
    // Measure every popup before moving any patch: a write between two reads would have the
    // browser lay the page out again for each popup.
    const placed = [...popups].map((popup) => {
      const rect = popup.getBoundingClientRect();
      const style = getComputedStyle(popup);
      // A patch follows a frame behind, so it would trail a moving popup: show it once settled.
      const settled = popup.getAnimations().length === 0;
      const shown =
        settled && rect.width > 0 && style.visibility !== "hidden" && style.display !== "none";
      return {
        popup,
        rect,
        radius: style.borderTopLeftRadius,
        opacity: shown ? String(effectiveOpacity(popup)) : "0",
      };
    });
    for (const { popup, rect, radius, opacity } of placed) {
      let patch = patches.get(popup);
      if (patch === undefined) {
        patch = document.createElement("div");
        layer.append(patch);
        patches.set(popup, patch);
      }
      patch.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
      patch.style.width = `${rect.width}px`;
      patch.style.height = `${rect.height}px`;
      patch.style.borderRadius = radius;
      patch.style.opacity = opacity;
    }
    if (patches.size > 0) frame = requestAnimationFrame(sync);
  };
  const schedule = () => {
    if (frame === 0) frame = requestAnimationFrame(sync);
  };

  // Portals mount as children of <body>; watch those (not the app in #root, which changes
  // constantly) for popups opening, closing and toggling.
  const portals = new MutationObserver(schedule);
  const watchPortals = () => {
    portals.disconnect();
    portals.observe(document.body, { childList: true });
    for (const child of document.body.children) {
      if (child.id === "root" || child === layer) continue;
      portals.observe(child, { childList: true, subtree: true, attributes: true });
    }
    schedule();
  };
  new MutationObserver(watchPortals).observe(document.body, { childList: true });
  watchPortals();
}
