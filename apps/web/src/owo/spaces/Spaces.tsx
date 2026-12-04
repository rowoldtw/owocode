// @effect-diagnostics globalTimers:off -- Gesture timing (end-of-swipe and enter animations) runs on plain DOM timers, outside any Effect fiber.
// owo: Arc-style spaces: each project is a space, and a two-finger sideways swipe over the
// thread list moves to the next or previous one. The list follows the fingers sideways; reaching
// the switch point switches with a tick, a snapshot of the old list carrying on out with the new
// one right beside it, like pages. A space is a project scope.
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
const SLIDE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
/** Between the old space's list and the new one as they slide. */
const PAGE_GAP = 12;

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
  const viewportRect = viewport.getBoundingClientRect();
  const listRect = list.getBoundingClientRect();
  const frame = document.createElement("div");
  frame.setAttribute("aria-hidden", "true");
  frame.inert = true;
  Object.assign(frame.style, {
    position: "absolute",
    top: `${viewport.offsetTop}px`,
    left: `${viewport.offsetLeft}px`,
    width: `${viewport.clientWidth}px`,
    height: `${viewport.clientHeight}px`,
    overflow: "hidden",
    pointerEvents: "none",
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
  });
  frame.append(copy);
  host.append(frame);
  return { frame, copy };
}

export function OwoSpaces(props: {
  /** The sidebar's project scope menu items, in order. */
  readonly scopeItems: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  /** Scope keys that are projects; other menu items are skipped. */
  readonly projectByScopeKey: ReadonlyMap<string, unknown>;
  /** The sidebar's project scope: none is "All", one is that project's space. */
  readonly scopeKeys: ReadonlyArray<string>;
  readonly onScopeKeysChange: (keys: readonly string[]) => void;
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

  const targetFor = useEffectEvent((direction: SwipeDirection): Space | null => {
    const key = nextSpaceKey(keys, activeKey, direction);
    return spaces.find((space) => space.key === key) ?? null;
  });
  const commit = useEffectEvent((direction: SwipeDirection, shift: number) => {
    const space = targetFor(direction);
    if (space === null) return;
    performOwoHaptic();
    setAnnouncement(space.label);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const before = listRef.current;
    const snapshot = before === null || reduceMotion ? null : snapshotList(before);
    // Rows mustn't also glide between the two lists (Sidebar.tsx checks this flag).
    flag(before, "owoSpaceEnter", direction);
    flag(spaceIcon(), "owoSpaceEnter", direction);
    flushSync(() => onScopeKeysChange(space.key === ALL_SPACE ? [] : [space.key]));
    const list = listRef.current;
    list?.style.setProperty("--owo-space-shift", "0");
    if (snapshot === null || list === null) {
      snapshot?.frame.remove();
      return;
    }
    // Old and new move by the same distance on the same curve, so they stay side by side.
    const page = (direction === "next" ? -1 : 1) * (snapshot.frame.offsetWidth + PAGE_GAP);
    const timing = { duration: SLIDE_MS, easing: SLIDE_EASE };
    snapshot.copy
      .animate([{ translate: `${shift}px 0` }, { translate: `${page}px 0` }], timing)
      .finished.finally(() => snapshot.frame.remove());
    list.animate([{ translate: `${shift - page}px 0` }, { translate: "0px 0" }], timing);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tracks horizontal trackpad swipes over the sidebar's thread list while mounted
  useEffect(() => {
    // Checked against the list at event time: the sidebar can replace its list element after
    // mount, which would strand a listener attached to it.
    const bridge = window.desktopBridge;
    const endAfterMs = bridge === undefined ? GESTURE_END_MS : BRACKETED_GESTURE_END_MS;
    const gesture = createSpaceGesture({ endAfterMs });
    let endTimer = 0;
    let swipingTimer = 0;
    let shift = 0;
    const root = document.documentElement;

    const show = (progress: number, toward: SwipeDirection | null) => {
      shift = (toward === "next" ? -1 : 1) * progress * SWITCH_DISTANCE;
      listRef.current?.style.setProperty("--owo-space-shift", String(shift));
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
      const wasActive = gesture.isActive();
      const direction = coasting ? gesture.release() : gesture.end();
      if (!wasActive) return;
      if (direction === null) {
        flag(listRef.current, "owoSpaceSettling", "");
        show(0, null);
        holdTooltips(SLIDE_MS);
        return;
      }
      commit(direction, shift);
      shift = 0;
      holdTooltips(SLIDE_MS);
    };

    const onWheel = (event: WheelEvent) => {
      if (!(event.target instanceof Node) || !listRef.current?.contains(event.target)) return;
      const frame = gesture.wheel(
        event.deltaX,
        event.deltaY,
        event.timeStamp,
        (direction) => targetFor(direction) !== null,
      );
      // A sideways swipe owns the wheel: the list doesn't also scroll up and down under it.
      if (gesture.isSideways()) event.preventDefault();
      // Every event of the swipe keeps it alive.
      if (gesture.isActive()) {
        window.clearTimeout(endTimer);
        endTimer = window.setTimeout(endGesture, endAfterMs);
      }
      if (frame === null) return;
      // Switch the moment the swipe reaches the switch point, so it always takes the same time.
      if (frame.armed) {
        show(frame.progress, frame.toward);
        endGesture(true);
        return;
      }
      // Follow the fingers directly: a settle transition left over from a pause would drag.
      delete listRef.current?.dataset.owoSpaceSettling;
      holdTooltips(null);
      show(frame.progress, frame.toward);
    };
    // Not passive, to hold vertical scroll during a swipe, so it listens on the sidebar only: a
    // blocking wheel listener on the document would slow scrolling everywhere else.
    const surface =
      listRef.current?.closest<HTMLElement>('[data-slot="sidebar-inner"]') ?? document;
    surface.addEventListener("wheel", onWheel as EventListener, { passive: false });
    const unsubscribeBegin = bridge?.onTrackpadScrollBegin(() => gesture.begin());
    const unsubscribeEnd = bridge?.onTrackpadScrollEnd(() => endGesture());
    return () => {
      surface.removeEventListener("wheel", onWheel as EventListener);
      unsubscribeBegin?.();
      unsubscribeEnd?.();
      window.clearTimeout(endTimer);
      window.clearTimeout(swipingTimer);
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
