// @effect-diagnostics globalTimers:off -- A plain DOM poll that re-finds the composer across routes, outside any Effect fiber.
// owo: the composer frosts the messages behind it with backdrop-filter, which only hides them
// when the backdrop is opaque. Under vibrancy the page is translucent, so Chromium leaves a
// crisp copy showing through. A patch of the page color in the composer card's exact shape sits
// under the messages (owo.css styles [data-owo-composer-underlay]), so the card frosts a solid
// backdrop like stock and nothing outside the card changes.

import { observeResize } from "../lib/observeResize";

const REATTACH_INTERVAL_MS = 500;

export function startOwoComposerUnderlay(): void {
  let shell: HTMLElement | null = null;
  let host: HTMLElement | null = null;
  const patch = document.createElement("div");
  patch.dataset.owoComposerUnderlay = "";
  patch.setAttribute("aria-hidden", "true");

  const update = () => {
    if (shell === null || host === null || !shell.isConnected || !host.isConnected) return;
    const card = shell.getBoundingClientRect();
    const box = host.getBoundingClientRect();
    // The frosted surface is the shell's ::before; match its rounded corners.
    patch.style.borderRadius = getComputedStyle(shell, "::before").borderTopLeftRadius;
    patch.style.transform = `translate(${card.left - box.left}px, ${card.top - box.top}px)`;
    patch.style.width = `${card.width}px`;
    patch.style.height = `${card.height}px`;
  };
  let stopObserving: (() => void) | null = null;

  const attach = () => {
    const nextShell = document.querySelector<HTMLElement>('[data-slot="composer-shell"]');
    const nextHost =
      document.querySelector<HTMLElement>(".messages-timeline-scroll")?.parentElement ?? null;
    if (nextShell === shell && nextHost === host && patch.parentElement === host) return;
    stopObserving?.();
    stopObserving = null;
    shell = nextShell;
    host = nextHost;
    if (shell === null || host === null) {
      patch.remove();
      return;
    }
    // Appended last so React's own children keep their positions; z-index puts it underneath.
    host.append(patch);
    stopObserving = observeResize([shell, host], update);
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
