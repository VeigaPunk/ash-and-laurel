'use strict';
/*
 * main.js: boots the game, owns the current state, routes every tap and the
 * back button, and runs the frame loop. window.AshLaurel is the surface used
 * by MainActivity.java (back, pause, resume, insets) and by the test scripts.
 */
(function (D, L, A, F, U, S, B, P, Sound) {
  const canvas = document.createElement('canvas');
  canvas.id = 'stage';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The arena');
  const arena = ALArena.create(canvas);

  let g = null;              // the gladiator in play
  let mode = 'title';
  let draft = null, shopTab = 'W', settings, hidden = false, pending = null, lastResult = null;
  let speed = 1;             // only ever changed by test scripts

  /* ---------- saving ---------- */
  let saveWarned = false;
  function readSave() {
    return L.validateSave(P.load('save')) || L.validateSave(P.load('backup'));
  }
  function save() {
    if (!g) return;
    const text = JSON.stringify(g), old = P.load('save');
    // Keep the last good story: a torn write costs one bout, not a campaign.
    if (old && old !== text && L.validateSave(old)) P.save('backup', old);
    // After the caller's own toast or screen change, so it is not immediately cleared.
    if (!P.save('save', text) && !saveWarned) { saveWarned = true; setTimeout(() => U.toast('Progress could not be saved. Free up space.', 'laurel'), 0); }
  }
  function saveSettings() { P.save('settings', JSON.stringify(settings)); }
  function applySettings() {
    Sound.setVolume(settings.music, settings.sfx);
    P.setHaptics(settings.haptics);
    arena.brisk = settings.brisk;
    arena.reduced = settings.reducedMotion;
    document.documentElement.classList.toggle('calm', settings.reducedMotion);
  }

  /* ---------- pictures on the canvas ---------- */
  const myLook = () => F.playerLook(g, D);
  function mountStage(scene) {
    const slot = U.$('slot');
    if (!slot) { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); return; }
    slot.appendChild(canvas);
    if (scene) arena.setScene(scene); else arena.resize();
  }
  function duelScene() {
    const o = L.opponent(g.progress);
    return { stage: o.stage, player: myLook(), foe: F.foeLook(o, D), range: 2, floor: .69, zoom: 1.25 };
  }

  const TITLE_PAIR = () => {
    const old = readSave();
    const me = old || L.newGladiator({ name: 'Rook', color: 0 });
    const stage = old ? Math.min(19, Math.floor(old.progress / 4)) : 0;
    return { stage, player: F.playerLook(old ? me : Object.assign(me, { armor: 2, weapon: 2 }), D), foe: F.foeLook(L.opponent(stage * 4 + 3), D), range: 2, floor: .575 };
  };

  /* ---------- screens ---------- */
  function go(next) {
    mode = next;
    U.hush();
    U.closeAll();
    document.body.setAttribute('data-mode', mode);
    P.keepAwake(mode === 'combat');
    switch (mode) {
      case 'title': g = null; S.title(readSave()); mountStage(TITLE_PAIR()); Sound.theme('title'); break;
      case 'create': S.create(draft); mountStage({ stage: 0, solo: 'player', base: 'idle', zoom: 1.12, player: draftLook() }); Sound.theme('title'); break;
      case 'hub': S.hub(g); mountStage(g.completed ? { stage: 19, solo: 'player', player: myLook(), base: 'stand', floor: .74 } : duelScene()); Sound.theme('title'); break;
      case 'shop': S.shop(g, shopTab); mountStage(); Sound.theme('title'); break;
      case 'crowns': {
        S.crowns(g); mountStage(); Sound.theme('title');
        const now = U.$('now'); if (now) { const box = now.closest('.scroll'); box.scrollTop = now.offsetTop - box.clientHeight / 2; }
        break;
      }
      case 'records': S.records(g); mountStage(); Sound.theme('title'); break;
      default:
    }
  }
  const draftLook = () => F.playerLook({ skin: draft.skin, hair: draft.hair, color: draft.color, weapon: 0, armor: 0 }, D);

  function newDraft() {
    draft = { name: D.NAMES[Math.floor(Math.random() * D.NAMES.length)], color: 0, skin: 0, hair: 0, stats: { str: 4, agi: 4, vit: 4, wis: 4 }, points: 8 };
    go('create');
  }
  function findAct(root, act) {
    const all = root.querySelectorAll('[data-act]');
    for (let i = 0; i < all.length; i++) if (all[i].getAttribute('data-act') === act) return all[i];
    return null;
  }
  function focusMemory() {
    const screen = U.$('screen'), el = document.activeElement;
    if (!el || el === screen || el === document.body || !screen.contains(el)) return null;
    const act = el.getAttribute('data-act'), box = el.closest('.stat, .segment, .item, .tonic-card, .chips, .swatches'), near = [];
    if (box) Array.prototype.forEach.call(box.querySelectorAll('[data-act]'), b => {
      const a = b.getAttribute('data-act'); if (a && near.indexOf(a) < 0) near.push(a);
    });
    const heads = Array.prototype.slice.call(screen.querySelectorAll('h1, h2, h3'));
    let head = -1;
    heads.forEach((h, i) => { if (h.compareDocumentPosition(el) & 4) head = i; });
    return { id: el.id || '', act: act || '', near, head };
  }
  function focusRestore(m) {
    if (!m) return;
    const screen = U.$('screen'), ok = el => el && screen.contains(el) && !el.disabled;
    let el = m.id ? document.getElementById(m.id) : null;
    if (!ok(el)) el = m.act ? findAct(screen, m.act) : null;
    for (let i = 0; i < m.near.length && !ok(el); i++) el = findAct(screen, m.near[i]);
    if (!ok(el)) {
      const heads = screen.querySelectorAll('h1, h2, h3');
      el = heads[m.head] || heads[0];
      if (el) el.setAttribute('tabindex', '-1');
    }
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  function redrawCreate() {
    const box = document.querySelector('.create .scroll'), top = box ? box.scrollTop : 0, mem = focusMemory();
    S.create(draft);
    U.$('slot').appendChild(canvas);
    arena.setLook('player', draftLook());
    const again = document.querySelector('.create .scroll'); if (again) again.scrollTop = top;
    focusRestore(mem);
  }
  // Re-render in place, keeping the scroll position, keyboard focus and the running picture.
  function redraw(render) {
    const box = document.querySelector('#screen .scroll'), top = box ? box.scrollTop : 0, mem = focusMemory();
    render();
    mountStageKeep();
    const again = document.querySelector('#screen .scroll'); if (again) again.scrollTop = top;
    focusRestore(mem);
  }
  function mountStageKeep() { const slot = U.$('slot'); if (slot) { slot.appendChild(canvas); arena.resize(); } }

  /* ---------- bouts ---------- */
  function askFight(progress, rematch) {
    const o = L.opponent(progress);
    pending = { progress, rematch };
    if (!o.champ) return beginBout();
    mode = 'champion';
    U.closeAll();
    document.body.setAttribute('data-mode', mode);
    S.champion(o, rematch);
    mountStage({ stage: o.stage, solo: 'foe', foe: F.foeLook(o, D), floor: window.innerHeight < 740 ? .45 : .5, zoom: 1.35, spot: true, base: 'idle' });
    Sound.theme('champion', o.stage);
    Sound.fx('rally');
    P.buzz('medium');
  }
  function beginBout() {
    const bout = L.createBout(g, pending.progress, pending.rematch), o = bout.foe;
    mode = 'combat';
    U.closeAll(); U.hush();
    document.body.setAttribute('data-mode', mode);
    P.keepAwake(true);
    B.start({ g, bout, arena, save, fx: Sound.fx, buzz: P.buzz, done: endBout });
    mountStage({ stage: o.stage, player: myLook(), foe: F.foeLook(o, D), range: bout.range });
    B.refresh();
    Sound.theme(o.champ ? 'champion' : 'combat', o.stage);
    Sound.fx('murmur');
  }
  function endBout() {
    const bout = B.bout, out = L.settle(g, bout);
    if (!out) return;
    B.stop();
    g.lessons = g.lessons || out.won;
    save();
    P.keepAwake(false);
    P.buzz(out.won ? 'victory' : 'defeat');
    lastResult = { out, foe: bout.foe, line: line(out, bout) };
    if (out.completed) {
      mode = 'ending';
      document.body.setAttribute('data-mode', mode);
      S.ending(g);
      mountStage({ stage: 19, solo: 'player', player: myLook(), floor: window.innerHeight < 740 ? .31 : .42 });
      arena.celebrate('player');
      Sound.theme('ending'); Sound.fx('crown');
      return;
    }
    mode = 'result';
    document.body.setAttribute('data-mode', mode);
    S.result(g, out, bout.foe, lastResult.line);
    mountStage();
    if (bout.yielded) arena.setScene({ stage: bout.foe.stage, solo: 'player', player: myLook(), base: 'stand' });
    Sound.theme('title');
    Sound.fx(out.won ? (out.crown ? 'crown' : 'victory') : 'defeat');
    if (out.levels) setTimeout(() => Sound.fx('levelup'), 1500);
    const now = document.querySelector('.rewards'); if (now) now.classList.add('in');
  }
  function line(out, bout) {
    const pick = list => list[(g.records.wins * 7 + g.records.losses * 3 + bout.turn) % list.length];
    if (bout.yielded) return 'Discretion has a small fee.';
    if (!out.won) return pick(D.DEFEAT_LINES);
    if (out.crown) return bout.foe.name + ' hands it over with something like relief.';
    if (bout.damageTaken === 0) return 'Not a scratch. The healer sends a disappointed note.';
    if (bout.hp < L.maxHp(g) * .15) return 'By a thread. The thread has asked for a raise.';
    return pick(D.VICTORY_LINES);
  }

  function pause() {
    if (mode !== 'combat' || U.modal) return;
    Sound.duck(true);
    U.open('<p class="eyebrow">Let the crowd wait</p><h2>At your leisure.</h2><p>Yield the bout to return to the quarter. Crowns, gear and progress are safe; the healer takes a small fee and tonics already drunk are not returned.</p><div class="stack">' +
      U.btn('Resume', 'close', { cls: 'primary wide', icon: 'play' }) + '<div class="pair">' + U.btn('Handbook', 'help', { icon: 'book' }) + U.btn('Settings', 'settings', { icon: 'gear' }) + '</div>' + U.btn('Yield this bout', 'yield', { cls: 'wide danger' }) + '</div>', { cls: 'small' });
  }

  /* ---------- taps ---------- */
  const ACTIONS = {
    close() { U.close(); },
    help() { U.handbook(); },
    settings() { U.settings(settings, { isApp: P.isApp, version: P.version() }); },
    continue() { g = readSave(); if (!g) return go('title'); go('hub'); },
    new() {
      const old = readSave();
      if (!old) return newDraft();
      U.confirm('A new challenger?', 'This replaces the story on this device. ' + U.esc(old.name) + ' has won ' + U.plural(old.progress, 'bout') + ' and would like you to think it over.', 'Start over', 'new-confirm', { no: 'Keep my story', danger: true });
    },
    'new-confirm'() { newDraft(); },
    title() { save(); go('title'); },
    back() { back(); },
    go(arg) { if (g) go(arg); },
    // creation
    color(i) { draft.color = +i; redrawCreate(); }, skin(i) { draft.skin = +i; redrawCreate(); }, hair(i) { draft.hair = +i; redrawCreate(); },
    dice() { let n; do { n = D.NAMES[Math.floor(Math.random() * D.NAMES.length)]; } while (n === draft.name); draft.name = n; U.$('name').value = n; },
    preset(id) { const p = D.PRESETS.find(x => x.id === id); draft.stats = Object.assign({}, p.stats); draft.points = 0; redrawCreate(); },
    'draft-plus'(k) { if (draft.points > 0) { draft.points--; draft.stats[k]++; Sound.fx('point'); redrawCreate(); } },
    'draft-minus'(k) { if (draft.stats[k] > 4) { draft.points++; draft.stats[k]--; redrawCreate(); } },
    begin() {
      if (draft.points > 0) return;
      g = L.newGladiator({ name: draft.name, color: draft.color, skin: draft.skin, hair: draft.hair, stats: draft.stats, seed: (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0 });
      P.save('backup', '');
      save();
      go('hub');
      U.toast('Welcome to the quarter, ' + g.name + '.', 'laurel');
    },
    // the quarter
    spend(k) {
      if (!L.spendPoint(g, k)) return;
      save(); Sound.fx('point'); P.buzz('tick');
      if (mode === 'result') redraw(() => { S.result(g, lastResult.out, lastResult.foe, lastResult.line); document.querySelector('.rewards').classList.add('in', 'still'); }); else redraw(() => S.hub(g));
    },
    'shop-tab'(t) { shopTab = t; if (mode === 'shop') { redraw(() => S.shop(g, shopTab)); } else go('shop'); },
    gear(arg) {
      const kind = arg[0], tier = +arg.slice(1), offer = L.gearOffer(g, kind, tier), name = (kind === 'W' ? D.WEAPONS : D.ARMOR)[tier].name;
      if (offer.state === 'poor') { Sound.fx('deny'); return U.toast((offer.price - g.gold) + ' gold short. The smith does not haggle.', 'coin'); }
      if (!L.takeGear(g, kind, tier)) return;
      save(); Sound.fx(offer.state === 'buy' ? 'buy' : 'equip'); P.buzz('medium');
      redraw(() => S.shop(g, shopTab));
      U.toast(name + (offer.state === 'buy' ? ' is yours.' : ' equipped.'), 'check');
    },
    tonic() {
      if (!L.buyTonic(g)) { Sound.fx('deny'); return U.toast(g.potions >= L.MAX_TONICS ? 'Five is the limit. Doctor’s orders.' : 'Not enough gold.', 'potion'); }
      save(); Sound.fx('coin'); P.buzz('tick');
      redraw(() => S.shop(g, shopTab));
    },
    // bouts
    fight() { if (g && !g.completed) askFight(g.progress, false); },
    rematch(i) { if (g && +i < Math.floor(g.progress / 4)) askFight(+i * 4 + 3, true); },
    face() { beginBout(); },
    play(kind) { if (!U.modal) B.play(kind); },
    'skip-lessons'() { B.skipLessons(); },
    pause() { pause(); },
    yield() { U.confirm('Yield the bout?', 'The healer will patch you up. Crowns, gear and gold are safe, apart from the usual small fee.', 'Yield', 'yield-confirm', { no: 'Keep fighting', danger: true }); },
    'yield-confirm'() { U.closeAll(); Sound.duck(false); B.yieldNow(); endBout(); },
    toggle(key) { settings[key] = !settings[key]; saveSettings(); applySettings(); const t = document.querySelector('[data-act="toggle:' + key + '"]'); if (t) t.setAttribute('aria-checked', settings[key]); if (key === 'haptics') P.buzz('medium'); },
    'exit-confirm'() { if (!P.exit()) { U.closeAll(); U.toast('Close the tab whenever you like.', 'laurel'); } }
  };

  // One place decides what back means. Returns true when it was handled.
  function back() {
    if (U.back()) { if (!U.modal) Sound.duck(false); return true; }
    switch (mode) {
      case 'combat': pause(); return true;
      case 'create': go('title'); return true;
      case 'champion': go(pending && pending.rematch ? 'crowns' : 'hub'); return true;
      case 'result': case 'ending': case 'shop': case 'crowns': case 'records': go('hub'); return true;
      case 'hub': save(); go('title'); return true;
      default: U.confirm('Leave the arena?', 'Your story is saved. The sand will still be warm.', 'Leave', 'exit-confirm', { no: 'Stay', stay: true }); return true;
    }
  }

  const QUIET = { play: 1, spend: 1, gear: 1, tonic: 1, 'draft-plus': 1 };
  document.addEventListener('click', e => {
    const el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el || el.disabled) return;
    if (U.modal && !U.$('overlay').contains(el)) return;
    const raw = el.getAttribute('data-act'), i = raw.indexOf(':'), name = i < 0 ? raw : raw.slice(0, i), arg = i < 0 ? undefined : raw.slice(i + 1);
    Sound.unlock();
    if (!QUIET[name]) { Sound.fx('tap'); P.buzz('tick'); }
    if (ACTIONS[name]) ACTIONS[name](arg);
    if (!U.modal) Sound.duck(false);
  });
  document.addEventListener('pointerdown', () => Sound.unlock(), { passive: true });
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('input', e => {
    const t = e.target;
    if (U.modal && !U.$('overlay').contains(t)) return;
    if (t.id === 'name') { draft.name = L.cleanName(t.value); return; }
    const key = t.getAttribute('data-slide');
    if (key) { settings[key] = +t.value / 100; t.style.setProperty('--v', t.value + '%'); U.$('out-' + key).textContent = t.value; Sound.setVolume(settings.music, settings.sfx); }
  });
  document.addEventListener('change', e => { const t = e.target, key = t.getAttribute('data-slide'); if (key && (!U.modal || U.$('overlay').contains(t))) { saveSettings(); if (key === 'sfx') Sound.fx('hit'); } });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); back(); return; }
    if (U.modal) return;
    if (e.target.id === 'name') { if (e.key === 'Enter') e.target.blur(); return; }
    if (mode === 'combat' && /^[1-9]$/.test(e.key)) B.play(D.ACTIONS[+e.key - 1].id);
  });
  // Tapping the backdrop closes a dialog, as thumbs expect.
  U.$('overlay').addEventListener('click', e => { if (e.target === U.$('overlay')) back(); });

  /* ---------- sound and touch for arena moments ---------- */
  arena.onCue = (name, ev) => {
    const mine = ev.who === 'player';
    switch (name) {
      case 'impact':
        if (!ev.hit) return;
        Sound.fx(ev.crit ? 'crit' : ev.kind === 'heavy' ? 'heavy' : ev.kind === 'magic' || ev.kind === 'ember' ? 'burst' : ev.kind === 'bow' || ev.kind === 'arrow' ? 'thunk' : 'hit');
        P.buzz(ev.crit || ev.kind === 'heavy' ? 'heavy' : mine ? 'tick' : 'medium');
        return;
      case 'loose': case 'swing': case 'windup': case 'draw': case 'charge': case 'ember': case 'miss': case 'block': case 'step': case 'brace': case 'heal': case 'tonic': case 'open': case 'rally': case 'restless': case 'ko': case 'thud': case 'cheer': Sound.fx(name); break;
      default:
    }
    if (name === 'thud') P.buzz('heavy');
    if (name === 'rally') P.buzz('heavy');
  };

  /* ---------- the frame loop ---------- */
  let last = 0, frames = 0, spent = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (hidden) { last = t; return; }
    const dt = Math.min(.1, (t - last) / 1000 || 0); last = t;
    if (!canvas.parentNode || !document.contains(canvas)) return;
    const t0 = performance.now();
    // A dialog over a bout freezes it; elsewhere the scenery keeps breathing.
    if (!(U.modal && mode === 'combat')) for (let left = dt * speed; left > 0; left -= .05) arena.update(Math.min(left, .05));
    arena.draw();
    spent += performance.now() - t0; frames++;
  }
  let resizeTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => arena.resize(), 60); });

  function suspend() {
    if (hidden) return;
    hidden = true;
    Sound.hold(true);
    if (g) save();
    if (mode === 'combat' && B.live) pause();
  }
  function resume() { if (!hidden) return; hidden = false; Sound.hold(false); }
  document.addEventListener('visibilitychange', () => (document.hidden ? suspend() : resume()));
  window.addEventListener('pagehide', () => { if (g) save(); });

  window.AshLaurel = {
    back, pause: suspend, resume, insets: P.setInsets,
    textScale(x) { document.documentElement.classList.toggle('text-large', x > 1); },
    // For the scripts in tools/: read-only state and a clock multiplier.
    state: () => ({ mode, modal: U.modal, gladiator: g ? JSON.parse(JSON.stringify(g)) : null, bout: mode === 'combat' && B.bout ? JSON.parse(JSON.stringify(B.bout)) : null, busy: arena.busy, audio: Sound.state, frameMs: frames ? spent / frames : 0, frames }),
    speed(x) { speed = x; }, resetTimer() { spent = frames = 0; }
  };

  /* ---------- boot ---------- */
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  settings = L.validateSettings(P.load('settings'), calm ? { reducedMotion: true } : null);
  applySettings();
  go('title');
  Sound.unlock();
  requestAnimationFrame(frame);
})(ALData, ALLogic, ALArt, ALFighter, ALUI, ALScreens, ALBattle, ALPlatform, ALAudio);
