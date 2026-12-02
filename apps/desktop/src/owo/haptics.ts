// @effect-diagnostics nodeBuiltinImport:off -- This platform boundary runs the OwO haptics helper with Node.
// owo: trackpad ticks for the renderer (owoBridge.performHaptic). The helper
// (native/owo-haptics) is started on the first tick and kept running, so later ticks only cost
// a line on its stdin. Missing helper or no Force Touch trackpad: ticks quietly do nothing.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as Electron from "electron";

import { OWO_HAPTIC_CHANNEL } from "./channels.ts";

let installed = false;

export function installOwoHaptics(
  platform: NodeJS.Platform,
  resourceCandidates: readonly string[],
  mainDirname: string,
): void {
  if (installed || platform !== "darwin") return;
  installed = true;
  const helperCandidates = [
    ...resourceCandidates,
    // dev: built in the repo by scripts/owo-haptics.sh
    NodePath.join(mainDirname, "../../../native/owo-haptics/build/owo-haptics"),
  ];
  let helper: NodeChildProcess.ChildProcess | null = null;
  let unavailable = false;

  const start = () => {
    // Electron's fs sees files inside app.asar, but nothing can be spawned from there (ENOTDIR).
    const helperPath = helperCandidates.find(
      (candidate) => !candidate.includes(`.asar${NodePath.sep}`) && NodeFS.existsSync(candidate),
    );
    if (helperPath === undefined) {
      unavailable = true;
      return null;
    }
    let child: NodeChildProcess.ChildProcess;
    try {
      child = NodeChildProcess.spawn(helperPath, [], { stdio: ["pipe", "ignore", "ignore"] });
    } catch {
      unavailable = true;
      return null;
    }
    // A helper that dies (or never starts) turns the next tick's write into EPIPE; unhandled,
    // that pops Electron's main-process error dialog.
    child.stdin?.on("error", () => {
      unavailable = true;
      if (helper === child) helper = null;
    });
    child.on("exit", () => {
      if (helper === child) helper = null;
    });
    child.on("error", () => {
      unavailable = true;
      if (helper === child) helper = null;
    });
    return child;
  };

  Electron.ipcMain.on(OWO_HAPTIC_CHANNEL, () => {
    if (unavailable) return;
    helper ??= start();
    if (helper?.stdin?.writable) helper.stdin.write("tick\n");
  });
  Electron.app.on("will-quit", () => helper?.kill());
}
