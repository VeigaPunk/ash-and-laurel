'use strict';
/*
 * platform.js: the one place that knows whether we are inside the Android app
 * (window.AndroidBridge, see MainActivity.java) or an ordinary browser.
 */
const ALPlatform = (function () {
  const native = typeof window.AndroidBridge !== 'undefined' ? window.AndroidBridge : null;
  const PREFIX = 'ash-laurel.';
  const memory = {}; // last resort when storage is blocked
  let haptics = true;

  function load(key) {
    try { if (native) return native.load(key) || null; } catch (e) { /* fall through */ }
    try { return window.localStorage.getItem(PREFIX + key); } catch (e) { return memory[key] || null; }
  }
  function save(key, value) {
    try { if (native) return native.save(key, value) !== false; } catch (e) { /* fall through */ }
    try { window.localStorage.setItem(PREFIX + key, value); return true; } catch (e) { memory[key] = value; return false; }
  }
  // kinds: tick, medium, heavy, victory, defeat
  function buzz(kind) {
    if (!haptics || !native) return;
    try { native.haptic(kind); } catch (e) { /* no vibrator */ }
  }
  function keepAwake(on) { try { if (native) native.keepScreenOn(!!on); } catch (e) { /* ignore */ } }
  function version() { try { if (native) return native.version(); } catch (e) { /* ignore */ } return 'browser'; }
  function exit() { try { if (native) { native.exit(); return true; } } catch (e) { /* ignore */ } return false; }

  // Called by the shell whenever window insets change; values are CSS pixels.
  function setInsets(top, right, bottom, left) {
    const s = document.documentElement.style;
    s.setProperty('--sat', top + 'px'); s.setProperty('--sar', right + 'px');
    s.setProperty('--sab', bottom + 'px'); s.setProperty('--sal', left + 'px');
    window.dispatchEvent(new Event('resize'));
  }
  return { isApp: !!native, load, save, buzz, keepAwake, version, exit, setInsets, setHaptics(on) { haptics = on; } };
})();
