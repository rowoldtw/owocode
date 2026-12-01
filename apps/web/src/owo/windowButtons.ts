// owo: the traffic lights travel with the sidebar. They show while the sidebar is uncovered and
// hide the moment the gliding page reaches them, so the page never slides under them.

interface OwoBridge {
  readonly setWindowButtonsVisible: (visible: boolean) => void;
}

// Right edge of the traffic lights (16px inset + three 12px buttons + gaps), plus breathing room.
const WINDOW_BUTTONS_RIGHT_EDGE = 84;
const TRANSITION_SLACK_MS = 150;
// Only the sidebar's own state changes can move the page edge; ignore every other data-state
// (menus, tooltips, collapsibles) so idle UI never starts a frame loop.
const SIDEBAR_STATE_TARGETS = '[data-slot="sidebar"], [data-slot="sidebar-wrapper"]';

function panelAnimationMs(): number {
  const host = document.querySelector<HTMLElement>("[data-panel-animations]");
  if (host?.dataset.panelAnimations !== "true") return 0;
  const ms = Number.parseFloat(
    getComputedStyle(host).getPropertyValue("--panel-animation-duration"),
  );
  return Number.isFinite(ms) ? ms : 0;
}

export function startOwoWindowButtons(): void {
  const bridge = (window as { owoBridge?: OwoBridge }).owoBridge;
  if (bridge === undefined) return;

  let lastVisible: boolean | null = null;
  const sync = () => {
    const page = document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]');
    const hasSidebar = document.querySelector('[data-slot="sidebar"]') !== null;
    // Pages without a sidebar (onboarding, pairing) keep the lights.
    const visible =
      !hasSidebar || page === null || page.getBoundingClientRect().left > WINDOW_BUTTONS_RIGHT_EDGE;
    if (visible === lastVisible) return;
    lastVisible = visible;
    bridge.setWindowButtonsVisible(visible);
  };

  // Follow the page edge frame by frame while it moves: a toggle's animation, or a drag-resize.
  let followUntil = 0;
  let frame = 0;
  const follow = () => {
    sync();
    const dragging = document.querySelector("[data-sidebar-drag-state]") !== null;
    frame = dragging || performance.now() < followUntil ? requestAnimationFrame(follow) : 0;
  };
  const followMotion = () => {
    followUntil = performance.now() + panelAnimationMs() + TRANSITION_SLACK_MS;
    if (frame === 0) frame = requestAnimationFrame(follow);
  };

  new MutationObserver((records) => {
    if (records.some((record) => (record.target as Element).matches(SIDEBAR_STATE_TARGETS))) {
      followMotion();
    }
  }).observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-state", "data-sidebar-state", "data-sidebar-drag-state"],
  });
  window.addEventListener("resize", followMotion);

  // Attribute changes don't fire for a freshly mounted sidebar, so sync once it first appears
  // (it may start collapsed). Gives up quietly on pages that never show one.
  const bootUntil = performance.now() + 10_000;
  const boot = () => {
    if (document.querySelector('[data-slot="sidebar"]') !== null) followMotion();
    else if (performance.now() < bootUntil) requestAnimationFrame(boot);
  };
  sync();
  boot();
}
