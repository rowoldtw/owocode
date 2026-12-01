// owo: the user's panel animation length (Settings → Appearance → Panel animations), or 0 when
// animations are off or reduced motion applies. Read from the sidebar wrapper, which carries it.
export function panelAnimationMs(): number {
  const host = document.querySelector<HTMLElement>("[data-panel-animations]");
  if (host?.dataset.panelAnimations !== "true") return 0;
  const ms = Number.parseFloat(
    getComputedStyle(host).getPropertyValue("--panel-animation-duration"),
  );
  return Number.isFinite(ms) ? ms : 0;
}
