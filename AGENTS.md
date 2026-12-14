# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project

A Firefox WebExtension (Manifest V3) that disables video autoplay on X
(x.com / twitter.com) by monkey-patching `HTMLMediaElement.prototype.play()`
so videos only play when the user actually taps/clicks them. It also stops X
from auto-advancing to the next video once one ends.

Targets Firefox for Android (and desktop), Firefox 128+.

## Features & roadmap

Implemented:
- Block timeline autoplay — videos only play on tap.
- Tap-to-play / tap-to-resume — per-video approval + coordinate hit-testing.
- Block auto-advance — the `ended` event is stopped before X's handlers see it,
  so X does not jump to the next video.
- Disable swipe-to-next — the immersive media viewer's vertical scroll-snap
  container (`[data-testid="vss-scroll-view"]`) is made non-scrollable.
- Auto-exit the player — when a video ends in the media viewer, its back button
  is clicked to close the viewer and return to the timeline.

Planned:
- Possibly a settings/options UI (currently the extension is always-on; there
  is no popup or options page).

## Architecture

- Pure content script. No background script, no popup, no options UI.
- `content.js` runs at `document_start` in `world: "MAIN"` so it can patch the
  page's own `HTMLMediaElement` prototype. (The isolated world has a *different*
  prototype object, so patching there would do nothing.)
- The `play()` patch rejects with `NotAllowedError` (the same DOMException
  browsers throw when blocking autoplay) unless the specific media element was
  recently interacted with.

### How the blocker decides to allow playback

1. Interaction events (`pointerdown`, `touchstart`, `mousedown`, `pointerup`,
   `touchend`, `click`, `keydown`) are captured in the capture phase.
2. The event target is resolved to a specific `<video>`/`<audio>` element via
   `closest('video, audio')` and a coordinate hit-test (`document.elementsFromPoint`).
   This is why the overlay play button works: it sits on top of the `<video>`,
   so the video appears in the hit-test at the tap point.
3. The resolved element is "approved" for a short window (`GRACE_MS`) to bridge
   the tap -> `play()` call. A short global fallback (`FALLBACK_MS`) covers
   unresolved targets.
4. When `play()` is allowed, the element is added to a `session` set that lasts
   until the video ends — so pause/resume and buffering are not mistaken for
   autoplay.
5. A capture-phase `play` event listener pauses any media element that starts
   playing outside a session. This catches native muted `autoplay` (which
   bypasses the JS `play()` patch) and, combined with the `ended` listener that
   clears the session, stops X from auto-advancing to the next video once one
   ends.

### How auto-advance is stopped

X listens for the video `ended` event (via React's delegated root listener or a
native element listener) to trigger the "next video" advance. `content.js`
registers a capture-phase `ended` listener on `document` that calls
`event.stopImmediatePropagation()`, so X's handlers never fire and the advance
never happens. Trade-off: X's "replay" overlay may also be suppressed; the
video freezes on its last frame and can still be replayed by tapping it.

With `AUTO_EXIT_PLAYER` enabled, the same `ended` handler also closes the media
viewer by clicking its back button (`[data-testid^="immersive-tweet-back-button"]`).
The button only exists inside the media viewer, so inline timeline videos are
unaffected. This replaces the "freeze on last frame" behavior with an automatic
return to the timeline.

### How swipe-to-next is disabled

X's immersive media viewer stacks videos vertically inside a scroll-snap
container with `data-testid="vss-scroll-view"` (`scroll-snap-type: y mandatory`).
Swiping up/down scrolls this container to snap to the next/previous video.
`injectScrollBlockStyles()` injects a `<style>` that sets `overflow: hidden`,
`touch-action: none`, and `scroll-snap-type: none` on it, which disables the
swipe entirely (toggle with `BLOCK_VIDEO_SWIPE`).

## Files

- `manifest.json` — MV3 manifest.
- `content.js`  — the autoplay blocker.
- `icon.svg`    — icon (play button behind jail bars). 2048x2048 viewBox,
  near-black `#0f161b`, light `#e1e7eb`, red play `#fe1d56`.
- `twitter_new_svg.svg` — raw output from the SVG generator; kept for
  provenance, NOT shipped.
- `store/icon-512.png` — 512x512 PNG for the AMO listing icon (uploaded
  separately, NOT shipped).
- `web-ext-config.mjs` — `ignoreFiles` list keeping dev-only files out of the
  package.
- `LICENSE`     — CC BY-NC-SA 4.0 pointer + attribution.
- `README.md`   — user-facing documentation.
- `.gitignore`  — ignores `node_modules/`, web-ext artifacts, `*.xpi`.

## Critical constraints / gotchas

