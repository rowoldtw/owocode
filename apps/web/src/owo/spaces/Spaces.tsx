// @effect-diagnostics globalTimers:off -- Gesture timing (end-of-swipe and enter animations) runs on plain DOM timers, outside any Effect fiber.
// owo: Arc-style spaces: each project is a space, and a two-finger sideways swipe over the
// thread list moves to the next or previous one, like pages: as soon as the swipe picks a side, the
// sidebar switches to that space and a still snapshot of the old list follows the fingers with the
// new one right beside it. Reaching the switch point finishes the slide with a tick; letting go
// short slides back and switches back. A space is a project scope.
import { useGT } from "gt-react";
import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { flushSync } from "react-dom";

import { performOwoHaptic } from "../haptics";
import { ALL_SPACE, nextSpaceKey } from "./spaceOrder";
import {
  BRACKETED_GESTURE_END_MS,
  createSpaceGesture,
  GESTURE_END_MS,
  SWITCH_DISTANCE,
  type SwipeDirection,
} from "./spaceGesture";

interface Space {
  /** The project scope key, or ALL_SPACE. */
  readonly key: string;
  readonly label: string;
}

const SLIDE_MS = 320;
const SETTLE_MS = 220;
const SLIDE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
/** How far into a swipe (of the way to the switch point) the next space is brought in beside. */
const PEEK_AT = 0.06;
/** After a swipe ends, wheel input is its coast until it pauses this long. */
const COAST_GAP_MS = 120;

/** The project scope button beside search (Sidebar.tsx marks it). */
const spaceIcon = () => document.querySelector<HTMLElement>("[data-owo-space-icon]");

/** Flags an element for a short animation, clearing the flag once it has run. */
function flag(element: HTMLElement | null, name: string, value: string) {
  if (element === null) return;
  element.dataset[name] = value;
  window.setTimeout(() => {
    if (element.dataset[name] === value) delete element.dataset[name];
  }, SLIDE_MS);
}

/**
 * A still copy of the list as it looks now, laid over the sidebar's scroll viewport (the new list
 * starts at the top, so the copy can't live inside it). Removed when its slide finishes.
 */
function snapshotList(list: HTMLElement) {
  const viewport = list.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
  const host = viewport?.parentElement;
  if (!viewport || !host) return null;
  showRowsInView(list, viewport);
  const viewportRect = viewport.getBoundingClientRect();
  const listRect = list.getBoundingClientRect();
  const width = viewport.clientWidth;
  const frame = document.createElement("div");
  frame.dataset.owoSpaceGhost = "";
  frame.setAttribute("aria-hidden", "true");
  frame.inert = true;
  Object.assign(frame.style, {
    position: "absolute",
    top: `${viewport.offsetTop}px`,
    left: `${viewport.offsetLeft}px`,
    width: `${width}px`,
    height: `${viewport.clientHeight}px`,
    overflow: "hidden",
    pointerEvents: "none",
    contain: "strict",
    maskImage: getComputedStyle(viewport).maskImage,
  });
  const copy = list.cloneNode(true) as HTMLElement;
  delete copy.dataset.owoSpaceSettling;
  delete copy.dataset.owoSpaceEnter;
  Object.assign(copy.style, {
    position: "absolute",
    top: `${listRect.top - viewportRect.top}px`,
    left: "0px",
    width: `${list.offsetWidth}px`,
    willChange: "translate",
  });
  frame.append(copy);
  host.append(frame);
  hideRows(list);
  return { frame, copy, width };
}

/**
 * Rows skip drawing while off screen (content-visibility), and mid-swipe the lists are off to the
 * side, so the rows in view are marked to draw anyway (owo.css). Only those: drawing every row
 * of both lists is what made the swipe's first frames stall.
 */
function showRowsInView(list: HTMLElement, viewport: HTMLElement) {
  const { top, bottom } = viewport.getBoundingClientRect();
  for (const row of list.querySelectorAll<HTMLElement>("li")) {
    const rect = row.getBoundingClientRect();
    if (rect.bottom >= top && rect.top <= bottom) row.dataset.owoSpaceShow = "";
  }
}
function hideRows(list: HTMLElement) {
  for (const row of list.querySelectorAll<HTMLElement>("[data-owo-space-show]"))
    delete row.dataset.owoSpaceShow;
}
type Snapshot = NonNullable<ReturnType<typeof snapshotList>>;

