// owo: a Lucide-shaped icon component drawn with a Phosphor glyph. It carries both weights:
// regular at rest, fill when the icon sits in an active control or is asked to be filled
// (icons.css). Keeps Lucide's classes, so styles that target `svg.lucide-*` still apply.
import { forwardRef } from "react";
import type { LucideProps } from "lucide-react";

import "./icons.css";

const FILLED_CLASS = /(^|\s)fill-(?!none(\s|$))/;

export function phosphorIcon(
  name: string,
  regular: readonly string[],
  fill: readonly string[],
  transform?: string,
) {
  const Icon = forwardRef<SVGSVGElement, LucideProps>(function PhosphorIcon(
    {
      size = 24,
      color = "currentColor",
      strokeWidth: _strokeWidth,
      absoluteStrokeWidth: _absoluteStrokeWidth,
      className,
      children,
      ...rest
    },
    ref,
  ) {
    const labelled =
      children !== undefined ||
      Object.keys(rest).some((key) => key.startsWith("aria-") || key === "role" || key === "title");
    const filled =
      (rest.fill !== undefined && rest.fill !== "none") || FILLED_CLASS.test(className ?? "");
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 256 256"
        aria-hidden={labelled ? undefined : "true"}
        data-owo-filled={filled ? "" : undefined}
        {...rest}
        fill={color}
        className={["lucide", `lucide-${name}`, className].filter(Boolean).join(" ")}
      >
        <g data-owo-weight="regular" transform={transform}>
          {regular.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g data-owo-weight="fill" transform={transform}>
          {fill.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {children}
      </svg>
    );
  });
  Icon.displayName = name;
  return Icon;
}
