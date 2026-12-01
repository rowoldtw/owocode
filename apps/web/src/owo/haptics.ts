// owo: a light trackpad tick (macOS desktop), through the owo bridge in the desktop preload.
// Does nothing on the web or where the desktop app can't drive the trackpad.

interface OwoHapticsBridge {
  readonly performHaptic?: () => void;
}

export function performOwoHaptic(): void {
  (window as { owoBridge?: OwoHapticsBridge }).owoBridge?.performHaptic?.();
}
