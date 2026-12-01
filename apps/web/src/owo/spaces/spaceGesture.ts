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

export interface SwipeFrame {
  /** px to shift the list: negative is left. */
  readonly lean: number;
  /** 0–1, how close the swipe is to switching (0 when there's nothing to switch to). */
  readonly progress: number;
  /** The space being swiped towards, when there is one. */
  readonly toward: SwipeDirection | null;
  /** Set on the event that switches. */
  readonly commit: SwipeDirection | null;
}

/** Apple-style rubber band: follows at first, then stiffens towards `limit`. */
function rubberBand(distance: number, limit: number): number {
  return limit * (1 - 1 / (distance / limit + 1));
}

export function createSpaceGesture() {
  let travel = 0;
  let lastAt = Number.NEGATIVE_INFINITY;
  let lastAbs = 0;
  let active = false;
  let spent: SwipeDirection | null = null;

  const reset = () => {
    travel = 0;
    lastAbs = 0;
    active = false;
    spent = null;
  };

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
      if (timeStamp - lastAt > GESTURE_END_MS) reset();
      // Starting takes a clearly sideways push; once going, any sideways movement counts.
      if (!active && Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) return null;
      if (deltaX === 0) {
        lastAt = timeStamp;
        return null;
      }
      active = true;
      lastAt = timeStamp;

      const abs = Math.abs(deltaX);
      const pushing: SwipeDirection = deltaX > 0 ? "next" : "previous";
      if (spent !== null) {
        const freshPush = pushing === spent && abs > lastAbs * 1.5 + 3;
        if (pushing === spent && !freshPush) {
          lastAbs = abs;
          return null;
        }
        spent = null;
        travel = 0;
      }
      lastAbs = abs;

      travel += deltaX;
      const direction: SwipeDirection = travel > 0 ? "next" : "previous";
      const sign = direction === "previous" ? 1 : -1;
      if (!hasSpace(direction)) {
        // Keep the pull bounded so coming back doesn't take forever.
        travel = Math.max(-SWITCH_DISTANCE * 3, Math.min(SWITCH_DISTANCE * 3, travel));
        return {
          lean: sign * rubberBand(Math.abs(travel), EDGE_LEAN_PX),
          progress: 0,
          toward: null,
          commit: null,
        };
      }
      const progress = Math.min(1, Math.abs(travel) / SWITCH_DISTANCE);
      if (progress >= 1) {
        spent = direction;
        travel = 0;
        return { lean: 0, progress: 1, toward: direction, commit: direction };
      }
      return { lean: sign * progress * MAX_LEAN_PX, progress, toward: direction, commit: null };
    },
    /** The swipe ended (no events for GESTURE_END_MS). */
    end: reset,
  };
}
