// owo: on the macOS desktop app the terminal draws on a see-through canvas, so the frame material
// (and the window's glass) shows behind its text like the rest of the frame. A theme that gives
// the terminal a color of its own keeps it: its text colors are chosen for that background.
const vibrancy = () => globalThis.document?.documentElement?.dataset?.owoVibrancy !== undefined;
const OWN_COLOR = "data-owo-terminal-own";

/** Whether the canvas keeps an alpha channel. Fixed when the canvas is made. */
export function owoTerminalCanvasAlpha(): boolean {
  return vibrancy();
}

/** Whether this terminal's background is left clear for the frame to show through. */
export function owoTerminalGlass(canvas: Element): boolean {
  return vibrancy() && canvas.closest(`[${OWN_COLOR}]`) === null;
}

const hex = (color: string) => {
  const value = color.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(value);
  return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : value;
};

/** A theme's terminal has its own color when it differs from the theme's page color. */
export function owoTerminalHasOwnColor(terminalBackground: string, pageBackground: string) {
  const terminal = hex(terminalBackground);
  const page = hex(pageBackground);
  return terminal !== "" && page !== "" && terminal !== page;
}

/**
 * Marks the terminal's drawer and mount by the theme in effect there, before the terminal reads
 * its colors: owo.css joins an unmarked drawer to the frame, and leaves a marked one its color.
 */
export function owoMarkTerminalTheme(...elements: ReadonlyArray<Element | null | undefined>): void {
  if (!vibrancy()) return;
  for (const element of elements) {
    if (!element || element === document.body) continue;
    const styles = getComputedStyle(element);
    element.toggleAttribute(
      OWN_COLOR,
      owoTerminalHasOwnColor(
        styles.getPropertyValue("--app-theme-terminal-background"),
        styles.getPropertyValue("--app-theme-canvas"),
      ),
    );
  }
}
