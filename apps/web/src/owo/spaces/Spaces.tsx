// @effect-diagnostics globalTimers:off -- Gesture timing (end-of-swipe and the pill's linger) runs on plain DOM timers, outside any Effect fiber.
// owo: Arc-style spaces. Each project is a space; a two-finger sideways swipe over the sidebar's
// thread list moves to the next or previous one. The list follows the fingers and a pill names
// the space being swiped towards, filling up as the swipe nears the switch point. Crossing it
// switches with a haptic tick; swiping the other way right after goes straight back, without
// lifting. Past the first or last space the list gives a little, like a rubber band. The swipe
// itself is tracked by spaceGesture.ts, using the desktop's trackpad begin/end signals when present. A space is upstream's sidebar project scope narrowed to one project ("All" clears
// it), so search, reveal and everything else that respects the scope keep working.
import { useGT } from "gt-react";
import { ArrowLeftIcon, ArrowRightIcon, LayersIcon } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from "react";

import { ProjectFavicon } from "../../components/ProjectFavicon";
import { performOwoHaptic } from "../haptics";
import { ALL_SPACE, nextSpaceKey } from "./spaceOrder";
import {
  BRACKETED_GESTURE_END_MS,
  createSpaceGesture,
  GESTURE_END_MS,
  type SwipeDirection,
} from "./spaceGesture";

type Project = ComponentProps<typeof ProjectFavicon>["project"];
type Direction = SwipeDirection;

interface Space {
  /** The project scope key, or ALL_SPACE. */
  readonly key: string;
  readonly label: string;
  readonly project: Project | null;
}

const ENTER_ANIMATION_MS = 260;
const PILL_LINGER_MS = 900;

type Pill =
  | { readonly kind: "hidden" }
  | { readonly kind: "toward"; readonly space: Space; readonly direction: Direction }
  | { readonly kind: "arrived"; readonly space: Space };

