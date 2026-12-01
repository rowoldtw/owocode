// owo: on the macOS desktop app the terminal draws on a see-through canvas, so the frame material
// (and the window's glass) shows behind its text like the rest of the frame.
export function owoTerminalGlass(): boolean {
  return globalThis.document?.documentElement?.dataset?.owoVibrancy !== undefined;
}