- `world: "MAIN"` requires Firefox 128+. Keep `strict_min_version >= 128.0` for
  BOTH `gecko` and `gecko_android`, otherwise the script silently runs in the
  isolated world and does nothing.
- `browser_specific_settings.gecko_android` MUST be present or AMO will not
  list the add-on as Android-compatible.
- MAIN-world scripts have NO access to WebExtension APIs (`browser.*` /
  `chrome.*`). Keep `content.js` self-contained.
- License: CC BY-NC-SA 4.0 (derived from UrCatness's "X com disable autoplay").
  Public republishing must retain attribution and the same license.
- `gecko_android.strict_min_version` cannot be `"*"`.
- Do NOT add an ancestor-walk that approves any container holding a video — it
  causes false positives (e.g. tapping a tweet's Reply button would unlock that
  tweet's video). Prefer `closest('video')` + coordinate hit-testing.
- The swipe-block depends on X's internal `data-testid="vss-scroll-view"`
  selector. If X renames it, swipe-to-next silently returns — update the
  selector in `injectScrollBlockStyles()`.

## Test (Firefox for Android)

Requires `web-ext` (npm) and `adb` platform-tools.

1. Phone: Developer options -> USB debugging ON.
   Firefox Beta: Settings -> Remote debugging via USB ON.
2. Run and iterate (auto-reloads on save):
   ```
   web-ext run -t firefox-android --android-device <id> --firefox-apk org.mozilla.firefox_beta
   ```
3. Debug console: desktop Firefox -> `about:debugging` -> Enable USB Devices ->
   Connect -> Inspect.

Test checklist:
- [ ] Timeline videos do not autoplay on scroll.
- [ ] Tap plays a video.
- [ ] Tap resumes a paused video.
- [ ] Scroll gesture starting on a video does not unlock it.
- [ ] Video ends -> does NOT auto-advance to the next video.
- [ ] Swiping in the fullscreen player does not change videos.
- [ ] Video ends in the fullscreen player -> player closes on its own.
- [ ] Text threads stay static.

### Tuning the mobile heuristic

Mobile scroll gestures also fire `touchstart`/`pointerdown`, so approving on
"down" events can in principle unlock the video under the finger during a
scroll. The per-element approval + short grace window mitigates this, but if a
scroll-into-view autoplay sneaks through, adjust `GRACE_MS` downward or gate
approval on `pointerup`/`touchend`/`click` only. Verify on a real device.

## Development workflow

- Git repo on branch `main`. Commit each meaningful change with a short
  imperative message (`Add ...`, `Fix ...`).
- `node --check content.js` — validate JS syntax.
- `npx web-ext lint` — validate manifest + Android compatibility.
- `npx web-ext build` — package; `web-ext-config.mjs` keeps `store/`,
  `AGENTS.md`, and `twitter_new_svg.svg` out of the XPI. A correct package has
  exactly 5 files: `manifest.json`, `content.js`, `icon.svg`, `README.md`,
  `LICENSE`.
- After editing `icon.svg`, regenerate the listing PNG:
  `rsvg-convert -w 512 -h 512 icon.svg -o store/icon-512.png` (also handy for a
  quick visual check: `rsvg-convert -w 96 -h 96 icon.svg -o /tmp/icon-96.png`).
- `npx web-ext run` (desktop) / `npx web-ext run -t firefox-android ...`
  (Android) — hot-reload while iterating.
- The content script is guarded against double injection
  (`window.__xAutoplayBlockerInstalled`), but after an edit you still must
  reload the open x.com tab for the new script to take effect.

## Publish (AMO)

Before submitting:
1. `gecko.id` is `no-autoplay-for-x@dankofox` (permanent — AMO will not let you
   change it after the first upload).
2. Display name is "No Autoplay for X" (distinct from the original's name).
3. Keep the CC BY-NC-SA 4.0 license + attribution to UrCatness.

Then:
1. `web-ext lint` (checks Android-incompatible keys/APIs).
2. `web-ext sign` / AMO developer hub -> public listing.

### Known benign lint warnings

`web-ext lint` reports `KEY_FIREFOX_UNSUPPORTED_BY_MIN_VERSION` /
`KEY_FIREFOX_ANDROID_UNSUPPORTED_BY_MIN_VERSION` for
`data_collection_permissions`, because that key is only *recognized* by Firefox
140 (desktop) / 142 (Android), while we set `strict_min_version: 128` to keep
the extension working as broadly as possible. This is intentional:

- `data_collection_permissions` is REQUIRED by AMO for new submissions (since
  Nov 2025), so it must stay in the manifest.
- On Firefox 128–139 it is simply ignored (it is declarative metadata, not a
  functional API), so the extension still works.

Do not "fix" the warning by bumping `strict_min_version` to 140/142 — that
would needlessly drop Firefox 128–141 users.