const sideOf = (direction: SwipeDirection) => (direction === "next" ? -1 : 1);
const scopeOf = (space: Space) => (space.key === ALL_SPACE ? [] : [space.key]);
/** Moves the list sideways. Set on the element itself: an inherited variable would restyle every row. */
const slide = (list: HTMLElement | null, px: number) => {
  if (list !== null) list.style.translate = px === 0 ? "" : `${px}px 0`;
};

export function OwoSpaces(props: {
  /** The sidebar's project scope menu items, in order. */
  readonly scopeItems: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  /** Scope keys that are projects; other menu items are skipped. */
  readonly projectByScopeKey: ReadonlyMap<string, unknown>;
  /** The sidebar's project scope: none is "All", one is that project's space. */
  readonly scopeKeys: ReadonlyArray<string>;
  readonly onScopeKeysChange: (keys: readonly string[]) => void;
  /** A swipe switched spaces for good (its slide done). */
  readonly onSpaceChosen: (from: readonly string[], to: readonly string[]) => void;
  /** The sidebar's thread list: swipes over it switch spaces, and it follows them. */
  readonly listRef: RefObject<HTMLElement | null>;
}) {
  const gt = useGT();
  const { scopeKeys, onScopeKeysChange, listRef } = props;
  const spaces: Space[] = [{ key: ALL_SPACE, label: gt("All projects") }];
  for (const item of props.scopeItems) {
    if (props.projectByScopeKey.has(item.value))
      spaces.push({ key: item.value, label: item.label });
  }
  const keys = spaces.map((space) => space.key);
  const activeKey =
    scopeKeys.length === 0 ? ALL_SPACE : scopeKeys.length === 1 ? (scopeKeys[0] ?? null) : null;
  const [announcement, setAnnouncement] = useState("");

  /** The space a swipe from `fromKey` lands on. */
  const spaceFrom = useEffectEvent((fromKey: string | null, direction: SwipeDirection) => {
    const key = nextSpaceKey(keys, fromKey, direction);
    return spaces.find((space) => space.key === key) ?? null;
  });
  const current = useEffectEvent(() => ({ key: activeKey, scope: scopeKeys }));
  const switchTo = useEffectEvent((scope: readonly string[]) =>
    flushSync(() => onScopeKeysChange(scope)),
  );
  const chosen = useEffectEvent((from: readonly string[]) => props.onSpaceChosen(from, scopeKeys));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tracks horizontal trackpad swipes over the sidebar's thread list while mounted
  useEffect(() => {
    // Checked against the list at event time: the sidebar can replace its list element after
    // mount, which would strand a listener attached to it.
    const bridge = window.desktopBridge;
    const endAfterMs = bridge === undefined ? GESTURE_END_MS : BRACKETED_GESTURE_END_MS;
    const gesture = createSpaceGesture({ endAfterMs });
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let endTimer = 0;
    let swipingTimer = 0;
    let shift = 0;
    // A slide still finishing: its coast waits for it, and a new swipe finishes it at once.
    let settling = false;
    let finishSettle = () => {};
    // The coast after a swipe ends is not a new swipe: input is ignored until it pauses.
    let inCoast = false;
    let lastWheelAt = Number.NEGATIVE_INFINITY;
    // The desktop's touch-down signal trails its own swipe's first wheel events (it's sent once the
    // page has handled one), by more when the switch keeps the page busy. Only a second one within a
    // wheel stream means the fingers came down again.
    let streamTouched = false;
    const root = document.documentElement;
    const viewport = () =>
      listRef.current?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]') ?? null;

    // While a swipe is under way the sidebar already shows the space it's heading to, under a
    // snapshot of the one it left.
    let peek: {
      readonly fromKey: string | null;
      readonly fromScope: readonly string[];
      readonly scrollTop: number;
      readonly snapshot: Snapshot;
      toward: SwipeDirection;
    } | null = null;

    const startPeek = (toward: SwipeDirection) => {
      const list = listRef.current;
      const from = current();
      const target = spaceFrom(from.key, toward);
      if (list === null || target === null || reduceMotion.matches) return;
      const snapshot = snapshotList(list);
      if (snapshot === null) return;
      peek = {
        fromKey: from.key,
        fromScope: from.scope,
        scrollTop: viewport()?.scrollTop ?? 0,
        snapshot,
        toward,
      };
      // Rows mustn't glide between spaces (Sidebar.tsx checks this), and all of them draw while
      // they're off to the side (owo.css).
      list.dataset.owoSpaceEnter = toward;
      switchTo(scopeOf(target));
      showIncoming();
      // The switch can unmount the row the pointer rests on, and the rest of the swipe's wheel
      // events stay aimed at it (Chromium latches a scroll's target), so they'd never reach the
      // sidebar. Listen on it directly once it's gone.
      followLatched();
    };
    const turnPeek = (toward: SwipeDirection) => {
      if (peek === null || peek.toward === toward) return;
      const target = spaceFrom(peek.fromKey, toward);
      if (target === null) return;
      peek.toward = toward;
      switchTo(scopeOf(target));
      showIncoming();
    };
    const showIncoming = () => {
      const list = listRef.current;
      const scroller = viewport();
      if (list === null || scroller === null) return;
      hideRows(list);
      showRowsInView(list, scroller);
    };
    const place = () => {
      if (peek === null) return;
      const page = sideOf(peek.toward) * peek.snapshot.width;
      peek.snapshot.copy.style.translate = `${shift}px 0`;
      slide(listRef.current, shift - page);
    };
    /** Slides the snapshot to `to` and the live list beside it, then clears the peek. */
    const finishPeek = (to: "away" | "back", done: () => void) => {
      const ended = peek;
      peek = null;
      if (ended === null) return;
      settling = true;
      const list = listRef.current;
      const page = sideOf(ended.toward) * ended.snapshot.width;
      const timing = { duration: to === "away" ? SLIDE_MS : SETTLE_MS, easing: SLIDE_EASE };
      const snapshotTo = to === "away" ? page : 0;
      slide(list, snapshotTo - page);
      const copySlide = ended.snapshot.copy.animate(
        [{ translate: `${shift}px 0` }, { translate: `${snapshotTo}px 0` }],
        timing,
      );
      const animations = [
        copySlide,
        list?.animate(
          [{ translate: `${shift - page}px 0` }, { translate: `${snapshotTo - page}px 0` }],
          timing,
        ),
      ];
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        settling = false;
        finishSettle = () => {};
        for (const animation of animations) animation?.cancel();
        done();
        ended.snapshot.frame.remove();
        const live = listRef.current;
        slide(live, 0);
        if (live !== null) {
          delete live.dataset.owoSpaceEnter;
          hideRows(live);
        }
      };
      finishSettle = finish;
      void copySlide.finished.then(finish, () => {});
      if (to === "back") return;
      flag(spaceIcon(), "owoSpaceEnter", ended.toward);
    };

    const show = (progress: number, toward: SwipeDirection | null, overscroll = 0) => {
      // Overscroll is along the deltas, which run opposite to the way the list moves.
      shift = toward === null ? -overscroll : sideOf(toward) * progress * SWITCH_DISTANCE;
      if (toward !== null && progress >= PEEK_AT) {
        if (peek === null) startPeek(toward);
        else turnPeek(toward);
      }
      if (peek !== null) place();
      else slide(listRef.current, shift);
    };
    // Hides tooltips and hover cards from the first frame of a swipe until its animation is done.
    const holdTooltips = (forMs: number | null) => {
      window.clearTimeout(swipingTimer);
      root.dataset.owoSpaceSwiping = "";
      if (forMs !== null)
        swipingTimer = window.setTimeout(() => delete root.dataset.owoSpaceSwiping, forMs);
    };
    const endGesture = (coasting = false) => {
      window.clearTimeout(endTimer);
      unfollowLatched();
      const wasActive = gesture.isActive();
      const direction = coasting ? gesture.release() : gesture.end();
      if (!wasActive) return;
      inCoast = true;
      holdTooltips(SLIDE_MS);
      if (direction === null) {
        // Short of the switch point: back to the space it started in.
        const ended = peek;
        if (ended === null) {
          flag(listRef.current, "owoSpaceSettling", "");
          show(0, null);
          return;
        }
        finishPeek("back", () => {
          switchTo(ended.fromScope);
          const scroller = viewport();
          if (scroller !== null) scroller.scrollTop = ended.scrollTop;
        });
        shift = 0;
        return;
      }
      performOwoHaptic();
      const target = spaceFrom(peek?.fromKey ?? current().key, direction);
      if (target !== null) setAnnouncement(target.label);
      if (peek === null) {
        // Reduced motion: no slide, just the switch.
        const from = current().scope;
        if (target !== null) switchTo(scopeOf(target));
        slide(listRef.current, 0);
        chosen(from);
      } else {
        chosen(peek.fromScope);
        finishPeek("away", () => {});
      }
      shift = 0;
    };

    /** Whatever follows is a new swipe, not the last one's coast; a slide still going finishes. */
    const fingersDown = () => {
      inCoast = false;
      gesture.begin();
      finishSettle();
    };
    const inArea = (target: EventTarget | null) =>
      target instanceof Node && viewport()?.parentElement?.contains(target) === true;
    let latched: EventTarget | null = null;
    let followed: EventTarget | null = null;
    const onLatchedWheel = (event: Event) => {
      if (!(event.target instanceof Node) || event.target.isConnected) return;
      handleWheel(event as WheelEvent);
    };
    function followLatched() {
      unfollowLatched();
      if (latched === null) return;
      followed = latched;
      followed.addEventListener("wheel", onLatchedWheel, { passive: false });
    }
    function unfollowLatched() {
      followed?.removeEventListener("wheel", onLatchedWheel);
      followed = null;
    }
    const onWheel = (event: WheelEvent) => {
      // Mid-swipe the pointer can be over the space the list moved out of, so the whole scroll
      // area counts, not just the list.
      if (!inArea(event.target)) return;
      latched = event.target;
      handleWheel(event);
    };
    const handleWheel = (event: WheelEvent) => {
      const gap = event.timeStamp - lastWheelAt;
      lastWheelAt = event.timeStamp;
      // A pause means the fingers are down again: a new swipe, even after a vertical scroll or a
      // switch whose coast the tracker is still ignoring (the touch-down signal can go missing).
      if (gap >= COAST_GAP_MS) {
        streamTouched = false;
        fingersDown();
      }
      // The coast of a swipe that switched is still that swipe: it doesn't scroll the new list.
      if (inCoast) {
        if (event.cancelable) event.preventDefault();
        return;
      }
      if (settling) return;
      const frame = gesture.wheel(
        event.deltaX,
        event.deltaY,
        event.timeStamp,
        (direction) => spaceFrom(peek?.fromKey ?? current().key, direction) !== null,
      );
      // A sideways swipe owns the wheel: the list doesn't also scroll up and down under it.
      if (gesture.isSideways()) event.preventDefault();
      // Every event of the swipe keeps it alive.
      if (gesture.isActive()) {
        window.clearTimeout(endTimer);
        endTimer = window.setTimeout(endGesture, endAfterMs);
      }
      if (frame === null) return;
      holdTooltips(null);
      // Follow the fingers directly: a settle transition left over from a pause would drag.
      const list = listRef.current;
      if (list !== null) delete list.dataset.owoSpaceSettling;
      show(frame.progress, frame.toward, frame.overscroll);
      // Switch the moment the swipe reaches the switch point, so it always takes the same time.
      if (frame.armed) endGesture(true);
    };
    // Not passive, to hold vertical scroll during a swipe, so it listens on the sidebar only: a
    // blocking wheel listener on the document would slow scrolling everywhere else.
    const surface =
      listRef.current?.closest<HTMLElement>('[data-slot="sidebar-inner"]') ?? document;
    surface.addEventListener("wheel", onWheel as EventListener, { passive: false });
    const unsubscribeBegin = bridge?.onTrackpadScrollBegin(() => {
      if (!streamTouched) {
        streamTouched = true;
        return;
      }
      fingersDown();
    });
    const unsubscribeEnd = bridge?.onTrackpadScrollEnd(() => endGesture());
    return () => {
      surface.removeEventListener("wheel", onWheel as EventListener);
      unsubscribeBegin?.();
      unsubscribeEnd?.();
      window.clearTimeout(endTimer);
      window.clearTimeout(swipingTimer);
      unfollowLatched();
      peek?.snapshot.frame.remove();
      delete root.dataset.owoSpaceSwiping;
    };
  }, [listRef]);

  if (spaces.length < 2) return null;
  return (
    <div className="sr-only" role="status" aria-live="polite">
      {announcement}
    </div>
  );
}
