# AMO listing copy — No Autoplay for X

Copy-paste source for the addons.mozilla.org submission form.
Package to upload: `web-ext-artifacts/no_autoplay_for_x-1.0.zip`
Listing icon: `store/icon-512.png`

---

## Name

```
No Autoplay for X
```

## Summary (188 / 250 characters)

```
No timeline autoplay. Videos on X play only when you tap them. No auto-advance to the next video, no swipe-to-next in the fullscreen player, and the player closes itself when a video ends.
```

## Category

Social & Communication

## Description

```
Stops X (Twitter) from playing video at you. Videos stay still until you actually tap them, and once one finishes you go back to what you were reading instead of being carried into the next one.

## What it does

**No timeline autoplay**
Videos in your timeline stay frozen while you scroll. Nothing starts playing on its own.

**Tap to play**
Tap a video to start it. Tap again to pause, tap again to resume. A short grace window bridges the tap and the play call, so normal playback controls keep working.

**No auto-advance**
When a video ends, it stops. X does not jump to the next video in the thread or the timeline.

**No swipe-to-next**
In the fullscreen player, swiping up or down no longer snaps you to another video. You stay on the one you opened.

**Auto-exit the player**
When a fullscreen video finishes, the player closes on its own and returns you to the timeline.

## Why

Video autoplay is designed to hold your attention, not to inform you. This extension puts you back in control: motion only happens when you ask for it.

## Compatibility

- Firefox for Android 128 and later
- Firefox for desktop 128 and later
- Works on x.com and twitter.com

## Privacy

No data collection. No telemetry. No analytics. No network requests. Nothing leaves your browser. The extension only runs on x.com and twitter.com and does not read or store your account data.

## Credits

Based on "X com disable autoplay" by UrCatness, licensed CC BY-NC-SA 4.0. This is an independent rewrite with additional features (auto-advance blocking, swipe blocking, automatic player exit).
```

## License

Creative Commons Attribution Non Commercial Share Alike 4.0 (CC BY-NC-SA 4.0)
— select it from AMO's license dropdown.

## Privacy policy field

```
This extension collects no data. It has no server, makes no network requests,
and stores nothing. It only modifies video playback behavior on x.com and
twitter.com inside your own browser.
```

## Notes to reviewer

```
This is a small, readable extension: one content script, no background script,
no popup, no network access, no storage.

The content script runs with "world": "MAIN" because it overrides
HTMLMediaElement.prototype.play(). The isolated world has a different prototype
object, so patching it there would have no effect on the page.

Behavior summary:
- play() is rejected with a standard NotAllowedError (the same DOMException
  browsers throw for blocked autoplay) unless the user just tapped that specific
  media element.
- A capture-phase "ended" listener calls stopImmediatePropagation() so the site
  cannot auto-advance to the next video, and clicks the media viewer's back
  button to close it.
- One injected <style> sets overflow/touch-action/scroll-snap-type on the media
  viewer's scroll container to disable swipe-to-next.

Nothing is collected, transmitted, or persisted. The only permissions used are
host permissions for *.x.com and *.twitter.com.

On the validation warnings about data_collection_permissions and
strict_min_version: that key is only recognized by Firefox 140+ (desktop) and
142+ (Android), but AMO requires it for new submissions. On Firefox 128-139 it
is ignored, so the add-on still works on the versions we declare support for.
We intentionally keep strict_min_version at 128 to stay available to older
devices rather than raising it to silence these warnings.
```

## Am I sure about Android?

Yes — this listing is Android-ready:

- `browser_specific_settings.gecko_android` is present with
  `strict_min_version: "128.0"`.
- `web-ext lint` reports 0 errors.

The two lint warnings about `data_collection_permissions` are expected: that
key is only *recognized* by Firefox 140 desktop / 142 Android, and is required
by AMO for new submissions. On Firefox 128–139 it is ignored and the add-on
still works.

## Screenshots

AMO requires at least one screenshot. Take your own rather than reusing someone
else's timeline post — a screenshot of another user's tweet in a store listing
is their content, not yours.

Good shots to capture (Android, portrait):

1. Timeline with a video sitting still and its play button visible.
2. Fullscreen player mid-video (shows the clean player without next-video UI).
3. Optionally: the add-on listed in Firefox's add-ons manager, showing the icon.

`adb exec-out screencap -p > screenshot-1.png` from the repo root captures the
phone screen directly.
