import { describe, expect, it } from "vite-plus/test";

import {
  createSpaceGesture,
  EDGE_LEAN_PX,
  GESTURE_END_MS,
  SWITCH_DISTANCE,
  type SwipeFrame,
} from "./spaceGesture";

const both = () => true;

/** Feeds sideways deltas 16ms apart, returning every frame. */
function swipe(
  gesture: ReturnType<typeof createSpaceGesture>,
  deltas: number[],
  start: number,
  hasSpace: (direction: "next" | "previous") => boolean = both,
): { frames: (SwipeFrame | null)[]; end: number } {
  let t = start;
  const frames = deltas.map((dx) => {
    t += 16;
    return gesture.wheel(dx, 0, t, hasSpace);
  });
  return { frames, end: t };
}

const commits = (frames: (SwipeFrame | null)[]) =>
  frames.flatMap((frame) => (frame?.commit ? [frame.commit] : []));

describe("createSpaceGesture", () => {
  it("leans towards the next space and switches once the swipe goes far enough", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [30, 30, 30], 0);
    expect(frames[0]?.lean).toBeLessThan(0);
    expect(frames[0]?.toward).toBe("next");
    expect(commits(frames)).toEqual(["next"]);
  });

  it("ignores the rest of the push and its momentum after switching", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [40, 40, 40, 30, 22, 16, 11, 8, 5, 3, 2, 1, 1], 0);
    expect(commits(frames)).toEqual(["next"]);
  });

  it("goes straight back when the fingers reverse, without lifting", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [50, 50, -45, -45, -45], 0);
    expect(commits(frames)).toEqual(["next", "previous"]);
  });

  it("treats a fresh push the same way after the momentum dies down as a new swipe", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [50, 50, 20, 10, 4, 2, 6, 20, 40, 40, 40], 0);
    expect(commits(frames)).toEqual(["next", "next"]);
  });

  it("keeps going through a short pause or a little vertical drift", () => {
    const gesture = createSpaceGesture();
    let { end } = swipe(gesture, [30, 30], 0);
    // a pause shorter than the end of the gesture
    end += GESTURE_END_MS - 40;
    expect(gesture.wheel(5, 8, end, both)?.toward).toBe("next");
    const { frames } = swipe(gesture, [30], end);
    expect(commits(frames)).toEqual(["next"]);
  });

  it("doesn't start on a mostly vertical scroll", () => {
    const gesture = createSpaceGesture();
    expect(gesture.wheel(4, 20, 16, both)).toBeNull();
  });

  it("rubber-bands at the last space instead of switching", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, Array<number>(20).fill(40), 0, (d) => d === "previous");
    expect(commits(frames)).toEqual([]);
    const last = frames.at(-1);
    expect(last?.toward).toBeNull();
    expect(Math.abs(last?.lean ?? 0)).toBeGreaterThan(EDGE_LEAN_PX / 2);
    expect(Math.abs(last?.lean ?? 0)).toBeLessThan(EDGE_LEAN_PX);
  });

  it("starts over after a long pause", () => {
    const gesture = createSpaceGesture();
    const { end } = swipe(gesture, [SWITCH_DISTANCE / 2], 0);
    const { frames } = swipe(gesture, [SWITCH_DISTANCE / 2 - 1], end + GESTURE_END_MS + 1);
    expect(commits(frames)).toEqual([]);
  });
});

describe("createSpaceGesture edges and momentum", () => {
  const onlyPrevious = (d: "next" | "previous") => d === "previous";

  it("doesn't pull at the edge for a nudge", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [6, 6], 0, onlyPrevious);
    expect(Math.abs(frames.at(-1)?.lean ?? 1)).toBe(0);
  });

  it("lets go of the edge when momentum carries into it", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [20, 20, 18, 14, 10, 7, 5, 3, 2, 1], 0, onlyPrevious);
    expect(frames.some((frame) => frame?.settle)).toBe(true);
    // the rest of that momentum is ignored
    expect(frames.at(-1)).toBeNull();
  });

  it("turns straight back from an edge pull", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [40, 40, 40, 40, -30, -30, -30], 0, onlyPrevious);
    expect(commits(frames)).toEqual(["previous"]);
  });

  it("doesn't let continued pushing after a switch count as a new swipe", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [45, 45, 10, 25, 8, 30, 12, 35], 0);
    expect(commits(frames)).toEqual(["next"]);
  });
});
