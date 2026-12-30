'use strict';
/*
 * ui.js: the shell every screen shares. HTML helpers, the modal layer, toasts,
 * and the handbook, settings and confirmation dialogs.
 * Buttons carry data-act="name" or data-act="name:argument"; main.js routes them.
 */
const ALUI = (function (D, L, A, icon) {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => Math.round(n).toLocaleString('en-US');
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  // One button. opts: { icon, cls, disabled, label, sub }
  function btn(text, act, opts) {
    const o = opts || {};
    return '<button type="button" class="btn ' + (o.cls || '') + '" data-act="' + act + '"' + (o.disabled ? ' disabled' : '') + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') + '>' +
      (o.icon ? icon(o.icon) : '') + (text ? '<span>' + text + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</span>' : '') + '</button>';
  }
  const iconBtn = (name, act, label, cls, disabled) => '<button type="button" class="icon-btn ' + (cls || '') + '" data-act="' + act + '" aria-label="' + esc(label) + '"' + (disabled ? ' disabled' : '') + '>' + icon(name) + '</button>';

  function mount(cls, html) {
    const s = $('screen');
    s.className = 'page ' + cls;
    s.innerHTML = html;
    s.scrollTop = 0;
  }

  /* ---------- modal layer ---------- */
  const stack = [];
  let restore = null;

  // onBack runs when the player presses back; by default the dialog just closes.
  function open(html, opts) {
    const o = Object.assign({ cls: '', onBack: null, sticky: false }, opts);
    if (!stack.length) restore = document.activeElement;
    stack.push({ html, o });
    show();
  }
  function focusEl(el) { if (el) { try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }
  function show() {
    const el = $('overlay'), screen = $('screen'), top = stack[stack.length - 1];
    if (!top) {
      el.hidden = true; el.innerHTML = '';
      screen.removeAttribute('inert');
      screen.removeAttribute('aria-hidden');
      if (restore && restore !== document.body && document.contains(restore) && !restore.disabled) focusEl(restore);
      restore = null;
      return;
    }
    el.hidden = false;
    el.innerHTML = '<div class="modal ' + top.o.cls + '" role="dialog" aria-modal="true" tabindex="-1">' + top.html + '</div>';
    const box = el.firstChild, h = box.querySelector('h1, h2');
    if (h) { h.id = 'modal-title'; box.setAttribute('aria-labelledby', h.id); }
    if (top.o.ready) top.o.ready(box);
    focusEl(box);
    if (screen.contains(document.activeElement)) document.activeElement.blur();
    screen.setAttribute('inert', '');
    screen.setAttribute('aria-hidden', 'true');
  }

  const focusables = box => Array.prototype.slice.call(box.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter(el => el.getClientRects().length > 0);
  document.addEventListener('keydown', e => {
    if (!stack.length || e.key !== 'Tab') return;
    const box = document.querySelector('#overlay .modal');
    if (!box) return;
    const items = focusables(box), active = document.activeElement;
    if (!items.length) { e.preventDefault(); focusEl(box); return; }
    const first = items[0], last = items[items.length - 1];
    if (!box.contains(active) || active === box) { e.preventDefault(); focusEl(e.shiftKey ? last : first); }
    else if (e.shiftKey && active === first) { e.preventDefault(); focusEl(last); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); focusEl(first); }
  });
  document.addEventListener('focusin', e => {
    if (!stack.length) return;
    const box = document.querySelector('#overlay .modal');
    if (box && !box.contains(e.target)) focusEl(box);
  });
  function close() { stack.pop(); show(); }
  function closeAll() { stack.length = 0; show(); }
  function back() {
    const top = stack[stack.length - 1];
    if (!top) return false;
    if (top.o.onBack) top.o.onBack(); else close();
    return true;
  }

  let toastTimer = 0;
  function toast(text, glyph) {
    const t = $('toast');
    t.innerHTML = (glyph ? icon(glyph) : '') + '<span>' + esc(text) + '</span>';
    t.className = 'on';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ''; }, 2200);
  }

  function hush() { clearTimeout(toastTimer); $('toast').className = ''; }

  /* ---------- shared pieces ---------- */
  const rule = '<div class="rule" aria-hidden="true"></div>';
  function heading(eyebrow, title) { return '<p class="eyebrow">' + eyebrow + '</p><h2>' + title + '</h2>'; }
  function meter(cls, value, max, label) {
    const p = Math.max(0, Math.min(100, 100 * value / max));
    return '<div class="meter ' + cls + '" role="img" aria-label="' + esc(label || value + ' of ' + max) + '"><s style="width:' + p + '%"></s><i style="width:' + p + '%"></i><b>' + (label || '') + '</b></div>';
  }

  /* ---------- dialogs ---------- */
  function confirm(title, text, yes, act, opts) {
    const o = Object.assign({ no: 'Never mind', danger: false }, opts);
    open('<h2>' + title + '</h2><p>' + text + '</p><div class="stack">' + btn(yes, act, { cls: o.danger ? 'danger wide' : o.stay ? 'wide' : 'primary wide' }) + btn(o.no, 'close', { cls: o.stay ? 'primary wide' : 'wide' }) + '</div>', { cls: 'small' });
  }

  function handbook() {
    open('<div class="modal-head">' + heading('The arena handbook', 'Pick your moment.') + '</div><div class="modal-scroll"><ul class="handbook">' +
      D.HANDBOOK.map(h => '<li><span class="disc">' + icon(h.icon) + '</span><div><h3>' + h.title + '</h3><p>' + h.text + '</p></div></li>').join('') +
      '</ul><h3 class="sub">Know them by their stance</h3><ul class="handbook">' +
      D.STYLE_ORDER.map(k => '<li><span class="disc">' + icon({ guard: 'guard', nimble: 'twin', ranged: 'bow', heavy: 'heavy', mage: 'magic' }[k]) + '</span><div><h3>' + D.STYLES[k].name + '</h3><p>' + D.STYLES[k].tell + '</p></div></li>').join('') +
      '</ul></div><div class="modal-foot">' + btn('Understood', 'close', { cls: 'primary wide' }) + '</div>', { cls: 'tall' });
  }

  function toggle(key, on, name, note, glyph) {
    return '<button type="button" class="toggle" role="switch" aria-checked="' + on + '" data-act="toggle:' + key + '">' + icon(glyph) + '<span><b>' + name + '</b><small>' + note + '</small></span><i class="knob"></i></button>';
  }
  function slider(key, value, name, glyph) {
    return '<label class="slider">' + icon(glyph) + '<b>' + name + '</b><output id="out-' + key + '">' + Math.round(value * 100) + '</output><input type="range" min="0" max="100" step="5" value="' + Math.round(value * 100) + '" data-slide="' + key + '" aria-label="' + name + ' volume" style="--v:' + Math.round(value * 100) + '%"></label>';
  }
  function settings(S, info) {
    open('<div class="modal-head">' + heading('At your convenience', 'Settings') + '</div><div class="modal-scroll">' +
      slider('music', S.music, 'Music', 'note') + slider('sfx', S.sfx, 'Sound effects', 'horn') +
      toggle('haptics', S.haptics, 'Vibration', info.isApp ? 'Feel the heavy ones.' : 'Only in the Android app.', 'buzz') +
      toggle('brisk', S.brisk, 'Brisk bouts', 'Quicker animations in the arena.', 'speed') +
      toggle('reducedMotion', S.reducedMotion, 'Reduced motion', 'No shaking, fewer particles.', 'leaf') +
      '<p class="fine center">Ash &amp; Laurel ' + esc(info.version) + '<br>No ads, no network, no tracking. Your story stays on this device.</p></div><div class="modal-foot">' +
      btn('Done', 'close', { cls: 'primary wide' }) + '</div>', { cls: 'tall' });
  }

  return { $, esc, num, plural, btn, iconBtn, icon, mount, open, close, closeAll, back, toast, hush, rule, heading, meter, confirm, handbook, settings,
    get modal() { return stack.length > 0; } };
})(ALData, ALLogic, ALArt, ALIcons);
