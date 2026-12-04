// owo: the spaces swipe tracker, DOM-free for tests. Swiping the whole way arms a switch, taken as
// soon as the swipe coasts; letting go a quarter of the way switches too, unless heading back.
// "Letting go" is the desktop's end-of-touch signal, coasting (macOS momentum decays at a near-
// constant rate) or the caller's quiet timer. With no space that way the list rubber-bands.

import { isMomentumTail } from "../../components/HistorySwipeNavigation";

export type SwipeDirection = "next" | "previous";

/** Sideways wheel travel (px) that arms a switch. */
export const SWITCH_DISTANCE = 220;
/** Letting go this far along (of the switch distance) switches. */
const COMMIT_AT = 0.25;
/** The most the list gives when there's no space that way. */
const OVERSCROLL_MAX = 28;
/** Travel is held to this past the switch point, so swiping back disarms promptly. */
const MAX_TRAVEL = SWITCH_DISTANCE * 1.15;
/** Movement before the swipe picks an axis; first events are often diagonal. */
const AXIS_LOCK_DISTANCE = 12;
/** Sideways travel must beat vertical by this much to count as a swipe. */
const HORIZONTAL_DOMINANCE = 2;
/** Without brackets, no wheel events for this long ends the swipe. */
export const GESTURE_END_MS = 220;
/** With brackets, a backstop in case an end never arrives. */
export const BRACKETED_GESTURE_END_MS = 1500;

const MOMENTUM_SAMPLES = 5;

export interface SwipeFrame {
  /** 0–1, how close the swipe is to arming (0 when there's nothing to switch to). */
  readonly progress: number;
  /** The space being swiped towards, when there is one. */
  readonly toward: SwipeDirection | null;
  /** Far enough: letting go now switches. */
  readonly armed: boolean;
  /** Armed and already coasting: switch now (`end()` gives the direction). */
  readonly released: boolean;
  /** With nothing that way, how far (px, along the deltas) the list gives, rubber-banded. */
  readonly overscroll: number;
}

type State =
  | { readonly kind: "idle" }
  | { readonly kind: "pending"; sumX: number; sumY: number }
  | {
      readonly kind: "tracking";
      travel: number;
      armed: SwipeDirection | null;
      deltas: number[];
      // Travel toward a side with no space, shown as overscroll.
      over: number;
    }
  // Switched while coasting: the rest of that coast is ignored.
  | { readonly kind: "spent" }
  // Vertical scroll: none of it is a swipe.
  | { readonly kind: "ignored" };

const REST: SwipeFrame = {
  progress: 0,
  toward: null,
  armed: false,
  released: false,
  overscroll: 0,
};

/** Gives less the further it's pulled, never past OVERSCROLL_MAX. */
const rubberBand = (travel: number) =>
  Math.sign(travel) * OVERSCROLL_MAX * (1 - 1 / (1 + Math.abs(travel) / (OVERSCROLL_MAX * 3)));

export function createSpaceGesture(options: { readonly endAfterMs?: number } = {}) {
  const endAfterMs = options.endAfterMs ?? GESTURE_END_MS;
  let state: State = { kind: "idle" };
  let lastAt = Number.NEGATIVE_INFINITY;

  const track = (
    tracking: Extract<State, { kind: "tracking" }>,
    hasSpace: (direction: SwipeDirection) => boolean,
  ): SwipeFrame => {
    const direction: SwipeDirection = tracking.travel > 0 ? "next" : "previous";
    // Nothing that way: the list only gives a little, and turning back starts from rest.
    if (!hasSpace(direction)) {
      tracking.over += tracking.travel;
      tracking.travel = 0;
      tracking.armed = null;
      return { ...REST, overscroll: rubberBand(tracking.over) };
    }
    tracking.travel = Math.max(-MAX_TRAVEL, Math.min(MAX_TRAVEL, tracking.travel));
    const progress = Math.min(1, Math.abs(tracking.travel) / SWITCH_DISTANCE);
    tracking.armed = progress >= 1 ? direction : null;
    const along = tracking.deltas.map((delta) => (direction === "next" ? delta : -delta));
    const released = tracking.armed !== null && isMomentumTail(along);
    return { progress, toward: direction, armed: tracking.armed !== null, released, overscroll: 0 };
  };
  /** Where letting go now switches to, if anywhere. */
  const committed = (): SwipeDirection | null => {
    if (state.kind !== "tracking") return null;
    if (state.armed !== null) return state.armed;
    if (Math.abs(state.travel) < SWITCH_DISTANCE * COMMIT_AT) return null;
    const last = state.deltas.at(-1) ?? state.travel;
    if (Math.sign(last) !== Math.sign(state.travel)) return null;
    return state.travel > 0 ? "next" : "previous";
  };

  return {
    /**
     * The fingers touched the trackpad (desktop only). It can arrive just after this swipe's first
     * wheel events, so a swipe already being followed carries on.
     */
    begin(): void {
      if (state.kind === "ignored" || state.kind === "spent") state = { kind: "idle" };
    },
    /** One wheel event. Returns null when it isn't part of a swipe. */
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
        case "spent":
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
          const tracking: State = {
            kind: "tracking",
            travel: sumX,
            armed: null,
            deltas: [],
            over: 0,
          };
          state = tracking;
          return track(tracking, hasSpace);
        }
        case "tracking": {
          if (deltaX === 0) return null;
          state.deltas = [...state.deltas.slice(1 - MOMENTUM_SAMPLES), deltaX];
          if (state.over !== 0 && Math.sign(deltaX) !== Math.sign(state.over)) state.over = 0;
          state.travel += deltaX;
          return track(state, hasSpace);
        }
      }
    },
    /** Whether a swipe is being followed. */
    isActive: () => state.kind === "tracking",
    /** Whether this wheel stream is a sideways swipe (followed, or coasting after a switch). */
    isSideways: () => state.kind === "tracking" || state.kind === "spent",
    /** The swipe ended (the fingers lifted, or the quiet gap ran out): the switch to make, if any. */
    end(): SwipeDirection | null {
      const armed = committed();
      state = { kind: "idle" };
      lastAt = Number.NEGATIVE_INFINITY;
      return armed;
    },
    /** Switch now while the coast is still going, ignoring the rest of it. */
    release(): SwipeDirection | null {
      const armed = committed();
      state = { kind: "spent" };
      return armed;
    },
  };
}
