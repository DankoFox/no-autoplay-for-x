/*
 * X Autoplay Blocker — content script (MAIN world).
 *
 * Blocks programmatic video/audio autoplay on x.com / twitter.com by
 * monkey-patching HTMLMediaElement.prototype.play() and pausing any media that
 * starts playing outside a user-started "session". Playback is only allowed for
 * the specific media element the user just interacted with, and X is prevented
 * from auto-advancing to the next video once one ends.
 *
 * Derived from "X com disable autoplay" by UrCatness (CC BY-NC-SA 4.0).
 */
(function () {
    'use strict';

    // Guard against double injection (e.g. web-ext reload into an open tab).
    if (window.__xAutoplayBlockerInstalled) return;
    window.__xAutoplayBlockerInstalled = true;

    // Tuning knobs.
    const GRACE_MS = 800;     // tap -> play() handoff window (short)
    const FALLBACK_MS = 100;  // short global window for unresolved targets
    const BLOCK_VIDEO_SWIPE = true; // disable the immersive player's swipe-to-next
    const AUTO_EXIT_PLAYER = true;  // exit the media viewer when a video ends

    // Disable X's vertical swipe-to-next in the immersive media viewer. It is a
    // scroll-snap container ([data-testid="vss-scroll-view"]); neutralizing its
    // scrollability keeps the user on the video they opened.
    if (BLOCK_VIDEO_SWIPE) injectScrollBlockStyles();

    const nativePlay = HTMLMediaElement.prototype.play;

    // `approved`: element -> expiry. Short-lived "the user just touched this"
    // signal bridging the gap between the tap and the play() call.
    const approved = new Map();

    // `session`: media elements the user explicitly started playing. A video
    // stays here until it ends, so normal pause/resume and buffering are not
    // mistaken for autoplay. Clearing on `ended` is what stops the auto-advance.
    const session = new Set();

    let lastInteraction = 0;

    function approve(element) {
        if (element) approved.set(element, Date.now() + GRACE_MS);
    }

    function isApproved(element, now) {
        const expiry = approved.get(element);
        if (expiry === undefined) return false;
        if (now <= expiry) return true;
        approved.delete(element); // prune expired entries
        return false;
    }

    function eventCoords(event) {
        if (typeof event.clientX === 'number' && typeof event.clientY === 'number') {
            return { x: event.clientX, y: event.clientY };
        }
        const touch = (event.touches && event.touches[0]) ||
                      (event.changedTouches && event.changedTouches[0]);
        if (touch) return { x: touch.clientX, y: touch.clientY };
        return null;
    }

    // Resolve an event target to the media element the user interacted with.
    // Deliberately does NOT walk up ancestors looking for any container that
    // holds a video (that would unlock a tweet's video when the user taps a
    // Reply/Like button). We rely on the direct ancestor and the coordinate
    // hit-test (the overlay play button sits on top of the <video>, so the
    // video is present at the tap point).
    function resolveMedia(event) {
        const target = event.target;
        if (!(target instanceof Element)) return null;

        if (target.tagName === 'VIDEO' || target.tagName === 'AUDIO') return target;

        const direct = target.closest ? target.closest('video, audio') : null;
        if (direct) return direct;

        const coords = eventCoords(event);
        if (coords) {
            const els = document.elementsFromPoint(coords.x, coords.y);
            for (const el of els) {
                if (el.tagName === 'VIDEO' || el.tagName === 'AUDIO') return el;
            }
        }

        return null;
    }

    function onInteraction(event) {
        lastInteraction = Date.now();

        const media = resolveMedia(event);
        if (media) {
            approve(media);
            return;
        }

        // Keyboard activation has no coordinates; fall back to the focused
        // media element.
        if (event.type === 'keydown' && document.activeElement instanceof Element) {
            const active = document.activeElement;
            if (active.tagName === 'VIDEO' || active.tagName === 'AUDIO') {
                approve(active);
            } else {
                const v = active.closest ? active.closest('video, audio') : null;
                if (v) approve(v);
            }
        }
    }

    // Capture phase, so we observe the interaction before the site's handlers.
    for (const type of ['pointerdown', 'touchstart', 'mousedown',
                        'pointerup', 'touchend', 'click', 'keydown']) {
        window.addEventListener(type, onInteraction, true);
    }

    // The gate: reject programmatic play(), allow user-initiated playback.
    HTMLMediaElement.prototype.play = function () {
        const now = Date.now();
        const ok = session.has(this) || isApproved(this, now) ||
                   (now - lastInteraction) < FALLBACK_MS;

        if (!ok) {
            return Promise.reject(
                new DOMException('Autoplay blocked by X Autoplay Blocker.', 'NotAllowedError')
            );
        }

        session.add(this);
        const el = this;
        const result = nativePlay.apply(this, arguments);

        // If playback never actually starts, don't keep the session alive.
        if (result && typeof result.catch === 'function') {
            result.catch(function () { session.delete(el); });
        }
        return result;
    };

    // Catch-all: pause any media that actually starts playing outside a
    // user-started session. This covers native muted `autoplay` (which bypasses
    // the JS play() patch) and any other path that slips through the gate.
    document.addEventListener('play', function (event) {
        const el = event.target;
        if (!(el instanceof HTMLMediaElement)) return;
        if (session.has(el)) return;
        el.pause();
    }, true);

    // When a video finishes: end its session, stop the `ended` event from
    // reaching X's own handlers (so X can't auto-advance to the next video),
    // and optionally auto-exit the media viewer back to the timeline.
    document.addEventListener('ended', function (event) {
        const el = event.target;
        if (!(el instanceof HTMLMediaElement)) return;
        session.delete(el);
        event.stopImmediatePropagation();
        if (AUTO_EXIT_PLAYER) exitMediaViewer();
    }, true);

    function injectScrollBlockStyles() {
        try {
            const style = document.createElement('style');
            style.id = '__x-autoplay-blocker-scroll-block';
            style.textContent = '[data-testid="vss-scroll-view"]{' +
                'overflow:hidden !important;' +
                'touch-action:none !important;' +
                'scroll-snap-type:none !important;}';
            (document.head || document.documentElement).appendChild(style);
        } catch (e) { /* ignore */ }
    }

    // Close X's immersive media viewer by clicking its back button. Only fires
    // when the viewer is actually open (the button only exists there), so
    // inline timeline videos are unaffected.
    function exitMediaViewer() {
        try {
            const back = document.querySelector('[data-testid^="immersive-tweet-back-button"]');
            if (back) back.click();
        } catch (e) { /* ignore */ }
    }

    // Defense in depth: neutralize the `autoplay` attribute on media elements
    // the site adds dynamically.
    function disarm(element) {
        try {
            if (element.autoplay !== undefined) element.autoplay = false;
            if (element.hasAttribute && element.hasAttribute('autoplay')) {
                element.removeAttribute('autoplay');
            }
        } catch (e) { /* ignore */ }
    }

    function scan(node) {
        if (!(node instanceof Element)) return;
        if (node.matches && node.matches('video, audio')) disarm(node);
        if (node.querySelectorAll) {
            node.querySelectorAll('video, audio').forEach(disarm);
        }
    }

    function startObserver() {
        const root = document.documentElement || document;
        const observer = new MutationObserver(function (mutations) {
            for (const m of mutations) {
                for (const node of m.addedNodes) scan(node);
            }
        });
        observer.observe(root, { childList: true, subtree: true });
    }

    if (document.documentElement) {
        startObserver();
    } else {
        document.addEventListener('DOMContentLoaded', startObserver, { once: true });
    }
})();
