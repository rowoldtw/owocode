// @effect-diagnostics globalTimers:off -- Gesture timing (end-of-swipe and enter animations) runs on plain DOM timers, outside any Effect fiber.
// owo: Arc-style spaces: each project is a space, and a two-finger sideways swipe over the
// thread list moves to the next or previous one. Nothing moves while swiping: the list blurs and
// the project icon beside search slides as the swipe nears the switch point, which arms with a
// tick; lifting then switches, the old list sliding out and the new one in. A space is a scope.
import { useGT } from "gt-react";
import { useEffect, useEffectEvent, useState, type RefObject } from "react";

import { performOwoHaptic } from "../haptics";
import { ALL_SPACE, nextSpaceKey } from "./spaceOrder";
import {
  BRACKETED_GESTURE_END_MS,
  createSpaceGesture,
  GESTURE_END_MS,
  type SwipeDirection,
} from "./spaceGesture";

interface Space {
  /** The project scope key, or ALL_SPACE. */
  readonly key: string;
  readonly label: string;
}

const ENTER_ANIMATION_MS = 220;
/** The old list slides out this long before the new space's threads render. */
const LEAVE_ANIMATION_MS = 90;
/** Armed, no movement for this long counts as letting go. */
const ARMED_IDLE_MS = 140;

/** The project scope button beside search (Sidebar.tsx marks it). */
const spaceIcon = () => document.querySelector<HTMLElement>("[data-owo-space-icon]");

/** Flags an element for a short CSS animation, clearing the flag once it has run. */
function flag(element: HTMLElement | null, name: string, value: string) {
  if (element === null) return;
  element.dataset[name] = value;
  window.setTimeout(() => {
    if (element.dataset[name] === value) delete element.dataset[name];
  }, ENTER_ANIMATION_MS);
}

export function OwoSpaces(props: {
  /** The sidebar's project scope menu items, in order. */
  readonly scopeItems: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  /** Scope keys that are projects; other menu items are skipped. */
  readonly projectByScopeKey: ReadonlyMap<string, unknown>;
  /** The sidebar's project scope: none is "All", one is that project's space. */
  readonly scopeKeys: ReadonlyArray<string>;
  readonly onScopeKeysChange: (keys: readonly string[]) => void;
  /** The sidebar's thread list: swipes over it switch spaces, and it blurs with them. */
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
  const commit = useEffectEvent((direction: SwipeDirection) => {
    const space = targetFor(direction);
    if (space === null) return;
    setAnnouncement(space.label);
    const list = listRef.current;
    if (list !== null) list.dataset.owoSpaceLeave = direction;
    window.setTimeout(() => {
      if (list !== null) delete list.dataset.owoSpaceLeave;
      flag(listRef.current, "owoSpaceEnter", direction);
      flag(spaceIcon(), "owoSpaceEnter", direction);
      onScopeKeysChange(space.key === ALL_SPACE ? [] : [space.key]);
    }, LEAVE_ANIMATION_MS);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tracks horizontal trackpad swipes over the sidebar's thread list while mounted
  useEffect(() => {
    // Listened for on the document and checked against the list at event time: the sidebar can
    // replace its list element after mount, which would strand a listener attached to it.
    const bridge = window.desktopBridge;
    const endAfterMs = bridge === undefined ? GESTURE_END_MS : BRACKETED_GESTURE_END_MS;
    const gesture = createSpaceGesture({ endAfterMs });
    let endTimer = 0;
    let armed = false;

    const show = (progress: number, toward: SwipeDirection | null, nowArmed: boolean) => {
      const list = listRef.current;
      const icon = spaceIcon();
      list?.style.setProperty("--owo-space-progress", String(progress));
      icon?.style.setProperty("--owo-space-progress", String(progress));
      icon?.style.setProperty("--owo-space-dir", toward === "previous" ? "1" : "-1");
      if (nowArmed && !armed) performOwoHaptic();
      armed = nowArmed;
      for (const element of [list, icon]) {
        if (element === null || element === undefined) continue;
        if (nowArmed) element.dataset.owoSpaceArmed = "";
        else delete element.dataset.owoSpaceArmed;
      }
    };
    const endGesture = (coasting = false) => {
      window.clearTimeout(endTimer);
      const wasActive = gesture.isActive();
      const direction = coasting ? gesture.release() : gesture.end();
      if (!wasActive) return;
      if (direction === null) {
        flag(listRef.current, "owoSpaceSettling", "");
        flag(spaceIcon(), "owoSpaceSettling", "");
        show(0, null, false);
        return;
      }
      commit(direction);
      // The blurred list slides out as it is, then the new one comes in clear.
      window.setTimeout(() => show(0, null, false), LEAVE_ANIMATION_MS);
    };

    const onWheel = (event: WheelEvent) => {
      if (!(event.target instanceof Node) || !listRef.current?.contains(event.target)) return;
      const frame = gesture.wheel(
        event.deltaX,
        event.deltaY,
        event.timeStamp,
        (direction) => targetFor(direction) !== null,
      );
      // Every event of the swipe keeps it alive; once armed, the fingers going still lets go.
      if (gesture.isActive()) {
        window.clearTimeout(endTimer);
        endTimer = window.setTimeout(endGesture, frame?.armed ? ARMED_IDLE_MS : endAfterMs);
      }
      if (frame === null) return;
      if (frame.released) {
        endGesture(true);
        return;
      }
      // Follow the fingers directly: a settle transition left over from a pause would drag.
      delete listRef.current?.dataset.owoSpaceSettling;
      delete spaceIcon()?.dataset.owoSpaceSettling;
      show(frame.progress, frame.toward, frame.armed);
    };
    document.addEventListener("wheel", onWheel, { passive: true });
    const unsubscribeBegin = bridge?.onTrackpadScrollBegin(() => gesture.begin());
    const unsubscribeEnd = bridge?.onTrackpadScrollEnd(() => endGesture());
    return () => {
      document.removeEventListener("wheel", onWheel);
      unsubscribeBegin?.();
      unsubscribeEnd?.();
      window.clearTimeout(endTimer);
    };
  }, [listRef]);

  if (spaces.length < 2) return null;
  return (
    <div className="sr-only" role="status" aria-live="polite">
      {announcement}
    </div>
  );
}
