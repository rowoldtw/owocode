// @effect-diagnostics globalTimers:off -- Gesture timing (end-of-swipe and the pill's linger) runs on plain DOM timers, outside any Effect fiber.
// owo: Arc-style spaces. Each project is a space; a two-finger sideways swipe over the sidebar's
// thread list moves to the next or previous one. The list follows the fingers and a pill names
// the space being swiped towards, filling up as the swipe nears the switch point. Crossing it
// switches with a haptic tick; swiping the other way right after goes straight back, without
// lifting. A space is upstream's sidebar project scope narrowed to one project ("All" clears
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

type Project = ComponentProps<typeof ProjectFavicon>["project"];
type Direction = "next" | "previous";

interface Space {
  /** The project scope key, or ALL_SPACE. */
  readonly key: string;
  readonly label: string;
  readonly project: Project | null;
}

/** Sideways wheel travel (px) that switches a space. */
const SWITCH_DISTANCE = 90;
/** How far the list leans with the fingers before switching. */
const MAX_LEAN_PX = 36;
/** No wheel events for this long ends the gesture. */
const GESTURE_END_MS = 140;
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
  const showToward = useEffectEvent((direction: Direction): boolean => {
    const space = targetFor(direction);
    setPill(space === null ? { kind: "hidden" } : { kind: "toward", space, direction });
    return space !== null;
  });
  const commit = useEffectEvent((direction: Direction) => {
    const space = targetFor(direction);
    if (space === null) return;
    performOwoHaptic();
    const list = listRef.current;
    if (list !== null) {
      list.dataset.owoSpaceEnter = direction;
      window.setTimeout(() => {
        if (list.dataset.owoSpaceEnter === direction) delete list.dataset.owoSpaceEnter;
      }, ENTER_ANIMATION_MS);
    }
    setPill({ kind: "arrived", space });
    onScopeKeysChange(space.key === ALL_SPACE ? [] : [space.key]);
  });
  const hidePill = useEffectEvent(() => setPill({ kind: "hidden" }));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tracks horizontal trackpad swipes over the sidebar's thread list while mounted
  useEffect(() => {
    // Listened for on the document and checked against the list at event time: the sidebar can
    // replace its list element after mount, which would strand a listener attached to it.
    let travel = 0;
    let lastEventAt = Number.NEGATIVE_INFINITY;
    // After a switch, the rest of that push (and its momentum) is ignored until the fingers
    // reverse, which starts a fresh swipe back.
    let spentDirection: Direction | null = null;
    let endTimer = 0;
    let pillTimer = 0;

    const lean = (progress: number, direction: Direction | null) => {
      const list = listRef.current;
      const sign = direction === "previous" ? 1 : -1;
      list?.style.setProperty("--owo-space-lean", `${sign * progress * MAX_LEAN_PX}px`);
      list?.style.setProperty("--owo-space-progress", String(progress));
      pillRef.current?.style.setProperty("--owo-space-progress", String(progress));
    };
    const settle = () => {
      const list = listRef.current;
      if (list !== null) list.dataset.owoSpaceSettling = "";
      lean(0, null);
      window.setTimeout(() => {
        if (list !== null) delete list.dataset.owoSpaceSettling;
      }, ENTER_ANIMATION_MS);
    };
    const endGesture = () => {
      travel = 0;
      spentDirection = null;
      settle();
      window.clearTimeout(pillTimer);
      pillTimer = window.setTimeout(hidePill, PILL_LINGER_MS);
    };

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      if (!(event.target instanceof Node) || !listRef.current?.contains(event.target)) return;
      if (event.timeStamp - lastEventAt > GESTURE_END_MS) {
        travel = 0;
        spentDirection = null;
      }
      lastEventAt = event.timeStamp;
      window.clearTimeout(endTimer);
      endTimer = window.setTimeout(endGesture, GESTURE_END_MS);

      const pushing: Direction = event.deltaX > 0 ? "next" : "previous";
      if (spentDirection !== null) {
        if (pushing === spentDirection) return;
        spentDirection = null;
        travel = 0;
      }
      travel += event.deltaX;
      const direction: Direction = travel > 0 ? "next" : "previous";
      const hasTarget = showToward(direction);
      window.clearTimeout(pillTimer);
      // At either end the list only gives a little, like a rubber band.
      const progress = Math.min(1, Math.abs(travel) / SWITCH_DISTANCE);
      lean(hasTarget ? progress : progress * 0.25, direction);
      if (hasTarget && progress >= 1) {
        commit(direction);
        spentDirection = direction;
        travel = 0;
        settle();
      }
    };
    document.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      document.removeEventListener("wheel", onWheel);
      window.clearTimeout(endTimer);
      window.clearTimeout(pillTimer);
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
