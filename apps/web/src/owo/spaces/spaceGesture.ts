// owo: the sideways-swipe tracker behind spaces, free of the DOM so it can be tested. Pauses and
// vertical drift mid-swipe don't end it; after a switch, momentum is ignored until the fingers
// reverse or push again (momentum only slows, a new push speeds up); with nothing that way the
// list rubber-bands.

export type SwipeDirection = "next" | "previous";

/** Sideways wheel travel (px) that switches a space. */
export const SWITCH_DISTANCE = 90;
/** How far the list leans with the fingers on the way to a switch. */
const MAX_LEAN_PX = 36;
/** How far the list can be pulled past the first or last space. */
export const EDGE_LEAN_PX = 22;
/** No wheel events for this long ends the swipe. */
export const GESTURE_END_MS = 220;
/** Travel past the first or last space before the list starts to give. */
const EDGE_DEAD_ZONE = 14;
/** A gap this long (ms) between events means the fingers lifted and came back. */
const LULL_MS = 70;

export interface SwipeFrame {
  /** px to shift the list: negative is left. */
  readonly lean: number;
  /** 0–1, how close the swipe is to switching (0 when there's nothing to switch to). */
  readonly progress: number;
  /** The space being swiped towards, when there is one. */
  readonly toward: SwipeDirection | null;
  /** Set on the event that switches. */
  readonly commit: SwipeDirection | null;
  /** Ease the list back rather than snapping it (the edge pull let go). */
  readonly settle: boolean;
}

/** Apple-style rubber band: follows at first, then stiffens towards `limit`. */
function rubberBand(distance: number, limit: number): number {
  return limit * (1 - 1 / (distance / limit + 1));
}

export function createSpaceGesture() {
  let travel = 0;
  let lastAt = Number.NEGATIVE_INFINITY;
  let lastAbs = 0;
  let slowing = 0;
  let active = false;
  // After a switch (or the edge pull letting go), the push it belongs to and its momentum are
  // ignored; a lull followed by a new push the same way, or a reversal, starts afresh.
  let spent: SwipeDirection | null = null;
  let lull = false;

  const reset = () => {
    travel = 0;
    lastAbs = 0;
    slowing = 0;
    active = false;
    spent = null;
    lull = false;
  };
  const frame = (partial: Partial<SwipeFrame>): SwipeFrame => ({
    lean: 0,
    progress: 0,
    toward: null,
    commit: null,
    settle: false,
    ...partial,
  });

  return {
    /**
     * One wheel event. Returns null when it isn't part of a swipe (or is spent momentum), so the
     * caller leaves things as they are.
     */
    wheel(
      deltaX: number,
      deltaY: number,
      timeStamp: number,
      hasSpace: (direction: SwipeDirection) => boolean,
    ): SwipeFrame | null {
      const gap = timeStamp - lastAt;
      if (gap > GESTURE_END_MS) reset();
      // Starting takes a clearly sideways push; once going, any sideways movement counts.
      if (!active && (Math.abs(deltaX) < 2 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.5)) {
        return null;
      }
      lastAt = timeStamp;
      if (deltaX === 0) return null;
      active = true;

      const abs = Math.abs(deltaX);
      const pushing: SwipeDirection = deltaX > 0 ? "next" : "previous";
      slowing = abs < lastAbs ? slowing + 1 : 0;
      if (spent !== null) {
        if (gap > LULL_MS || abs <= 2) lull = true;
        const freshPush = pushing === spent && lull && abs >= lastAbs + 2;
        if (pushing === spent && !freshPush) {
          lastAbs = abs;
          return null;
        }
        spent = null;
        lull = false;
        travel = 0;
        slowing = 0;
      }
      lastAbs = abs;

      // Pulling against an edge and turning back starts from rest, not from wherever the
      // (mostly invisible) pull had wound up to.
      const pulledDirection: SwipeDirection = travel > 0 ? "next" : "previous";
      if (travel !== 0 && pushing !== pulledDirection && !hasSpace(pulledDirection)) travel = 0;

      travel += deltaX;
      const direction: SwipeDirection = travel > 0 ? "next" : "previous";
      const sign = direction === "previous" ? 1 : -1;
      if (!hasSpace(direction)) {
        // Momentum into an edge lets go and eases back instead of holding the list stretched.
        if (slowing >= 3) {
          spent = direction;
          travel = 0;
          return frame({ settle: true });
        }
        travel = Math.max(-SWITCH_DISTANCE, Math.min(SWITCH_DISTANCE, travel));
        const pull = Math.max(0, Math.abs(travel) - EDGE_DEAD_ZONE);
        return frame({ lean: sign * rubberBand(pull, EDGE_LEAN_PX) });
      }
      const progress = Math.min(1, Math.abs(travel) / SWITCH_DISTANCE);
      if (progress >= 1) {
        spent = direction;
        travel = 0;
        return frame({ progress: 1, toward: direction, commit: direction });
      }
      return frame({ lean: sign * progress * MAX_LEAN_PX, progress, toward: direction });
    },
    /** Whether a swipe is under way (including its ignored momentum after a switch). */
    isActive: () => active,
    /** The swipe ended (no events for GESTURE_END_MS). */
    end: reset,
  };
}
