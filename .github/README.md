# OwO Code

my personal fork of [t3 code](https://github.com/pingdotgg/t3code) with a bunch of ui changes i wanted but wouldn't fit upstream.

**unofficial.** not affiliated with, endorsed by, or maintained by t3 tools. all the actual t3 code work is theirs, this just sits on top of their stable releases.

## what's different

- dia-style window on macos: native vibrancy, the sidebar sits right on the window glass and the chat is a rounded page that curves into it
- the sidebar and page move as one piece, the toggle rides the page corner and the traffic lights hide with the sidebar
- chat header fades into the page instead of a solid bar, messages fade out under it
- thread rows are little glass cards, long titles fade out instead of "…"
- thread details panel animates in and out
- renamed to OwO Code so it can sit next to the official app

server code is untouched, so the t3 code phone app and t3 connect keep working with it.

## trying it

there are no prebuilt downloads (yet). to build it yourself on a mac:

```sh
git clone https://github.com/rowoldtw/owocode && cd owocode
curl -fsSL https://vite.plus | bash   # vite+, gives you the pinned node
vp i
set -a; source <(grep -E '^T3CODE_[A-Z_]+=' .env.example); set +a   # t3 connect's public ids
T3CODE_DESKTOP_VERSION=$(git describe --tags --abbrev=0 --exclude 'v*-*' | sed 's/^v//') \
  vp run dist:desktop:dmg:arm64        # unsigned dmg in release/
```

it runs next to t3 code as a client of t3 code's server (pair it once from t3 code's settings → sharing & access), so both show the same threads. owo keeps its own settings in `~/.owo`. see [OWO.md](../OWO.md) for how the fork is put together and kept up to date.

## license

mit, same as upstream. see [LICENSE](../LICENSE).
