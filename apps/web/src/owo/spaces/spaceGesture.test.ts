import { describe, expect, it } from "vite-plus/test";

import {
  BRACKETED_GESTURE_END_MS,
  createSpaceGesture,
  GESTURE_END_MS,
  SWITCH_DISTANCE,
  type SwipeFrame,
} from "./spaceGesture";

const both = () => true;
const onlyPrevious = (d: "next" | "previous") => d === "previous";
const step = SWITCH_DISTANCE / 4;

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

describe("createSpaceGesture", () => {
  it("shows progress, arms at the switch point and switches only on lift", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    gesture.begin();
    const { frames } = swipe(gesture, [step, step, step, step], 0);
    expect(frames[0]?.progress).toBeGreaterThan(0);
    expect(frames[0]?.toward).toBe("next");
    expect(frames[2]?.armed).toBe(false);
    expect(frames[3]?.armed).toBe(true);
    expect(gesture.end()).toBe("next");
  });

  it("lets go as soon as an armed swipe starts coasting, ignoring the rest of the coast", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    gesture.begin();
    const coast = Array.from({ length: 8 }, (_, index) => 40 * 0.85 ** (index + 1));
    const { frames, end } = swipe(gesture, [40, 40, 40, 40, ...coast], 0);
    const releasedAt = frames.findIndex((frame) => frame?.released);
    expect(releasedAt).toBeGreaterThan(3);
    expect(gesture.release()).toBe("next");
    const { frames: rest } = swipe(gesture, coast, end);
    expect(rest.every((frame) => frame === null)).toBe(true);
  });

  it("switches when lifted a quarter of the way or more", () => {
    const gesture = createSpaceGesture();
    swipe(gesture, [step / 2, step / 2, step / 2], 0);
    expect(gesture.end()).toBe("next");
  });

  it("doesn't switch on a nudge", () => {
    const gesture = createSpaceGesture();
    swipe(gesture, [10, 10, 10], 0);
    expect(gesture.end()).toBeNull();
  });

  it("disarms when the fingers swipe back before lifting", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    const { frames } = swipe(gesture, [step, step, step, step, step, -step, -step], 0);
    expect(frames.at(-1)?.armed).toBe(false);
    expect(gesture.end()).toBeNull();
  });

  it("keeps going through a pause while the fingers stay down", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    gesture.begin();
    const { end } = swipe(gesture, [step, step], 0);
    swipe(gesture, [step, step], end + 600);
    expect(gesture.end()).toBe("next");
  });

  it("follows the touch even when the begin signal lands after the first events", () => {
    const gesture = createSpaceGesture({ endAfterMs: BRACKETED_GESTURE_END_MS });
    const { end } = swipe(gesture, [step, step], 0);
    gesture.begin();
    swipe(gesture, [step, step], end);
    expect(gesture.end()).toBe("next");
  });

  it("doesn't start on a mostly vertical scroll, for the rest of that scroll", () => {
    const gesture = createSpaceGesture();
    expect(gesture.wheel(4, 20, 16, both)).toBeNull();
    const { frames } = swipe(gesture, [40, 40, 40], 16);
    expect(frames.every((frame) => frame === null)).toBe(true);
    expect(gesture.end()).toBeNull();
  });

  it("without begin/end signals, a quiet gap starts a fresh swipe", () => {
    const gesture = createSpaceGesture();
    const { end } = swipe(gesture, [step, step], 0);
    const { frames } = swipe(gesture, [step], end + GESTURE_END_MS + 1);
    expect(frames[0]?.progress).toBeCloseTo(0.25);
  });
});

describe("createSpaceGesture at the first and last space", () => {
  it("shows nothing and doesn't switch", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, Array<number>(20).fill(40), 0, onlyPrevious);
    expect(
      frames.every((frame) => frame === null || (frame.progress === 0 && frame.toward === null)),
    ).toBe(true);
    expect(gesture.end()).toBeNull();
  });

  it("gives a little, less the further it's pulled", () => {
    const gesture = createSpaceGesture();
    const { frames } = swipe(gesture, Array<number>(20).fill(40), 0, onlyPrevious);
    const overscroll = frames.map((frame) => frame?.overscroll ?? 0);
    expect(overscroll.at(-1)).toBeGreaterThan(overscroll[2] ?? 0);
    expect(overscroll.at(-1)).toBeLessThan(28);
  });

  it("arms straight away when turning back from the end", () => {
    const gesture = createSpaceGesture();
    swipe(gesture, [40, 40, 40, 40, -step, -step, -step, -step], 0, onlyPrevious);
    expect(gesture.end()).toBe("previous");
  });
});
