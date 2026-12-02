// owo: one selected-row background per sub-agent group. CSS anchor positioning keeps it under the
// current row (subagents.css); when the current row changes it slides over from the old one.
import { useLayoutEffect, useRef } from "react";

import { PARENT_GLIDE_KEY } from "./subagentShelf";

const GLIDE_DURATION_MS = 220;
const GLIDE_EASING = "cubic-bezier(0.2, 0, 0, 1)";

function findRow(item: Element, key: string): Element | null {
  return key === PARENT_GLIDE_KEY
    ? item.querySelector("[data-sidebar-row]")
    : item.querySelector(`[data-owo-subagent-id="${CSS.escape(key)}"]`);
}

/** Render inside the group's list, after every row, so the rows can anchor it. */
export function SubagentGlide(props: { readonly targetKey: string }) {
  const ref = useRef<HTMLLIElement>(null);
  const previousKey = useRef(props.targetKey);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- measures the old and new rows after the commit that moved the anchor, to play the slide
  useLayoutEffect(() => {
    const fromKey = previousKey.current;
    previousKey.current = props.targetKey;
    const glide = ref.current;
    const item = glide?.closest("li[data-thread-item]");
    if (!glide || !item || fromKey === props.targetKey) return;
    const fromRow = findRow(item, fromKey);
    // An interrupted slide continues from where it is drawn, not from the old row.
    const drawn = glide.getAnimations().length > 0 ? glide.getBoundingClientRect() : null;
    for (const animation of glide.getAnimations()) animation.cancel();
    if (!fromRow || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = glide.getBoundingClientRect();
    if (to.height === 0) return;
    const row = fromRow.getBoundingClientRect();
    // Scales from its inline-start edge (subagents.css), so that edge is the one that slides.
    const rtl = getComputedStyle(glide).direction === "rtl";
    const edge = (rect: DOMRect) => (rtl ? rect.right : rect.left);
    const dx = drawn ? edge(row) + edge(drawn) - 2 * edge(to) : edge(row) - edge(to);
    const dy = drawn ? row.top + drawn.top - 2 * to.top : row.top - to.top;
    const from = drawn ?? row;
    glide.animate(
      [
        {
          transform: `translate(${dx}px, ${dy}px) scaleX(${from.width / to.width})`,
          height: `${from.height}px`,
        },
        { transform: "translate(0px, 0px) scaleX(1)", height: `${to.height}px` },
      ],
      { duration: GLIDE_DURATION_MS, easing: GLIDE_EASING },
    );
  }, [props.targetKey]);

  return <li ref={ref} role="presentation" aria-hidden data-owo-subagent-glide="" />;
}
