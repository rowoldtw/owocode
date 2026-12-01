import type { SVGProps } from "react";

// owo: stands in for T3Wordmark everywhere (swapped at build time by vite/owoBrand.ts).
// The viewBox hugs the x-height, so `h-[1cap]` call sites size it like the T3 mark.
export function T3Wordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 -9.2 31.5 9.6" xmlns="http://www.w3.org/2000/svg">
      <text
        x="0"
        y="0"
        fill="currentColor"
        fontFamily="inherit"
        fontSize="16.5"
        fontWeight="700"
        letterSpacing="-0.4"
      >
        owo
      </text>
    </svg>
  );
}
