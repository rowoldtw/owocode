// owo: the sideways-swipe tracker behind spaces, free of the DOM so it can be tested. The desktop
// app brackets each trackpad scroll (momentum included) with begin and end, so a swipe is exactly
// one bracket: it switches at most once, and everything after the switch is ignored until the
// bracket closes, apart from the fingers turning back. Without brackets (web), a quiet gap ends it.

import { isMomentumTail } from "../../components/HistorySwipeNavigation";

export type SwipeDirection = "next" | "previous";

/** Sideways wheel travel (px) that switches a space. */
export const SWITCH_DISTANCE = 90;
/** How far the list leans with the fingers on the way to a switch. */
const MAX_LEAN_PX = 36;
/** How far the list can be pulled past the first or last space. */
export const EDGE_LEAN_PX = 22;
/** Travel past the first or last space before the list starts to give. */
const EDGE_DEAD_ZONE = 14;
/** Movement before the swipe picks an axis; first events are often diagonal. */
const AXIS_LOCK_DISTANCE = 8;
/** Sideways travel must beat vertical by this much to count as a swipe. */
const HORIZONTAL_DOMINANCE = 1.5;
/** Without brackets, no wheel events for this long ends the swipe. */
export const GESTURE_END_MS = 220;
/** With brackets, a backstop in case an end never arrives. */
export const BRACKETED_GESTURE_END_MS = 1500;
/** A reversal after a switch needs this much travel, so jitter doesn't count. */
const REVERSE_DISTANCE = 6;
const MOMENTUM_SAMPLES = 5;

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

type State =
  | { readonly kind: "idle" }
  | { readonly kind: "pending"; sumX: number; sumY: number }
  | { readonly kind: "tracking"; travel: number; deltas: number[] }
  // Switched (or let go of an edge) in this direction; only a reversal counts until the end.
  | { readonly kind: "spent"; readonly direction: SwipeDirection; reverse: number }
  // Vertical scroll: none of it is a swipe.
  | { readonly kind: "ignored" };

export function createSpaceGesture(options: { readonly endAfterMs?: number } = {}) {
  const endAfterMs = options.endAfterMs ?? GESTURE_END_MS;
  let state: State = { kind: "idle" };
  let lastAt = Number.NEGATIVE_INFINITY;

  const frame = (partial: Partial<SwipeFrame>): SwipeFrame => ({
    lean: 0,
    progress: 0,
    toward: null,
    commit: null,
    settle: false,
    ...partial,
  });

  const track = (
    tracking: Extract<State, { kind: "tracking" }>,
    hasSpace: (direction: SwipeDirection) => boolean,
  ): SwipeFrame => {
    const direction: SwipeDirection = tracking.travel > 0 ? "next" : "previous";
    const sign = direction === "previous" ? 1 : -1;
    if (!hasSpace(direction)) {
      // Momentum into an edge lets go and eases back instead of holding the list stretched.
      const along = tracking.deltas.map((delta) => (direction === "next" ? delta : -delta));
      if (isMomentumTail(along)) {
        state = { kind: "spent", direction, reverse: 0 };
        return frame({ settle: true });
      }
      tracking.travel = Math.max(-SWITCH_DISTANCE, Math.min(SWITCH_DISTANCE, tracking.travel));
      const pull = Math.max(0, Math.abs(tracking.travel) - EDGE_DEAD_ZONE);
      return frame({ lean: sign * rubberBand(pull, EDGE_LEAN_PX) });
    }
    const progress = Math.min(1, Math.abs(tracking.travel) / SWITCH_DISTANCE);
    if (progress >= 1) {
      state = { kind: "spent", direction, reverse: 0 };
      return frame({ progress: 1, toward: direction, commit: direction });
    }
    return frame({ lean: sign * progress * MAX_LEAN_PX, progress, toward: direction });
  };

  return {
    /**
     * The fingers touched the trackpad (desktop only). It can arrive just after this swipe's first
     * wheel events, so a swipe already being followed carries on.
     */
    begin(): void {
      if (state.kind === "spent" || state.kind === "ignored") state = { kind: "idle" };
    },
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
      if (timeStamp - lastAt > endAfterMs) state = { kind: "idle" };
      lastAt = timeStamp;
      if (state.kind === "idle") state = { kind: "pending", sumX: 0, sumY: 0 };

      switch (state.kind) {
        case "ignored":
          return null;
        case "pending": {
          state.sumX += deltaX;
          state.sumY += deltaY;
          const { sumX, sumY } = state;
          if (Math.abs(sumX) + Math.abs(sumY) < AXIS_LOCK_DISTANCE) return null;
          if (Math.abs(sumX) <= Math.abs(sumY) * HORIZONTAL_DOMINANCE) {
            state = { kind: "ignored" };
            return null;
          }
          const tracking: State = { kind: "tracking", travel: sumX, deltas: [] };
          state = tracking;
          return track(tracking, hasSpace);
        }
        case "spent": {
          // Momentum only ever carries on the way it was going; travel back is the fingers.
          const back = state.direction === "next" ? -deltaX : deltaX;
          state.reverse = back > 0 ? state.reverse + back : 0;
          if (state.reverse < REVERSE_DISTANCE) return null;
          const tracking: State = {
            kind: "tracking",
            travel: state.direction === "next" ? -state.reverse : state.reverse,
            deltas: [],
          };
          state = tracking;
          return track(tracking, hasSpace);
        }
        case "tracking": {
          if (deltaX === 0) return null;
          // Turning back from an edge pull starts from rest, not from the (mostly hidden) pull.
          const pulled: SwipeDirection = state.travel > 0 ? "next" : "previous";
          if (Math.sign(deltaX) !== Math.sign(state.travel) && !hasSpace(pulled)) state.travel = 0;
          state.travel += deltaX;
          state.deltas = [...state.deltas.slice(1 - MOMENTUM_SAMPLES), deltaX];
          return track(state, hasSpace);
        }
      }
    },
    /** Whether a swipe is under way (including its ignored momentum after a switch). */
    isActive: () => state.kind === "tracking" || state.kind === "spent",
    /** The swipe ended: the bracket closed, or the quiet gap ran out. */
    end(): void {
      state = { kind: "idle" };
      lastAt = Number.NEGATIVE_INFINITY;
    },
  };
}
