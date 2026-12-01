// @effect-diagnostics globalTimers:off -- Clears the list's enter-animation flag after it plays, outside any Effect fiber.
// owo: Arc-style spaces. Each project is a space; the switcher at the bottom of the sidebar picks
// one, and a two-finger horizontal swipe over the sidebar steps to the next or previous space.
// A space is upstream's sidebar project scope narrowed to one project ("All" clears it), so
// search, reveal and everything else that respects the scope keep working.
import { useGT } from "gt-react";
import { LayersIcon } from "lucide-react";
import { useEffect, useEffectEvent, type ComponentProps, type RefObject } from "react";

import { ProjectFavicon } from "../../components/ProjectFavicon";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { ALL_SPACE, nextSpaceKey } from "./spaceOrder";

type Project = ComponentProps<typeof ProjectFavicon>["project"];

interface Space {
  /** The project scope key, or ALL_SPACE. */
  readonly key: string;
  readonly label: string;
  readonly project: Project | null;
}

// A swipe this long (in wheel pixels, mostly sideways) switches one space.
const SWIPE_DISTANCE = 70;
// Wheel events this far apart belong to separate gestures.
const GESTURE_GAP_MS = 180;
const ENTER_ANIMATION_MS = 260;

export function OwoSpaces(props: {
  /** The sidebar's project scope menu items, in order; ones that aren't projects are skipped. */
  readonly scopeItems: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  readonly projectByScopeKey: ReadonlyMap<string, Project>;
  /** The sidebar's project scope: none is "All", one is that project's space. */
  readonly scopeKeys: ReadonlyArray<string>;
  readonly onScopeKeysChange: (keys: readonly string[]) => void;
  /** The sidebar's thread list: swipes over it switch spaces, and it slides in on a switch. */
  readonly listRef: RefObject<HTMLElement | null>;
}) {
  const gt = useGT();
  const { scopeKeys, onScopeKeysChange, listRef } = props;
  const spaces: Space[] = [{ key: ALL_SPACE, label: gt("All projects"), project: null }];
  for (const item of props.scopeItems) {
    const project = props.projectByScopeKey.get(item.value);
    if (project) spaces.push({ key: item.value, label: item.label, project });
  }
  const activeKey =
    scopeKeys.length === 0 ? ALL_SPACE : scopeKeys.length === 1 ? (scopeKeys[0] ?? null) : null;
  const onSelect = (key: string) => onScopeKeysChange(key === ALL_SPACE ? [] : [key]);

  const select = (key: string, direction: "next" | "previous") => {
    if (key === activeKey) return;
    const list = listRef.current;
    if (list !== null) {
      list.dataset.owoSpaceEnter = direction;
      window.setTimeout(() => {
        if (list.dataset.owoSpaceEnter === direction) delete list.dataset.owoSpaceEnter;
      }, ENTER_ANIMATION_MS);
    }
    onSelect(key);
  };
  const keys = spaces.map((space) => space.key);
  const step = useEffectEvent((direction: "next" | "previous") => {
    const target = nextSpaceKey(keys, activeKey, direction);
    if (target !== null) select(target, direction);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- listens for horizontal trackpad swipes on the sidebar's thread list while mounted
  useEffect(() => {
    // Listened for on the document and checked against the list at event time: the sidebar can
    // replace its list element after mount, which would strand a listener attached to it.
    let travel = 0;
    let lastEventAt = 0;
    let switched = false;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      if (!(event.target instanceof Node) || !listRef.current?.contains(event.target)) return;
      if (event.timeStamp - lastEventAt > GESTURE_GAP_MS) {
        travel = 0;
        switched = false;
      }
      lastEventAt = event.timeStamp;
      // One switch per gesture, however long the swipe or its momentum runs.
      if (switched) return;
      travel += event.deltaX;
      if (Math.abs(travel) < SWIPE_DISTANCE) return;
      switched = true;
      step(travel > 0 ? "next" : "previous");
    };
    document.addEventListener("wheel", onWheel, { passive: true });
    return () => document.removeEventListener("wheel", onWheel);
  }, [listRef]);

  if (spaces.length < 2) return null;
  const activeIndex = activeKey === null ? -1 : keys.indexOf(activeKey);
  return (
    <nav data-owo-spaces="" aria-label={gt("Spaces")}>
      {spaces.map((space, index) => (
        <SharedTooltipTrigger
          key={space.key}
          label={space.label}
          side="top"
          render={
            <button
              type="button"
              data-owo-space=""
              aria-current={space.key === activeKey ? "true" : undefined}
              // Named apart from the project's own folder button.
              aria-label={gt("Space: {name}", { name: space.label })}
              onClick={() => select(space.key, index < activeIndex ? "previous" : "next")}
            />
          }
        >
          {space.project === null ? (
            <LayersIcon aria-hidden className="size-3.5" />
          ) : (
            <ProjectFavicon project={space.project} className="size-3.5" />
          )}
        </SharedTooltipTrigger>
      ))}
    </nav>
  );
}
