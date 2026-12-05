# OwO Code

personal fork of [t3 code](https://github.com/pingdotgg/t3code). unofficial, not affiliated with t3 tools.

## how it's set up

- `owo` branch = latest upstream **stable** tag + owo commits on top (each prefixed `owo:`)
- remotes: `upstream` = pingdotgg/t3code (push disabled), `origin` = rowoldtw/owocode (public, actions off)
- server code is never touched, so the phone app and t3 connect keep working
- runs beside t3 code as a client of its server: owo keeps its own `~/.owo` home with local environment off, and is paired once with t3 code (settings → sharing & access → pairing link, then add environment in owo). same threads and projects, and installing an owo build never stops the server. owo only works while t3 code is open, unless its local environment is turned on (that one starts empty in `~/.owo`)
- keeps the `t3code://` scheme on purpose: the server only accepts the renderer from `t3code://app`

## rules

1. never run an older build against a t3 home after a newer one used it (db migrations only go forward). owo's own server uses `~/.owo`, so this only matters if `T3CODE_HOME` points it at `~/.t3`
2. pure looks go in a theme's custom css first (settings → appearance → create theme), not code
3. features live in `apps/web/src/owo/`, with one-line hooks into upstream files
4. one commit per change, `owo:` prefix, with a test when it's behavior
5. anything generic goes upstream as a pr so we stop carrying it

## what owo changes

everything owo-only is in its own files. upstream files only get small hooks:

| where                                                                                                                                                                                                                    | what                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/owo/owo.css`                                                                                                                                                                                               | dia-style window: vibrant sidebar, rounded page card, toggle on the page, header fade, thread row cards, title fades, details card animation                                                       |
| `apps/web/src/owo/windowButtons.ts`                                                                                                                                                                                      | hides the traffic lights as the page covers them                                                                                                                                                   |
| `apps/web/src/owo/composerUnderlay.ts`                                                                                                                                                                                   | tells owo.css where the composer starts so the message list fades out above it                                                                                                                     |
| `apps/web/src/owo/OwoWordmark.tsx`                                                                                                                                                                                       | owo wordmark                                                                                                                                                                                       |
| `apps/web/vite/owoBrand.ts`                                                                                                                                                                                              | build-time rename: "T3 Code" → "OwO Code" (translations follow), wordmark swap; merges owo's own translations (`apps/web/src/owo/translations`, keyed like upstream's catalogs) into each language |
| `apps/desktop/src/owo/`                                                                                                                                                                                                  | macOS hud vibrancy, transparent window, traffic light bridge (`owoBridge`)                                                                                                                         |
| `scripts/build-desktop-artifact.ts`, `apps/desktop/package.json`, `DesktopUserData.ts`, `DesktopEnvironment.ts`                                                                                                          | app id `dev.owo.code`, name "OwO Code", data folder `owo-code`                                                                                                                                     |
| hooks in `main.tsx`, `vite.config.ts`, `preload.ts`, `DesktopWindow.ts`, `ThreadDetailsCard.tsx`, `knip.jsonc`                                                                                                           | one to a few lines each                                                                                                                                                                            |
| `apps/web/src/components/HistorySwipeNavigation.tsx`                                                                                                                                                                     | back/forward swipes ignore the sidebar (its swipes switch spaces)                                                                                                                                  |
| `apps/web/src/terminal/ghostty/{surface,renderer}.ts`                                                                                                                                                                    | see-through terminal canvas on macOS (`owo/terminalGlass.ts`), so the terminal shares the frame material                                                                                           |
| `themePalette.ts`, `useTheme.ts`, `CommandPaletteThemeItems.tsx`, `ThemeSettings.tsx`, `SettingsPanels.tsx`                                                                                                              | OwO theme (`owo/theme.ts`) is the default and the only built-in color theme listed; upstream ones still load if picked before                                                                      |
| `ChatView.tsx`                                                                                                                                                                                                           | the bots rail (`owo/bots`) left of the chat column                                                                                                                                                 |
| `ComposerPromptEditorTiptap.tsx`                                                                                                                                                                                         | "- " becomes a bullet as soon as the space is typed                                                                                                                                                |
| `Sidebar.tsx`, `SidebarChrome.tsx` (footer hover previews, `owo/footerPreviews`), `ProviderModelPicker.tsx`, `ThreadTerminalDrawer.tsx`, `useResizableWidth.ts`, `usePreviewPanelInlineSize.ts`, `threadSidebarWidth.ts` | data attributes for spaces and the model picker morph; double-click reset and owo size limits                                                                                                      |

tests: everything under `apps/web/src/owo/` (unit and browser), the desktop identity tests, and the upstream tests owo's hooks touch (window, entry point, sidebar, react compiler coverage). the update script runs them all; `vp run check:changed <stable tag>` checks everything owo changed.
on macOS, `OWO_DISABLE_VIBRANCY=1` opens a plain opaque window if vibrancy ever misbehaves.

## update to a new stable

```sh
scripts/owo-update.sh          # rebase onto newest stable tag, test, build, install
```

if the rebase stops on conflicts: fix them (or ask claude), `git rebase --continue`, then rerun the script.

### automatic updates

installed copies can update themselves once builds are signed with an apple developer id (macos only
installs updates signed by the same team as the running app). until then the script builds unsigned,
with no update feed, and installs locally.

to turn it on, export these before running the script (a keychain identity name works in place of
the .p12):

```sh
export CSC_LINK=/path/to/developer-id-application.p12 CSC_KEY_PASSWORD=...   # or CSC_NAME="Developer ID Application: ..."
export APPLE_API_KEY=/path/to/AuthKey_XXXX.p8 APPLE_API_KEY_ID=XXXX APPLE_API_ISSUER=...   # notarizing
export T3CODE_APPLE_TEAM_ID=XXXXXXXXXX
```

signed builds carry a feed pointing at this repo's github releases, and the script publishes each one
as release `vX.Y.Z` (dmg, zip and `latest-mac.yml`). versions follow upstream's stable tags, so an
owo-only change reaches installed copies with the next upstream stable; rebuild locally before then.
the first signed build has to be installed by hand, since unsigned copies have no feed.

## build by hand

```sh
vp i
vp run dev:desktop                 # dev
set -a; source <(grep -E '^T3CODE_[A-Z_]+=' .env.example); set +a   # connect ids, or connect is off
T3CODE_DESKTOP_VERSION=0.1.13 vp run dist:desktop:dmg:arm64        # unsigned dmg in release/
```

skipping either env var builds something that looks fine but breaks the phone: no connect ids means
connect is off, and no version stamps the previous release's number.