export function OwoSpaces(props: {
  /** The sidebar's project scope menu items, in order; ones that aren't projects are skipped. */
  readonly scopeItems: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  readonly projectByScopeKey: ReadonlyMap<string, Project>;
  /** The sidebar's project scope: none is "All", one is that project's space. */
  readonly scopeKeys: ReadonlyArray<string>;
  readonly onScopeKeysChange: (keys: readonly string[]) => void;
  /** The sidebar's thread list: swipes over it switch spaces, and it leans and slides with them. */
  readonly listRef: RefObject<HTMLElement | null>;
}) {
  const gt = useGT();
  const { scopeKeys, onScopeKeysChange, listRef } = props;
  const spaces: Space[] = [{ key: ALL_SPACE, label: gt("All projects"), project: null }];
  for (const item of props.scopeItems) {
    const project = props.projectByScopeKey.get(item.value);
    if (project) spaces.push({ key: item.value, label: item.label, project });
  }
  const keys = spaces.map((space) => space.key);
  const activeKey =
    scopeKeys.length === 0 ? ALL_SPACE : scopeKeys.length === 1 ? (scopeKeys[0] ?? null) : null;

  const [pill, setPill] = useState<Pill>({ kind: "hidden" });
  const pillRef = useRef<HTMLDivElement | null>(null);

  const targetFor = useEffectEvent((direction: Direction): Space | null => {
    const key = nextSpaceKey(keys, activeKey, direction);
    return spaces.find((space) => space.key === key) ?? null;
  });
  const showPill = useEffectEvent((next: Pill) => {
    setPill((current) =>
      current.kind === next.kind &&
      (current.kind === "hidden" ||
        (next.kind !== "hidden" &&
          current.space.key === next.space.key &&
          (current.kind !== "toward" ||
            (next.kind === "toward" && current.direction === next.direction))))
        ? current
        : next,
    );
  });
  const commit = useEffectEvent((direction: Direction) => {
    const space = targetFor(direction);
    if (space === null) return;
    performOwoHaptic();
    showPill({ kind: "arrived", space });
    const list = listRef.current;
    if (list !== null) {
      list.dataset.owoSpaceEnter = direction;
      window.setTimeout(() => {
        if (list.dataset.owoSpaceEnter === direction) delete list.dataset.owoSpaceEnter;
      }, ENTER_ANIMATION_MS);
    }
    // Let the tick and the pill land before the sidebar re-renders the new space's threads.
    window.setTimeout(() => onScopeKeysChange(space.key === ALL_SPACE ? [] : [space.key]), 0);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tracks horizontal trackpad swipes over the sidebar's thread list while mounted
  useEffect(() => {
    // Listened for on the document and checked against the list at event time: the sidebar can
    // replace its list element after mount, which would strand a listener attached to it.
    const bridge = window.desktopBridge;
    const bracketed = bridge !== undefined;
    const endAfterMs = bracketed ? BRACKETED_GESTURE_END_MS : GESTURE_END_MS;
    const gesture = createSpaceGesture({ endAfterMs });
    let endTimer = 0;
    let pillTimer = 0;
    let settleTimer = 0;

    const lean = (px: number, progress: number) => {
      const list = listRef.current;
      list?.style.setProperty("--owo-space-lean", `${px}px`);
      list?.style.setProperty("--owo-space-progress", String(progress));
      pillRef.current?.style.setProperty("--owo-space-progress", String(progress));
    };
    const endGesture = () => {
      window.clearTimeout(endTimer);
      if (!gesture.isActive()) {
        gesture.end();
        return;
      }
      gesture.end();
      const list = listRef.current;
      if (list !== null) {
        list.dataset.owoSpaceSettling = "";
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(
          () => delete list.dataset.owoSpaceSettling,
          ENTER_ANIMATION_MS,
        );
      }
      lean(0, 0);
      window.clearTimeout(pillTimer);
      pillTimer = window.setTimeout(() => showPill({ kind: "hidden" }), PILL_LINGER_MS);
    };

    const onWheel = (event: WheelEvent) => {
      if (!(event.target instanceof Node) || !listRef.current?.contains(event.target)) return;
      const frame = gesture.wheel(
        event.deltaX,
        event.deltaY,
        event.timeStamp,
        (direction) => targetFor(direction) !== null,
      );
      // Every event of the swipe keeps it alive, including momentum ignored after a switch;
      // otherwise that momentum would outlast the swipe and start a new one.
      if (gesture.isActive()) {
        window.clearTimeout(endTimer);
        endTimer = window.setTimeout(endGesture, endAfterMs);
      }
      if (frame === null) return;
      // Follow the fingers directly: a settle transition left over from a pause would drag.
      const list = listRef.current;
      if (list?.dataset.owoSpaceSettling !== undefined) delete list.dataset.owoSpaceSettling;
      window.clearTimeout(pillTimer);
      if (frame.settle && list) {
        list.dataset.owoSpaceSettling = "";
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(
          () => delete list.dataset.owoSpaceSettling,
          ENTER_ANIMATION_MS,
        );
      }
      lean(frame.lean, frame.progress);
      if (frame.commit !== null) {
        commit(frame.commit);
        return;
      }
      const space = frame.toward === null ? null : targetFor(frame.toward);
      showPill(
        space === null || frame.toward === null
          ? { kind: "hidden" }
          : { kind: "toward", space, direction: frame.toward },
      );
    };
    document.addEventListener("wheel", onWheel, { passive: true });
    const unsubscribeBegin = bridge?.onTrackpadScrollBegin(() => gesture.begin());
    const unsubscribeEnd = bridge?.onTrackpadScrollEnd(endGesture);
    return () => {
      document.removeEventListener("wheel", onWheel);
      unsubscribeBegin?.();
      unsubscribeEnd?.();
      window.clearTimeout(endTimer);
      window.clearTimeout(pillTimer);
      window.clearTimeout(settleTimer);
    };
  }, [listRef]);

  if (spaces.length < 2) return null;
  return (
    <div data-owo-spaces-anchor="">
      <div
        ref={pillRef}
        data-owo-space-pill={pill.kind}
        role="status"
        aria-live="polite"
        aria-hidden={pill.kind === "hidden"}
      >
        {pill.kind === "hidden" ? null : (
          <>
            {pill.kind === "toward" && pill.direction === "previous" ? (
              <ArrowLeftIcon aria-hidden className="size-3.5 shrink-0" />
            ) : null}
            {pill.space.project === null ? (
              <LayersIcon aria-hidden className="size-3.5 shrink-0" />
            ) : (
              <ProjectFavicon project={pill.space.project} className="size-3.5 shrink-0" />
            )}
            <span className="truncate">{pill.space.label}</span>
            {pill.kind === "toward" && pill.direction === "next" ? (
              <ArrowRightIcon aria-hidden className="size-3.5 shrink-0" />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
