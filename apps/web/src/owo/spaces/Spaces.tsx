// @effect-diagnostics globalTimers:off -- Gesture timing (end-of-swipe and enter animations) runs on plain DOM timers, outside any Effect fiber.
// owo: Arc-style spaces: each project is a space, and a two-finger sideways swipe over the
// thread list moves to the next or previous one. The list shifts a few px and the project icon
// beside search slides towards the next space; crossing the switch point ticks and both settle in
// from that side. Nothing moves at the first or last space. A space is upstream's project scope.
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

const ENTER_ANIMATION_MS = 260;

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
  /** The sidebar's thread list: swipes over it switch spaces, and it shifts with them. */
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
    performOwoHaptic();
    setAnnouncement(space.label);
    flag(listRef.current, "owoSpaceEnter", direction);
    flag(spaceIcon(), "owoSpaceEnter", direction);
    // Let the tick land before the sidebar re-renders the new space's threads.
    window.setTimeout(() => onScopeKeysChange(space.key === ALL_SPACE ? [] : [space.key]), 0);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tracks horizontal trackpad swipes over the sidebar's thread list while mounted
  useEffect(() => {
    // Listened for on the document and checked against the list at event time: the sidebar can
    // replace its list element after mount, which would strand a listener attached to it.
    const bridge = window.desktopBridge;
    const endAfterMs = bridge === undefined ? GESTURE_END_MS : BRACKETED_GESTURE_END_MS;
    const gesture = createSpaceGesture({ endAfterMs });
    let endTimer = 0;

    const show = (lean: number, progress: number, toward: SwipeDirection | null) => {
      listRef.current?.style.setProperty("--owo-space-lean", `${lean}px`);
      const icon = spaceIcon();
      icon?.style.setProperty("--owo-space-progress", String(progress));
      icon?.style.setProperty("--owo-space-dir", toward === "previous" ? "1" : "-1");
    };
    const endGesture = () => {
      window.clearTimeout(endTimer);
      const wasActive = gesture.isActive();
      gesture.end();
      if (!wasActive) return;
      flag(listRef.current, "owoSpaceSettling", "");
      flag(spaceIcon(), "owoSpaceSettling", "");
      show(0, 0, null);
    };

    const onWheel = (event: WheelEvent) => {
      if (!(event.target instanceof Node) || !listRef.current?.contains(event.target)) return;
      const frame = gesture.wheel(
        event.deltaX,
        event.deltaY,
        event.timeStamp,
        (direction) => targetFor(direction) !== null,
      );
      // Every event of the swipe keeps it alive, including what's ignored after a switch.
      if (gesture.isActive()) {
        window.clearTimeout(endTimer);
        endTimer = window.setTimeout(endGesture, endAfterMs);
      }
      if (frame === null) return;
      // Follow the fingers directly: a settle transition left over from a pause would drag.
      delete listRef.current?.dataset.owoSpaceSettling;
      delete spaceIcon()?.dataset.owoSpaceSettling;
      if (frame.commit !== null) {
        show(0, 0, null);
        commit(frame.commit);
        return;
      }
      show(frame.lean, frame.progress, frame.toward);
    };
    document.addEventListener("wheel", onWheel, { passive: true });
    const unsubscribeBegin = bridge?.onTrackpadScrollBegin(() => gesture.begin());
    const unsubscribeEnd = bridge?.onTrackpadScrollEnd(endGesture);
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
