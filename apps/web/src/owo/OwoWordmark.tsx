import type { SVGProps } from "react";

// owo: stands in for T3Wordmark everywhere (swapped at build time by vite/owoBrand.ts).
// Upstream places it before a "Code" label. In the sidebar brand (the cap-height call site) it
// renders real text, so "OwO" shares that label's font, size and baseline exactly. Elsewhere it
// stays an SVG that fits its box.
export function T3Wordmark({ className, ...props }: SVGProps<SVGSVGElement>) {
  if (className?.includes("h-[1cap]")) {
    return (
      <span
        className="shrink-0 font-semibold"
        aria-label={props["aria-label"]}
        aria-hidden={props["aria-hidden"]}
        role={props["aria-label"] ? "img" : undefined}
      >
        OwO
      </span>
    );
  }
  return (
    <svg
      {...props}
      className={className}
      viewBox="0 -12 36 12"
      // the round glyphs overshoot the baseline a hair; don't clip them
      overflow="visible"
      xmlns="http://www.w3.org/2000/svg"
    >
      <text x="0" y="0" fill="currentColor" fontFamily="inherit" fontSize="16.5" fontWeight="650">
        OwO
      </text>
    </svg>
  );
}
