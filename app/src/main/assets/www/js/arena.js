'use strict';
/*
 * arena.js: the living picture. Owns the canvas, two actors, particles,
 * projectiles and floating numbers, and plays back the event lists produced
 * by logic.js. It runs on its own clock (update(dt)), so pausing the game
 * pauses every animation and every pending callback with it.
 */
const ALArena = (function (A, F, S, D) {
  const TAU = A.TAU, GROUPS = 4;
  const rand = (a, b) => a + Math.random() * (b - a); // decoration only; the rules never use this
  const ease = { out: t => 1 - (1 - t) * (1 - t), in: t => t * t, both: t => t * t * (3 - 2 * t), snap: t => 1 - Math.pow(1 - t, 4), line: t => t };

  const WEATHER = {
    dust: { n: 14, vx: 9, vy: -1, size: [1, 2.4], colors: ['#fff0cf'], alpha: .35 },
    spray: { n: 20, vx: -26, vy: 6, size: [.8, 2], colors: ['#ffffff'], alpha: .5 },
    sparks: { n: 16, vx: 8, vy: -26, size: [.8, 1.8], colors: ['#ffc36b', '#ff8a45'], alpha: .85, glow: true },
    petals: { n: 18, vx: 16, vy: 17, size: [2.4, 4], colors: ['#f6d9dc', '#fbeeda'], alpha: .85, leaf: true },
    glints: { n: 16, vx: 3, vy: -3, size: [1.5, 3.4], colors: ['#ffffff', '#cfe3ff', '#f3d3ff'], alpha: .8, star: true },
    saffron: { n: 22, vx: 20, vy: 13, size: [2, 3.6], colors: ['#f0a93a', '#e0803a', '#f7cf6a'], alpha: .9, leaf: true },
    embers: { n: 26, vx: 7, vy: -30, size: [1, 2.6], colors: ['#ffb45c', '#ff7a3a'], alpha: .9, glow: true },
    fireflies: { n: 16, vx: 5, vy: -3, size: [1.4, 2.4], colors: ['#e9ffa8'], alpha: .9, glow: true, wander: true },
    mist: { n: 7, vx: 9, vy: 0, size: [36, 70], colors: ['#dfe9e8'], alpha: .07 },
    violets: { n: 20, vx: -14, vy: 16, size: [2, 3.8], colors: ['#c99ad6', '#8f5fae', '#f0c6d8'], alpha: .9, leaf: true },
    steam: { n: 8, vx: 5, vy: -14, size: [14, 34], colors: ['#fff6df'], alpha: .09 },
    rain: { n: 34, vx: -30, vy: 330, size: [6, 11], colors: ['#d6e6d2'], alpha: .32, line: true },
    confetti: { n: 24, vx: 8, vy: 26, size: [2, 3.6], colors: ['#f0c98a', '#c4414a', '#7d9c86', '#f5ead0'], alpha: .9, leaf: true },
    torches: { n: 8, vx: 3, vy: -16, size: [1, 2], colors: ['#ffc77a'], alpha: .8, glow: true },
    motes: { n: 22, vx: 4, vy: -7, size: [1, 2.6], colors: ['#fff3bd', '#ffd36a'], alpha: .85, glow: true },
    storm: { n: 46, vx: -90, vy: 420, size: [8, 14], colors: ['#dcefff'], alpha: .36, line: true, bolts: true },
    ashfall: { n: 18, vx: 10, vy: 14, size: [1.2, 2.6], colors: ['#f3e2cf', '#8d7a72'], alpha: .6, leaf: true }
  };

  function create(canvas) {
    const c = canvas.getContext('2d');
    let L = null, bg = null, mob = null, key = '', dpr = 1;
    let scene = { stage: 0, floor: 0, zoom: 1, solo: null }, T = D.CROWNS[0];
    let clock = 0, freeze = 0, slow = 0, shake = 0, punch = 0, flash = 0, excite = 0, bolt = 0, dim = 0;
    let range = 2, busy = false;
    let timers = [], parts = [], shots = [], floats = [], slashes = [], drift = [];
    let actors = { player: null, foe: null };
    const api = { reduced: false, brisk: false, onCue: null };

    function actor(who, look, dir) {
      return { who, look, dir, x: 0, to: 0, from: 0, moveT: 1, moveD: 1, step: 0, pose: Object.assign({}, F.POSES.idle), clip: null, clipT: 0, start: null,
        base: 'idle', push: 0, white: 0, flash: 0, item: null, pull: 0, glow: 0, dropped: false, down: false, cheer: false, tired: false, blinkAt: rand(1, 4), seed: rand(0, 9) };
    }

    /* ---------- geometry ---------- */
    const unit = () => Math.min(L.ground * .0053, L.w * .0036) * (scene.zoom || 1);
    function gapFor(r) { const max = Math.min(205, L.w / unit() - 92), near = Math.max(76, Math.min(96, max - 44)); return r <= 1 ? near : r === 2 ? (near + max) / 2 : max; }
    function spot(who, r) {
      if (scene.solo) return L.w / 2;
      return L.w / 2 + (who === 'player' ? -1 : 1) * gapFor(r) * unit() / 2;
    }
    function place() { ['player', 'foe'].forEach(k => { const a = actors[k]; if (a) { a.x = a.to = a.from = spot(k, range); a.moveT = 1; } }); }

    function resize(force) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (w < 10 || h < 10) return false;
      dpr = Math.min(w * h > 420000 ? 2 : 2.5, window.devicePixelRatio || 1);
      const k = [w, h, dpr, scene.stage, scene.floor].join();
      if (k === key && !force) return true;
      key = k;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      L = S.layout(w, h, scene.floor);
      T = D.CROWNS[scene.stage];
      bg = document.createElement('canvas');
      bg.width = canvas.width; bg.height = canvas.height;
      const b = bg.getContext('2d');
      b.scale(dpr, dpr);
      S.paint(b, L, T, scene.stage);
      mob = S.crowd(L, T, scene.stage, Math.min(dpr, 2), GROUPS);
      const W = WEATHER[T.weather];
      drift = [];
      const n = Math.round(W.n * Math.min(1.6, w * h / 110000 + .35) * (api.reduced ? .35 : 1));
      for (let i = 0; i < n; i++) drift.push({ x: rand(0, w), y: rand(0, h), s: rand(W.size[0], W.size[1]), c: W.colors[i % W.colors.length], p: rand(0, TAU), v: rand(.6, 1.3) });
      place();
      return true;
    }

    // scene: { stage, player, foe, range, floor, zoom, solo }
    function setScene(s) {
      scene = Object.assign({ stage: 0, floor: 0, zoom: 1, solo: null }, s);
      range = s.range || 2;
      timers = []; parts = []; shots = []; floats = []; slashes = [];
      freeze = slow = shake = punch = flash = dim = 0;
      busy = false;
      excite = .15;
      actors.player = s.player ? actor('player', s.player, 1) : null;
      actors.foe = s.foe ? actor('foe', s.foe, -1) : null;
      if (scene.solo) { const a = actors[scene.solo]; if (a) a.base = scene.base || 'stand'; }
      if (resize()) place();
    }
    function setLook(who, look) { if (actors[who]) actors[who].look = look; }

    /* ---------- clock ---------- */
    function after(sec, fn) { timers.push({ at: clock + sec, fn }); }
    const cue = (name, ev) => { if (api.onCue) api.onCue(name, ev); };

    // frames: [duration, pose, easing]
    function run(a, frames, then) {
      a.clip = frames; a.clipT = 0; a.frame = 0; a.then = then || null;
      a.start = Object.assign({}, a.pose);
    }

    function update(dt) {
      if (!L) return;
      dt = Math.min(dt, .05) * (api.brisk && busy ? 1.6 : 1);
      if (freeze > 0) { freeze -= dt; dt *= .06; }
      if (slow > 0) { slow -= dt; dt *= .38; }
      clock += dt;
      if (timers.length) {
        const due = timers.filter(t => t.at <= clock);
        if (due.length) { timers = timers.filter(t => t.at > clock); due.sort((a, b) => a.at - b.at).forEach(t => t.fn()); }
      }
      ['player', 'foe'].forEach(k => { if (actors[k]) animate(actors[k], dt); });
      shake = Math.max(0, shake - dt * 26);
      punch = Math.max(0, punch - dt * 3.4);
      flash = Math.max(0, flash - dt * 4);
      excite = Math.max(.12, excite - dt * .28);
      moveBits(dt);
    }

    const tmp = {};
    function animate(a, dt) {
      const base = F.POSES[a.base];
      if (a.moveT < 1) {
        a.moveT = Math.min(1, a.moveT + dt / a.moveD);
        a.x = a.from + (a.to - a.from) * ease.both(a.moveT);
        a.step += dt * 11;
      }
      if (a.clip) {
        a.clipT += dt;
        let f = a.clip[a.frame];
        while (f && a.clipT >= f[0]) { a.clipT -= f[0]; a.start = Object.assign({}, F.POSES[f[1]] || a.pose); a.frame++; f = a.clip[a.frame]; }
        if (!f) { a.clip = null; if (a.then) { const t = a.then; a.then = null; t(); } } else F.blend(a.pose, a.start, F.POSES[f[1]], (ease[f[2]] || ease.both)(a.clipT / f[0]));
      } else if (a.moveT < 1 && !a.down) {
        const k = .5 + .5 * Math.sin(a.step);
        F.blend(tmp, F.POSES.stepA, F.POSES.stepB, k);
        F.blend(a.pose, a.pose, tmp, Math.min(1, dt * 16));
      } else if (a.cheer) {
        const k = .5 + .5 * Math.sin(clock * 5 + a.seed);
        F.blend(tmp, F.POSES.cheerLow, F.POSES.cheerUp, k);
        F.blend(a.pose, a.pose, tmp, Math.min(1, dt * 9));
      } else {
        Object.assign(tmp, base);
        if (!a.down) {
          const b = Math.sin(clock * (a.tired ? 3.6 : 2.1) + a.seed);
          tmp.hy += b * .8 + (a.tired ? 2 : 0); tmp.handY += b * .9; tmp.offY += b * .7; tmp.lean += (a.tired ? .1 : 0) + b * .012; tmp.head += a.tired ? .12 : 0;
        }
        F.blend(a.pose, a.pose, tmp, Math.min(1, dt * 10));
      }
      a.push *= Math.pow(.0004, dt);
      a.white = Math.max(0, a.white - dt * 6);
      a.flash = Math.max(0, a.flash - dt * 3);
      a.blinkAt -= dt;
      if (a.blinkAt < -.12) a.blinkAt = rand(1.6, 5);
    }

    /* ---------- bits ---------- */
    function bit(o) { if (parts.length < 170) parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, life: .6, t: 0, s: 3, c: '#fff', kind: 'dot', spin: rand(-6, 6), a: rand(0, TAU) }, o)); }
    const few = n => (api.reduced ? Math.ceil(n / 3) : n);
    function dust(x, y, n, power) { const u = unit(); for (let i = 0; i < few(n); i++) bit({ x: x + rand(-8, 8) * u, y: y + rand(-2, 2), vx: rand(-34, 34) * u * (power || 1), vy: rand(-26, -4) * u * (power || 1), g: 26 * u, life: rand(.4, .8), s: rand(3, 7) * u, c: T.sand[0], kind: 'puff' }); }
    function sparks(x, y, n, color, dir, power) { const u = unit(); for (let i = 0; i < few(n); i++) { const a = rand(-1.1, 1.1) + (dir < 0 ? Math.PI : 0), v = rand(70, 210) * u * (power || 1); bit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40 * u, g: 340 * u, life: rand(.22, .5), s: rand(1, 2.2) * u, c: color, kind: 'spark' }); } }
    function motes(a, color, n) { const u = unit(); for (let i = 0; i < few(n); i++) bit({ x: a.x + rand(-26, 26) * u, y: L.ground - rand(0, 80) * u, vx: rand(-6, 6), vy: rand(-54, -20) * u, life: rand(.6, 1.1), s: rand(1.4, 3) * u, c: color, kind: 'glow' }); }
    function leaves() { for (let i = 0; i < few(40); i++) bit({ x: rand(0, L.w), y: rand(-L.h * .5, 0), vx: rand(-14, 14), vy: rand(46, 96), life: rand(3, 5), s: rand(4, 7), c: ['#d2aa62', '#7f9a5c', '#e8c97f', T.color][i % 4], kind: 'leaf' }); }
    function floater(a, text, color, size, delay) {
      const u = unit();
      floats.push({ x: a.x + rand(-6, 6) * u, y: L.ground - 104 * u, text, color, size: size * Math.max(1, Math.min(1.4, u * .85)), t: -(delay || 0), life: 1.1 });
    }

    function moveBits(dt) {
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t >= p.life) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'leaf') { p.x += Math.sin(p.t * 3 + p.a) * 26 * dt; p.a += p.spin * dt * .4; } if (p.y > L.ground + 8 && p.kind === 'spark') { p.y = L.ground + 8; p.vy *= -.3; } }
      for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.t += dt; if (f.t > f.life) floats.splice(i, 1); }
      for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].t += dt; if (slashes[i].t > slashes[i].life) slashes.splice(i, 1); }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.t += dt; const k = Math.min(1, s.t / s.time);
        s.x = s.x0 + (s.x1 - s.x0) * k; s.y = s.y0 + (s.y1 - s.y0) * k - Math.sin(k * Math.PI) * s.arc;
        if (s.kind === 'ember' && Math.random() < (api.reduced ? .3 : .9)) bit({ x: s.x, y: s.y, vx: rand(-20, 20), vy: rand(-30, 10), life: rand(.25, .5), s: rand(1.5, 4) * unit(), c: s.color, kind: 'glow' });
        if (k >= 1) { shots.splice(i, 1); s.land(); }
      }
      const W = WEATHER[T.weather], calm = api.reduced ? .5 : 1;
      drift.forEach(p => {
        p.p += dt * 1.6;
        p.x += (W.vx * p.v + (W.leaf || W.glow ? Math.sin(p.p) * 9 : 0) + (W.wander ? Math.cos(p.p * .7) * 14 : 0)) * dt * calm;
        p.y += (W.vy * p.v + (W.wander ? Math.sin(p.p) * 12 : 0)) * dt * calm;
        const m = p.s + 12, h = canvas.clientHeight || L.h;
        if (p.x > L.w + m) p.x = -m; else if (p.x < -m) p.x = L.w + m;
        if (p.y > h + m) p.y = -m; else if (p.y < -m) p.y = h + m;
      });
      if (W.bolts && !api.reduced) { bolt -= dt; if (bolt < -rand(4, 30)) bolt = .35; }
    }

    /* ---------- playing events ---------- */
    const other = who => (who === 'player' ? 'foe' : 'player');

    function strikePose(kind) {
      if (kind === 'heavy') return { wind: [.34, 'heavyBack', 'out'], hit: [.1, 'heavyHit', 'snap'], hold: .2, back: .32, arc: 'big' };
      return { wind: [.17, 'quickBack', 'out'], hit: [.09, 'quickHit', 'snap'], hold: .1, back: .22, arc: 'small' };
    }

    function impact(ev, a, v) {
      const u = unit(), y = L.ground - 58 * u, dir = a.dir, x = v.x - v.dir * -6 * u;
      const heavy = ev.kind === 'heavy' || ev.crit, magic = ev.kind === 'magic' || ev.kind === 'ember';
      cue('impact', ev);
      if (!ev.hit) {
        cue('miss', ev);
        floater(v, 'Miss', '#d9d2bf', 17);
        run(v, [[.1, 'hurt', 'out'], [.2, v.base]]);
        v.push = -v.dir * 14 * u;
        excite = Math.min(1, excite + .12);
        return;
      }
      const soft = ev.guarded || ev.shielded;
      v.push = -v.dir * (heavy ? 22 : 12) * u * (soft ? .5 : 1);
      if (soft) {
        v.flash = 1;
        sparks(v.x + v.dir * 22 * u, y, 10, '#fff2c4', dir, 1);
        run(v, [[.06, 'brace', 'out'], [.18, 'brace'], [.18, v.base]]);
        cue('block', ev);
      } else {
        v.white = 1;
        run(v, [[.06, 'hurt', 'snap'], [heavy ? .26 : .14, 'hurt'], [.24, v.base]]);
      }
      if (magic) { const col = ev.color || '#ff9a4a'; for (let i = 0; i < few(18); i++) { const an = rand(0, TAU), sp = rand(30, 150) * u; bit({ x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: rand(.3, .6), s: rand(2, 5) * u, c: i % 3 ? col : '#ffe9b0', kind: 'glow' }); } flash = api.reduced ? 0 : .28; } else sparks(x, y, heavy ? 16 : 8, ev.crit ? '#ffd76a' : '#ffe7c0', dir, heavy ? 1.3 : 1);
      if (heavy) dust(v.x, L.ground, 8, 1.1);
      const mine = ev.who === 'player';
      floater(v, String(ev.damage), ev.crit ? '#ffd76a' : mine ? '#fff3d6' : '#ff9d86', ev.crit ? 33 : heavy ? 28 : 23);
      if (ev.crit) floater(v, 'Critical', '#ffd76a', 14, .06);
      else if (ev.cracked) floater(v, 'Cracked', '#fff2c4', 14, .06);
      else if (soft) floater(v, 'Guarded', '#bcd9e4', 14, .06);
      if (!api.reduced) { shake = Math.max(shake, heavy ? 9 : soft ? 2.5 : 4); punch = Math.max(punch, heavy ? 1 : .35); freeze = heavy ? .09 : .04; }
      excite = Math.min(1, excite + (heavy ? .5 : .25));
    }

    function playAttack(ev, hooks, next) {
      const a = actors[ev.who], v = actors[other(ev.who)], u = unit();
      const missile = ev.kind === 'bow' || ev.kind === 'arrow', spell = ev.kind === 'magic' || ev.kind === 'ember';
      a.base = 'idle';
      const land = () => { impact(ev, a, v); hooks.impact(ev); };
      if (missile || spell) {
        const color = spell ? (ev.who === 'foe' ? a.look.staff || '#ff9a4a' : '#ff9a4a') : null;
        ev.color = color;
        const fire = () => {
          const y0 = L.ground - 72 * u, x0 = a.x + a.dir * 34 * u, x1 = v.x - a.dir * (ev.hit ? 8 : -60) * u, y1 = L.ground - (ev.hit ? 60 : 96) * u;
          const far = Math.abs(x1 - x0) / u;
          shots.push({ kind: spell ? 'ember' : 'arrow', x0, y0, x1, y1, x: x0, y: y0, t: 0, time: Math.max(.12, far / (spell ? 420 : 640)), arc: missile ? 9 * u : 0, dir: a.dir, color, land });
          cue(spell ? 'ember' : 'loose', ev);
        };
        if (missile) {
          a.item = 'bow'; a.pull = 0; cue('draw', ev);
          run(a, [[.18, 'bowAim', 'out'], [.24, 'bowAim'], [.05, 'bowLoose', 'snap'], [.22, 'bowLoose'], [.2, a.base]], () => { a.item = null; });
          for (let i = 1; i <= 8; i++) after(.12 + i * .035, () => { a.pull = i / 8; });
          after(.43, () => { a.pull = 0; fire(); });
          after(.43 + Math.max(.12, gapFor(range) / 640) + .5, next);
        } else {
          cue('charge', ev);
          run(a, [[.3, 'castBack', 'out'], [.1, 'castOut', 'snap'], [.22, 'castOut'], [.22, a.base]]);
          for (let i = 1; i <= 8; i++) after(i * .045, () => { a.glow = i / 8; });
          after(.38, () => { a.glow = 0; fire(); });
          after(.38 + Math.max(.12, gapFor(range) / 420) + .5, next);
        }
        return;
      }
      const m = strikePose(ev.kind), second = ev.index === 1;
      const reach = 25 + A.WEAPON_REACH[a.look.weapon] * (a.look.weaponScale || 1) * .85;
      const gap = Math.abs(a.x - v.x) / u, lunge = Math.max(6, gap - reach) * u;
      const wind = second ? .1 : m.wind[0], home = spot(ev.who, range);
      a.from = a.x; a.to = home + a.dir * Math.max(lunge, Math.abs(a.x - home)); a.moveT = 0; a.moveD = wind + m.hit[0];
      if (ev.kind === 'heavy') cue('windup', ev);
      run(a, [[wind, second ? 'quickHit' : m.wind[1], 'out'], [m.hit[0], second ? 'quickLow' : m.hit[1], 'snap'], [m.hold, second ? 'quickLow' : m.hit[1]], [m.back, a.base]]);
      after(wind + m.hit[0] * .4, () => { cue('swing', ev); slashes.push({ x: a.x + a.dir * 34 * u, y: L.ground - 56 * u, dir: a.dir, big: m.arc === 'big', low: second, t: 0, life: .16, c: ev.kind === 'heavy' ? '#ffe2a0' : '#fff8e6' }); });
      after(wind + m.hit[0], land);
      const twinMore = ev.kind === 'twin' && ev.index === 0;
      after(wind + m.hit[0] + m.hold, () => { if (twinMore && !v.down) return; a.from = a.x; a.to = home; a.moveT = 0; a.moveD = m.back; });
      after(wind + m.hit[0] + (twinMore ? .16 : m.hold + m.back), next);
    }

    function playOne(ev, hooks, next) {
      const a = actors[ev.who], u = unit();
      hooks.begin(ev);
      switch (ev.type) {
        case 'attack': return playAttack(ev, hooks, next);
        case 'move': {
          range = ev.to;
          a.base = ev.guard ? 'brace' : 'idle';
          ['player', 'foe'].forEach(k => { const m = actors[k]; m.from = m.x; m.to = spot(k, range); m.moveT = 0; m.moveD = k === ev.who ? .4 : .46; });
          if (ev.from !== ev.to) { dust(a.x, L.ground, 5); after(.2, () => { cue('step', ev); dust(a.x, L.ground, 4); }); }
          cue('step', ev);
          hooks.impact(ev);
          return after(.5, next);
        }
        case 'brace':
          a.base = 'brace'; a.flash = 1;
          cue('brace', ev); dust(a.x, L.ground, 6);
          floater(a, ev.who === 'foe' ? 'Shield up' : 'Braced', '#bcd9e4', 16);
          hooks.impact(ev);
          return after(.5, next);
        case 'heal':
          a.base = 'idle';
          if (ev.kind === 'potion') { a.item = 'flask'; cue('tonic', ev); run(a, [[.2, 'drink', 'out'], [.4, 'drink'], [.2, 'idle']], () => { a.item = null; }); } else { cue('heal', ev); run(a, [[.25, 'raise', 'out'], [.35, 'raise'], [.2, 'idle']]); }
          after(.32, () => { motes(a, ev.kind === 'potion' ? '#a5e0a0' : '#ffe9a6', 24); floater(a, '+' + ev.amount, '#b9e58f', 25); hooks.impact(ev); });
          return after(.85, next);
        case 'gather':
          cue('charge', ev); run(a, [[.3, 'raise', 'out'], [.3, 'raise'], [.2, 'idle']]);
          motes(a, a.look.staff || '#ff9a4a', 20); floater(a, 'Gathering', '#ffcf9a', 15);
          hooks.impact(ev);
          return after(.75, next);
        case 'open':
          floater(a, 'Open!', '#ffd76a', 17); cue('open', ev); hooks.impact(ev);
          run(a, [[.14, 'hurt', 'out'], [.3, 'hurt'], [.2, 'idle']]);
          return after(.35, next);
        case 'offbalance':
          floater(a, 'Off balance', '#ff9d8a', 15);
          run(a, [[.14, 'hurt', 'out'], [.22, 'hurt'], [.16, 'idle']]);
          return after(.3, next);
        case 'rally':
          cue('rally', ev); motes(a, '#ffb35c', 30); floater(a, 'Second wind', '#ffb98a', 18);
          run(a, [[.2, 'cheerLow', 'out'], [.3, 'cheerUp'], [.25, 'cheerLow'], [.2, 'idle']]);
          if (!api.reduced) { shake = 7; flash = .2; }
          excite = 1; hooks.impact(ev);
          return after(.95, next);
        case 'restless':
          excite = 1; cue('restless', ev); hooks.impact(ev);
          return after(.4, next);
        case 'ko': {
          const winner = actors[other(ev.who)];
          a.down = true; a.base = 'down'; a.flash = 0;
          if (!api.reduced) slow = .5;
          cue('ko', ev);
          run(a, [[.2, 'hurt', 'out'], [.26, 'fall', 'in'], [.16, 'down', 'in']]);
          after(.5, () => { a.dropped = true; dust(a.x - a.dir * 40 * u, L.ground, 16, 1.6); if (!api.reduced) shake = 10; cue('thud', ev); });
          after(.75, () => { winner.cheer = true; excite = 1; hooks.impact(ev); if (ev.who === 'foe') { leaves(); cue('cheer', ev); } });
          return after(1.5, next);
        }
        default: hooks.impact(ev); return next();
      }
    }

    /*
     * Plays events in order. hooks.begin(ev) fires as each starts, hooks.impact(ev)
     * at the instant its numbers should change on screen, done() after the last.
     */
    function play(events, hooks, done) {
      const h = Object.assign({ begin() {}, impact() {} }, hooks);
      busy = true;
      let i = 0;
      const next = () => { if (i >= events.length) { busy = false; if (done) done(); return; } playOne(events[i++], h, next); };
      next();
    }

    function relax(who) { const a = actors[who]; if (a && !a.down && a.base === 'brace') a.base = 'idle'; }
    function celebrate(who) { const a = actors[who]; if (a) a.cheer = true; excite = 1; leaves(); }
    function preset(who, state) { const a = actors[who]; if (!a) return; if (state === 'down') { a.down = a.dropped = true; a.base = 'down'; Object.assign(a.pose, F.POSES.down); } }

    /* ---------- drawing ---------- */
    function drawActor(a) {
      const u = unit(), x = a.x + a.push, y = L.ground;
      c.fillStyle = 'rgba(38,22,30,.3)';
      c.beginPath(); c.ellipse(x - (a.down ? a.dir * 48 * u : 0), y + 2, (a.down ? 52 : 27) * u, 5.4 * u, 0, 0, TAU); c.fill();
      if (a.look.champ && !a.down) {
        const g = c.createRadialGradient(x, y - 50 * u, 8 * u, x, y - 50 * u, 78 * u), p = .2 + .06 * Math.sin(clock * 2.2);
        g.addColorStop(0, A.alpha(T.color, p + .14)); g.addColorStop(1, A.alpha(T.color, 0));
        c.fillStyle = g; c.fillRect(x - 80 * u, y - 130 * u, 160 * u, 160 * u);
      }
      c.save();
      c.translate(x, y);
      const k = u * (a.look.champ ? 1.1 : 1);
      c.scale(a.dir * k, k);
      F.draw(c, a.look, a.pose, { t: clock, item: a.item, pull: a.pull, glow: a.glow, flash: a.flash, dropped: a.dropped, blink: a.blinkAt < 0 || a.down });
      c.restore();
      if (a.white > 0) { // a bright bloom rather than a filter, which old WebViews draw slowly
        const g = c.createRadialGradient(x, y - 56 * u, 0, x, y - 56 * u, 46 * u);
        g.addColorStop(0, 'rgba(255,246,220,' + .8 * a.white + ')'); g.addColorStop(1, 'rgba(255,220,170,0)');
        c.fillStyle = g; c.fillRect(x - 46 * u, y - 102 * u, 92 * u, 92 * u);
      }
      if (a.dropped && !a.look.bow && !a.look.staff) { c.save(); c.translate(x - a.dir * 8 * u, y + 7 * u); c.scale(a.dir * k, k); c.rotate(.06); A.WEAPON[a.look.weapon](c, clock); c.restore(); }
    }

    function drawBits() {
      parts.forEach(p => {
        const k = p.t / p.life;
        if (p.kind === 'spark') { c.strokeStyle = p.c; c.globalAlpha = 1 - k; c.lineWidth = p.s; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); c.stroke(); } else if (p.kind === 'puff') { c.globalAlpha = .5 * (1 - k); c.fillStyle = p.c; A.disc(c, p.x, p.y, p.s * (.5 + k)); c.fill(); } else if (p.kind === 'leaf') { c.globalAlpha = Math.min(1, (1 - k) * 4); c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1, .35 + .5 * Math.abs(Math.sin(p.t * 3 + p.a))); c.beginPath(); c.moveTo(-p.s, 0); c.quadraticCurveTo(0, -p.s * .8, p.s, 0); c.quadraticCurveTo(0, p.s * .8, -p.s, 0); c.fill(); c.restore(); } else { c.globalAlpha = 1 - k; c.fillStyle = A.alpha(p.c, .3); A.disc(c, p.x, p.y, p.s * 2.1); c.fill(); c.fillStyle = p.c; A.disc(c, p.x, p.y, p.s * (1 - k * .5)); c.fill(); }
      });
      c.globalAlpha = 1;
      slashes.forEach(s => {
        const k = s.t / s.life, u = unit(), r = (s.big ? 48 : 34) * u;
        c.save(); c.translate(s.x, s.y); c.scale(s.dir, s.low ? -1 : 1); c.rotate(s.big ? .35 : .1); c.globalAlpha = (1 - k) * .85; c.fillStyle = s.c;
        c.beginPath(); c.arc(-r * .3, 0, r, -1.25 + k * .5, .85); c.arc(-r * .52, r * .06, r * .98, .75, -1.05 + k * .5, true); c.closePath(); c.fill(); c.restore();
      });
      c.globalAlpha = 1;
      shots.forEach(s => {
        const u = unit();
        c.save(); c.translate(s.x, s.y);
        if (s.kind === 'arrow') { const k = s.t / s.time; c.scale(s.dir * u, u); c.rotate((k - .5) * .16); c.translate(-30, 0); A.arrow(c); } else {
          const g = c.createRadialGradient(0, 0, 0, 0, 0, 24 * u); g.addColorStop(0, '#fff6d6'); g.addColorStop(.22, A.light(s.color, .4)); g.addColorStop(.5, A.alpha(s.color, .55)); g.addColorStop(1, A.alpha(s.color, 0));
          c.fillStyle = g; c.fillRect(-24 * u, -24 * u, 48 * u, 48 * u);
        }
        c.restore();
      });
    }

    function drawFloats() {
      c.textAlign = 'center'; c.lineJoin = 'round';
      floats.forEach(f => {
        if (f.t < 0) return;
        const k = f.t / f.life, pop = k < .12 ? .6 + k / .12 * .55 : k < .2 ? 1.15 - (k - .12) / .08 * .15 : 1;
        const small = f.size < 22, y = Math.max(f.size + 4, f.y - ease.out(k) * (small ? 20 : 34)) - (small ? -14 : 8);
        c.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
        c.font = '800 ' + (f.size * pop).toFixed(1) + 'px "Noto Serif", Georgia, serif';
        const half = c.measureText(f.text).width / 2 + 6, x = Math.max(half, Math.min(L.w - half, f.x));
        c.lineWidth = Math.max(3.4, f.size * .2); c.strokeStyle = 'rgba(30,18,26,.88)'; c.strokeText(f.text, x, y);
        c.fillStyle = f.color; c.fillText(f.text, x, y);
      });
      c.globalAlpha = 1;
    }

    function drawWeather() {
      const W = WEATHER[T.weather];
      drift.forEach(p => {
        const tw = W.star || W.glow ? .45 + .55 * Math.abs(Math.sin(p.p * 1.3)) : 1;
        c.globalAlpha = W.alpha * tw;
        c.fillStyle = c.strokeStyle = p.c;
        if (W.line) { c.lineWidth = 1; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + W.vx * p.s * .003, p.y + p.s); c.stroke(); } else if (W.leaf) { c.save(); c.translate(p.x, p.y); c.rotate(p.p); c.scale(1, .55); A.disc(c, 0, 0, p.s); c.fill(); c.restore(); } else if (W.star) { const s = p.s * tw; A.poly(c, [p.x, p.y - s, p.x + s * .25, p.y - s * .25, p.x + s, p.y, p.x + s * .25, p.y + s * .25, p.x, p.y + s, p.x - s * .25, p.y + s * .25, p.x - s, p.y, p.x - s * .25, p.y - s * .25]); c.fill(); } else { if (W.glow) { c.globalAlpha *= .3; A.disc(c, p.x, p.y, p.s * 2.4); c.fill(); c.globalAlpha /= .3; } A.disc(c, p.x, p.y, p.s); c.fill(); }
      });
      c.globalAlpha = 1;
    }

    function braziers() {
      const k = T.light.kind; if (k !== 'moon' && k !== 'eclipse' && k !== 'glow') return;
      const s = Math.min(11, (L.wallBottom - L.wallTop) * .24);
      [.045, .955].forEach((f, i) => {
        const x = L.w * f, y = L.wallTop - L.bowl * .3 - 2, w = 1 + .08 * Math.sin(clock * 9 + i * 2);
        const g = c.createRadialGradient(x, y - s, 0, x, y - s, s * 6); g.addColorStop(0, 'rgba(255,170,80,.4)'); g.addColorStop(1, 'rgba(255,140,60,0)');
        c.fillStyle = g; c.fillRect(x - s * 6, y - s * 7, s * 12, s * 12);
        A.poly(c, [x - s * .9, y - 2, x + s * .9, y - 2, x + s * .4, y + s, x - s * .4, y + s]); c.fillStyle = '#2c2229'; c.fill();
        A.flame(c, x, y - s * .9, s * w, '#e8642e', '#ffd98a');
      });
    }

    function draw() {
      if (!L || !bg) return;
      const w = L.w, h = L.h;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = shake ? Math.sin(clock * 91) * shake * .5 : 0, sy = shake ? Math.cos(clock * 77) * shake * .35 : 0, z = 1 + (shake ? .012 : 0) + punch * .035;
      c.save();
      if (sx || sy || z > 1.0005) { c.translate(w / 2 + sx, L.ground + sy); c.scale(z, z); c.translate(-w / 2, -L.ground); }
      c.drawImage(bg, 0, 0, w, h);
      const wild = excite > .34;
      for (let g = 0; g < GROUPS; g++) {
        const p = Math.sin(clock * (wild ? 8.5 + g : 1.7 + g * .3) + g * 1.9), up = wild && p > -.1;
        const lift = api.reduced ? 0 : wild ? Math.max(0, p) * (1.5 + excite * 3.6) : p * .5;
        c.drawImage(up ? mob.wild[g] : mob.calm[g], 0, mob.y - lift, w, mob.height);
      }
      S.banners(c, L, T, clock, api.reduced);
      braziers();
      if (scene.spot) {
        c.fillStyle = 'rgba(16,10,22,.5)'; c.fillRect(0, 0, w, h);
        const g = c.createLinearGradient(0, 0, 0, L.ground); g.addColorStop(0, 'rgba(255,236,190,.34)'); g.addColorStop(1, 'rgba(255,236,190,.1)');
        A.poly(c, [w * .5 - 24, 0, w * .5 + 24, 0, w * .5 + unit() * 58, L.ground, w * .5 - unit() * 58, L.ground]); c.fillStyle = g; c.fill();
        c.fillStyle = 'rgba(255,236,190,.2)'; c.beginPath(); c.ellipse(w * .5, L.ground, unit() * 58, unit() * 12, 0, 0, TAU); c.fill();
      }
      const first = actors.foe && actors.player && actors.foe.clip && !actors.foe.down ? ['player', 'foe'] : ['foe', 'player'];
      first.forEach(k => { if (actors[k] && (!scene.solo || scene.solo === k)) drawActor(actors[k]); });
      drawBits();
      drawWeather();
      c.restore();
      if (bolt > 0) { c.fillStyle = 'rgba(225,240,255,' + bolt * .7 + ')'; c.fillRect(0, 0, w, h); }
      if (flash > 0) { c.fillStyle = 'rgba(255,240,210,' + flash + ')'; c.fillRect(0, 0, w, h); }
      if (dim) { c.fillStyle = 'rgba(14,10,18,' + dim + ')'; c.fillRect(0, 0, w, h); }
      drawFloats();
    }

    Object.defineProperties(api, { busy: { get: () => busy }, stage: { get: () => scene.stage }, range: { get: () => range } });
    return Object.assign(api, { canvas, setScene, setLook, resize, update, draw, play, after, relax, celebrate, preset,
      setDim(v) { dim = v; }, setTired(who, on) { if (actors[who]) actors[who].tired = on; }, cheer(v) { excite = Math.min(1, excite + v); } });
  }
  return { create };
})(ALArt, ALFighter, ALScenery, ALData);
