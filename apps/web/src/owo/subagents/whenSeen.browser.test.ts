import { describe, expect, it, vi } from "vite-plus/test";

import { whenSeen } from "./whenSeen";

/** Resolves after the browser has delivered this frame's intersection changes. */
const intersectionsDelivered = (element: Element) =>
  new Promise<void>((resolve) => {
    const clock = new IntersectionObserver(() => {
      clock.disconnect();
      resolve();
    });
    clock.observe(element);
  });

function scrollArea() {
  const area = document.createElement("div");
  area.dataset.slot = "scroll-area-viewport";
  area.style.cssText = "height: 100px; overflow: auto;";
  const spacer = document.createElement("div");
  spacer.style.height = "1000px";
  const row = document.createElement("div");
  row.style.height = "20px";
  area.append(spacer, row);
  document.body.append(area);
  return { area, row, [Symbol.dispose]: () => area.remove() };
}

describe("whenSeen", () => {
  it("waits for the element to near its scroll area's view, then calls back once", async () => {
    using fixture = scrollArea();
    const { area, row } = fixture;
    const seen = vi.fn();
    whenSeen(row, seen);
    await intersectionsDelivered(row);
    expect(seen).not.toHaveBeenCalled();

    // Still a screen away from showing: within the margin.
    area.scrollTop = 820;
    await intersectionsDelivered(row);
    expect(seen).toHaveBeenCalledTimes(1);

    area.scrollTop = 0;
    await intersectionsDelivered(row);
    area.scrollTop = 920;
    await intersectionsDelivered(row);
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("never calls back after giving up", async () => {
    using fixture = scrollArea();
    const { area, row } = fixture;
    const seen = vi.fn();
    const giveUp = whenSeen(row, seen);
    await intersectionsDelivered(row);
    giveUp();
    area.scrollTop = 920;
    await intersectionsDelivered(row);
    expect(seen).not.toHaveBeenCalled();
  });
});
