import type { SVGProps } from "react";

// owo: stands in for T3Wordmark everywhere (swapped at build time by vite/owoBrand.ts).
// Call sites size it to the cap height (`h-[1cap]`). "owo" is all x-height, so the viewBox adds
// headroom above the glyphs: they land at the surrounding text's x-height and sit on its baseline.
export function T3Wordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      viewBox="0 -12 32 12"
      // the round glyphs overshoot the baseline a hair; don't clip them
      overflow="visible"
      xmlns="http://www.w3.org/2000/svg"
    >
      <text
        x="0"
        y="0"
        fill="currentColor"
        fontFamily="inherit"
        fontSize="16.5"
        fontWeight="650"
        letterSpacing="-0.3"
      >
        owo
      </text>
    </svg>
  );
}
