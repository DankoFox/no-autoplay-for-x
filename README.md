# No Autoplay for X

A Firefox extension (Manifest V3) that stops X (Twitter) from autoplaying
videos, auto-advancing to the next video, and swiping between videos in the
fullscreen player — so your timeline stays calm and you watch only what you
actually tap.

Works on **Firefox for Android** and desktop Firefox (**128+**).

> Based on ["X com disable autoplay"](https://addons.mozilla.org/en-US/firefox/addon/x-com-disable-autoplay/)
> by UrCatness (CC BY-NC-SA 4.0).

**Status:** submitted to addons.mozilla.org, awaiting review. Not yet
installable from AMO.

## Features

- **No timeline autoplay** — videos stay frozen as you scroll; nothing plays
  until you tap it.
- **Tap to play / resume** — tapping a video starts it, tapping again pauses,
  tapping again resumes.
- **No auto-advance** — when a video ends, it stops. X does not jump to the
  next video.
- **No swipe-to-next** — swiping up/down in the fullscreen player no longer
  jumps to another video.
- **Auto-exit the player** — when a fullscreen video ends, the player closes
  and returns you to the timeline.
- **Read threads in peace** — text stays static, no motion hijacking your
  attention.

### Planned

- More to come (e.g. an options/settings toggle).

## Install

*Coming soon on [addons.mozilla.org](https://addons.mozilla.org/) (Android +
desktop).*

For now, run it locally — see [Development](#development).

## How it works

A content script runs in the page's own "MAIN" world at `document_start` and
monkey-patches `HTMLMediaElement.prototype.play()` so it only allows playback
for the specific video you just tapped. A catch-all `play` listener pauses any
video that starts playing outside a user-started session, and the `ended` event
is stopped before X can auto-advance.

See [AGENTS.md](AGENTS.md) for full technical details and gotchas.

## Development

Requirements: Node.js, `web-ext`, and (for Android) `adb` platform-tools.

```bash
# lint (also checks Android compatibility)
npx web-ext lint

# run on desktop Firefox (hot-reloads on save)
npx web-ext run

# run on Firefox for Android (phone via USB)
npx web-ext run -t firefox-android --android-device <device-id> --firefox-apk org.mozilla.firefox_beta

# package for signing
npx web-ext build
```

Android device setup: enable **Developer options → USB debugging** on the phone,
and **Settings → Remote debugging via USB** in Firefox, then connect via USB.

## Project structure

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (MV3) |
| `content.js` | The autoplay blocker |
| `icon.svg` | Icon (play button behind jail bars) |
| `store/icon-512.png` | 512×512 PNG for the AMO listing (not shipped in the add-on) |
| `store/icon-128.png` | 128×128 PNG variant of the icon (not shipped) |
| `web-ext-config.mjs` | Excludes dev-only files from `web-ext build` |
| `LICENSE` | CC BY-NC-SA 4.0 + attribution |
| `AGENTS.md` | Guidance for AI coding agents |

## Privacy

No data collection, no telemetry, no network requests, no injected ads. The
extension only runs on x.com / twitter.com and does not read or store your
account data.

## License

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
Derived from "X com disable autoplay" by UrCatness — see [LICENSE](LICENSE).

You may fork, modify and redistribute this add-on, including commercially
hosted forks, **only** under the same license and with the original attribution
kept intact.

## Disclaimer

Not affiliated with, endorsed by, or connected to X Corp. "X" and "Twitter" are
trademarks of their respective owners and are used here only to describe what
this extension works with.
