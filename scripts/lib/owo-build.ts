// owo: OwO Code's changes to the desktop packaging, called from build-desktop-artifact.ts.
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { BRAND_ASSET_PATHS } from "./brand-assets.ts";

const APP_NAME = "OwO Code";
const STAGED_ICON_COMPOSER_PROJECT = "icon.icon";

/**
 * The dock icon comes from the Icon Composer project, so macOS 26+ renders its light, dark and
 * tinted variants (electron-builder compiles it with actool into Assets.car). The .icns that
 * stageMacIcons still writes stays the DMG volume icon.
 */
export const stageOwoMacIconComposerProject = Effect.fn("owo.stageMacIconComposerProject")(
  function* (repoRoot: string, stageResourcesDir: string, macIconPng: string) {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    // Nightly builds get the nightly project, everything else the stable one.
    const project =
      macIconPng === BRAND_ASSET_PATHS.nightlyMacIconPng
        ? BRAND_ASSET_PATHS.nightlyIconComposerProject
        : BRAND_ASSET_PATHS.productionIconComposerProject;
    yield* fs.copy(
      path.join(repoRoot, project),
      path.join(stageResourcesDir, STAGED_ICON_COMPOSER_PROJECT),
      { overwrite: true },
    );
  },
);

/** The stable DMG's background carries the OwO mark instead of T3's (nightly keeps upstream's). */
export const stageOwoDmgBackground = Effect.fn("owo.stageDmgBackground")(function* (
  repoRoot: string,
  stageResourcesDir: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.copyFile(
    path.join(repoRoot, "assets/owo/dmg-background.svg"),
    path.join(stageResourcesDir, "dmg", "dmg-background-latest.svg"),
  );
});

/** Points the app at the staged Icon Composer project and rebrands the permission prompts. */
export function applyOwoMacConfig(mac: Record<string, unknown>): void {
  mac.icon = STAGED_ICON_COMPOSER_PROJECT;
  const info = mac.extendInfo as Record<string, unknown> | undefined;
  if (info === undefined) return;
  for (const [key, value] of Object.entries(info)) {
    if (typeof value === "string") info[key] = value.replaceAll("T3 Code", APP_NAME);
  }
}

export function applyOwoDmgConfig(dmg: Record<string, unknown>): void {
  dmg.icon = "icon.icns";
}

/** The haptics helper (native/owo-haptics), staged next to Apple Speech's in the mac app. */
export const OWO_MAC_EXTRA_RESOURCES = [
  { from: "apps/desktop/prod-resources/owo-haptics", to: "owo-haptics" },
] as const;

/** `sh` arguments that compile the haptics helper into the staged resources. */
export function owoHapticsBuildArgs(
  repoRoot: string,
  stageResourcesDir: string,
  arch: string,
): string[] {
  return [
    `${repoRoot}/native/owo-haptics/build.sh`,
    arch,
    `${stageResourcesDir}/owo-haptics/owo-haptics`,
  ];
}
