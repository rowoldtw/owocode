import { describe, expect, it } from "vite-plus/test";

import {
  BRACKETED_GESTURE_END_MS,
  createSpaceGesture,
  EDGE_LEAN_PX,
  GESTURE_END_MS,
  SWITCH_DISTANCE,
  type SwipeFrame,
} from "./spaceGesture";

const both = () => true;
const onlyPrevious = (d: "next" | "previous") => d === "previous";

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

/** macOS momentum: each event a near-constant fraction of the last. */
function momentum(from: number, count: number, ratio = 0.88): number[] {
  return Array.from({ length: count }, (_, index) => from * ratio ** (index + 1));
}

const commits = (frames: (SwipeFrame | null)[]) =>
  frames.flatMap((frame) => (frame?.commit ? [frame.commit] : []));

describe("createSpaceGesture", () => {
  it("leans towards the next space and switches once the swipe goes far enough", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [30, 30, 30, 30], 0);
    expect(frames[0]?.lean).toBeLessThan(0);
    expect(frames[0]?.toward).toBe("next");
    expect(commits(frames)).toEqual(["next"]);
  });

  it("switches once per swipe, ignoring the rest of the push and all its momentum", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    gesture.begin();
    const { frames } = swipe(gesture, [40, 40, 40, 40, 40, ...momentum(40, 30)], 0);
    expect(commits(frames)).toEqual(["next"]);
  });

  it("goes straight back when the fingers reverse, without lifting", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    gesture.begin();
    const { frames } = swipe(gesture, [50, 50, -45, -45, -45], 0);
    expect(commits(frames)).toEqual(["next", "previous"]);
  });

  it("starts a new swipe on the next touch, even while the last one's momentum runs", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    gesture.begin();
    let { frames, end } = swipe(gesture, [50, 50, ...momentum(50, 4)], 0);
    expect(commits(frames)).toEqual(["next"]);
    gesture.end();
    gesture.begin();
    ({ frames, end } = swipe(gesture, [50, 50], end));
    expect(commits(frames)).toEqual(["next"]);
  });

  it("follows the touch even when the begin signal lands after the first events", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    const { end } = swipe(gesture, [30, 30], 0);
    gesture.begin();
    const { frames } = swipe(gesture, [40], end);
    expect(commits(frames)).toEqual(["next"]);
  });

  it("keeps going through a pause while the fingers stay down", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    gesture.begin();
    const { end } = swipe(gesture, [30, 30], 0);
    const { frames } = swipe(gesture, [5, 30], end + 600);
    expect(commits(frames)).toEqual(["next"]);
  });

  it("doesn't start on a mostly vertical scroll, for the rest of that scroll", () => {
    const gesture = createSpaceGesture();
    expect(gesture.wheel(4, 20, 16, both)).toBeNull();
    const { frames } = swipe(gesture, [40, 40, 40], 16);
    expect(frames.every((frame) => frame === null)).toBe(true);
  });

  it("without begin/end signals, a quiet gap ends the swipe", () => {
    const gesture = createSpaceGesture();
    const { end } = swipe(gesture, [SWITCH_DISTANCE / 2], 0);
    const { frames } = swipe(gesture, [SWITCH_DISTANCE / 2 - 1], end + GESTURE_END_MS + 1);
    expect(commits(frames)).toEqual([]);
  });
});

describe("createSpaceGesture at the first and last space", () => {
  it("rubber-bands instead of switching", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, Array<number>(20).fill(40), 0, onlyPrevious);
    expect(commits(frames)).toEqual([]);
    const last = frames.at(-1);
    expect(last?.toward).toBeNull();
    expect(Math.abs(last?.lean ?? 0)).toBeGreaterThan(EDGE_LEAN_PX / 2);
    expect(Math.abs(last?.lean ?? 0)).toBeLessThan(EDGE_LEAN_PX);
  });

  it("doesn't pull for a nudge", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [6, 6], 0, onlyPrevious);
    expect(Math.abs(frames.at(-1)?.lean ?? 1)).toBe(0);
  });

  it("lets go when momentum carries into it, and ignores the rest of that momentum", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    gesture.begin();
    const { frames } = swipe(gesture, [30, 30, ...momentum(30, 20)], 0, onlyPrevious);
    expect(frames.some((frame) => frame?.settle)).toBe(true);
    expect(frames.at(-1)).toBeNull();
  });

  it("turns straight back from an edge pull", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, [40, 40, 40, 40, -35, -35, -35], 0, onlyPrevious);
    expect(commits(frames)).toEqual(["previous"]);
  });
});
