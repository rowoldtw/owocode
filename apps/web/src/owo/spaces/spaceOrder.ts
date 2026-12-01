// owo: stepping between spaces. "All" comes first, then the projects in sidebar order; stepping
// stops at either end rather than wrapping, like swiping through Arc's spaces.
export const ALL_SPACE = "all";

export function nextSpaceKey(
  keys: ReadonlyArray<string>,
  activeKey: string | null,
  direction: "next" | "previous",
): string | null {
  if (keys.length === 0) return null;
  // Several projects picked at once: a swipe lands on the first or last space.
  const index = activeKey === null ? -1 : keys.indexOf(activeKey);
  if (index === -1) return direction === "next" ? (keys[0] ?? null) : (keys.at(-1) ?? null);
  const target = direction === "next" ? index + 1 : index - 1;
  return keys[target] ?? null;
}
