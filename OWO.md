# owo code

personal fork of [t3 code](https://github.com/pingdotgg/t3code). unofficial, not affiliated with t3 tools.

## how it's set up

- `owo` branch = latest upstream **stable** tag + owo commits on top (each prefixed `owo:`)
- remotes: `upstream` = pingdotgg/t3code (push disabled), `origin` = rowoldtw/owo-code (private, actions off)
- server code is never touched, so the phone app and t3 connect keep working
- shares `~/.t3` with t3 code: same threads, settings, connect link. run one app at a time
- keeps the `t3code://` scheme on purpose: the server only accepts the renderer from `t3code://app`

## rules

1. never run an older build against `~/.t3` after a newer one used it (db migrations only go forward). same goes for switching back to official t3 code
2. pure looks go in a theme's custom css first (settings → appearance → create theme), not code
3. features live in `apps/web/src/owo/`, with one-line hooks into upstream files
4. one commit per change, `owo:` prefix, with a test when it's behavior
5. anything generic goes upstream as a pr so we stop carrying it

## update to a new stable

```sh
scripts/owo-update.sh          # rebase onto newest stable tag, test, build, install
```

if the rebase stops on conflicts: fix them (or ask claude), `git rebase --continue`, then rerun the script.

## build by hand

```sh
vp i
vp run dev:desktop                 # dev
set -a; source <(grep -E '^T3CODE_[A-Z_]+=' .env.example); set +a   # connect ids, or connect is off
T3CODE_DESKTOP_VERSION=0.1.13 vp run dist:desktop:dmg:arm64        # unsigned dmg in release/
```

skipping either env var builds something that looks fine but breaks the phone: no connect ids means
connect is off, and no version stamps the previous release's number.
