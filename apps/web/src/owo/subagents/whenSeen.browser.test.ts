import { describe, expect, it, vi } from "vite-plus/test";

import { whenSeen } from "./whenSeen";

// Rows in one scroll area share an observer, which reports a frame's changes for all of them in
// one go. So once a row that should be seen has been, a row that hasn't been was looked at too.
function scrollArea() {
  const area = document.createElement("div");
  area.dataset.slot = "scroll-area-viewport";
  area.style.cssText = "height: 100px; overflow: auto;";
  const row = (height: number) => {
    const element = document.createElement("div");
    element.style.height = `${height}px`;
    return element;
  };
  const near = row(20);
  const spacer = row(1000);
  const far = row(20);
  const farToo = row(20);
  area.append(near, spacer, far, farToo);
  document.body.append(area);
  return { area, near, far, farToo, [Symbol.dispose]: () => area.remove() };
}

describe("whenSeen", () => {
  it("waits for the element to near its scroll area's view, then calls back once", async () => {
    using fixture = scrollArea();
    const { area, near, far } = fixture;
    const seenFar = vi.fn();
    const seenNear = vi.fn();
    whenSeen(far, seenFar);
    whenSeen(near, seenNear);
    await vi.waitFor(() => expect(seenNear).toHaveBeenCalledTimes(1));
    expect(seenFar).not.toHaveBeenCalled();

    // Still most of a screen from showing: within the margin.
    area.scrollTop = 840;
    await vi.waitFor(() => expect(seenFar).toHaveBeenCalledTimes(1));
    expect(seenNear).toHaveBeenCalledTimes(1);
  });

  it("never calls back after giving up", async () => {
    using fixture = scrollArea();
    const { area, far, farToo } = fixture;
    const seenFar = vi.fn();
    const seenFarToo = vi.fn();
    whenSeen(far, seenFar)();
    whenSeen(farToo, seenFarToo);
    area.scrollTop = 940;
    await vi.waitFor(() => expect(seenFarToo).toHaveBeenCalledTimes(1));
    expect(seenFar).not.toHaveBeenCalled();
  });
});
