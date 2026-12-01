// @effect-diagnostics globalTimers:off -- A plain DOM poll that re-finds the composer across routes, outside any Effect fiber.
// owo: the composer frosts the messages behind it with backdrop-filter, which only hides them
// when the backdrop is opaque. Under vibrancy the page is translucent, so Chromium leaves a
// crisp copy showing through. Paint the page color behind the messages exactly under the
// composer card (owo.css reads these vars) so it frosts a solid backdrop, like stock.

import { observeResize } from "../lib/observeResize";

const REATTACH_INTERVAL_MS = 500;

export function startOwoComposerUnderlay(): void {
  let shell: HTMLElement | null = null;
  let host: HTMLElement | null = null;

  const update = () => {
    if (shell === null || host === null || !shell.isConnected || !host.isConnected) return;
    const card = shell.getBoundingClientRect();
    const box = host.getBoundingClientRect();
    host.style.setProperty("--owo-composer-left", `${card.left - box.left}px`);
    host.style.setProperty("--owo-composer-width", `${card.width}px`);
    host.style.setProperty("--owo-composer-cover", `${Math.max(0, box.bottom - card.top)}px`);
  };
  let stopObserving: (() => void) | null = null;

  const attach = () => {
    const nextShell = document.querySelector<HTMLElement>('[data-slot="composer-shell"]');
    const nextHost =
      document.querySelector<HTMLElement>(".messages-timeline-scroll")?.parentElement ?? null;
    if (nextShell === shell && nextHost === host) return;
    stopObserving?.();
    stopObserving = null;
    shell = nextShell;
    host = nextHost;
    if (shell === null || host === null) return;
    stopObserving = observeResize([shell, host], update);
    update();
  };

  window.setInterval(attach, REATTACH_INTERVAL_MS);
  attach();
}
