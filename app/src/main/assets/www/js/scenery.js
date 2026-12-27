'use strict';
/*
 * scenery.js: the twenty arenas. paint() draws everything that never moves
 * onto an offscreen canvas once; crowd() makes a handful of sprites the arena
 * can bounce about cheaply.
 *
 * Layout, top to bottom: sky, skyline, stands, wall with banners, sand.
 */
const ALScenery = (function (A) {
  const TAU = A.TAU;

  function layout(w, full, floor) {
    let h = full;
    const wide = Math.min(1.25, Math.max(.8, w / 400));
    const ground = Math.round(h * (floor || .845));          // the line the fighters stand on
    if (floor) h = Math.min(h, ground / .845);              // a tall poster keeps the proportions of its upper part
    const wallBottom = Math.round(ground - Math.max(26, h * .1));
    const wallTop = Math.round(wallBottom - Math.max(24, Math.min(58, h * .115)));
    const rowH = 13.5 * wide;
    const rows = Math.max(3, Math.min(9, Math.round((h * (h > w ? .3 : .26)) / rowH)));
    const standTop = Math.round(wallTop - rows * rowH);
    return { w, h: full, ground, wallBottom, wallTop, standTop, rowH, rows, wide, bowl: Math.min(30, w * .045) };
  }

  // The bowl: rows curve up towards the edges of the view.
  const curve = (L, x) => { const k = (x - L.w / 2) / (L.w / 2); return -k * k * L.bowl; };
  function arcLine(c, L, y, from, to) {
    c.moveTo(from, y + curve(L, from));
    c.quadraticCurveTo(L.w / 2, y + L.bowl, to, y + curve(L, to));
  }
  function band(c, L, y1, y2, fill) {
    c.beginPath();
    arcLine(c, L, y1, 0, L.w);
    c.lineTo(L.w, y2 - L.bowl);
    c.quadraticCurveTo(L.w / 2, y2 + L.bowl, 0, y2 - L.bowl);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  /* ---------- skylines: base y is `b`, width `w`, unit `u`, colours far/near ---------- */
  const SKYLINE = {
    kilns(c, w, b, u, far, near, r) {
      for (let i = 0; i < 7; i++) { const x = (i + .3) * w / 6.4, s = u * (22 + r() * 16); c.fillStyle = i % 2 ? far : near; c.beginPath(); c.moveTo(x - s * .7, b); c.quadraticCurveTo(x - s * .7, b - s * 1.1, x - s * .16, b - s * 1.35); c.lineTo(x - s * .16, b - s * 1.8); c.lineTo(x + s * .16, b - s * 1.8); c.lineTo(x + s * .16, b - s * 1.35); c.quadraticCurveTo(x + s * .7, b - s * 1.1, x + s * .7, b); c.fill(); smoke(c, x, b - s * 1.8, u, far, r); }
    },
    sea(c, w, b, u, far, near, r) {
      c.fillStyle = far; c.fillRect(0, b - u * 34, w, u * 40);
      c.strokeStyle = A.alpha('#ffffff', .35); c.lineWidth = u;
      for (let i = 0; i < 26; i++) { const x = r() * w, y = b - u * 32 + r() * u * 30; c.beginPath(); c.moveTo(x, y); c.lineTo(x + u * (6 + r() * 14), y); c.stroke(); }
      [[.18, 1], [.63, .7], [.87, 1.15]].forEach(p => { const x = w * p[0], s = u * p[1]; c.fillStyle = near; c.beginPath(); c.moveTo(x - 17 * s, b - 22 * s); c.lineTo(x + 19 * s, b - 22 * s); c.lineTo(x + 12 * s, b - 14 * s); c.lineTo(x - 12 * s, b - 14 * s); c.fill(); c.fillRect(x - s, b - 56 * s, 2 * s, 36 * s); c.fillStyle = '#efe2c4'; c.beginPath(); c.moveTo(x + 2 * s, b - 54 * s); c.quadraticCurveTo(x + 22 * s, b - 38 * s, x + 2 * s, b - 25 * s); c.fill(); });
    },
    foundry(c, w, b, u, far, near, r) {
      for (let i = 0; i < 6; i++) { const x = i * w / 5.4, hh = u * (22 + r() * 18); c.fillStyle = far; c.fillRect(x, b - hh, w / 6.4, hh); for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x + k * w / 19, b - hh); c.lineTo(x + k * w / 19, b - hh - u * 9); c.lineTo(x + (k + 1) * w / 19, b - hh); c.fill(); } }
      for (let i = 0; i < 4; i++) { const x = w * (.12 + i * .25), hh = u * (50 + r() * 26); c.fillStyle = near; c.beginPath(); c.moveTo(x - u * 6, b); c.lineTo(x - u * 4, b - hh); c.lineTo(x + u * 4, b - hh); c.lineTo(x + u * 6, b); c.fill(); c.fillStyle = '#ffb765'; c.fillRect(x - u * 4, b - hh, u * 8, u * 2.4); smoke(c, x, b - hh, u, near, r); }
    },
    orchard(c, w, b, u, far, near, r) {
      hill(c, w, b, u * 26, far, r);
      for (let i = 0; i < 11; i++) { const x = (i + .4 + r() * .3) * w / 10.6, s = u * (13 + r() * 7), y = b - s * .5; c.fillStyle = A.dark(near, .3); c.fillRect(x - u * 1.6, y - s, u * 3.2, s * 1.6); c.fillStyle = near; for (let k = 0; k < 5; k++) { A.disc(c, x + (r() - .5) * s * 1.5, y - s * 1.25 + (r() - .5) * s, s * .58); c.fill(); } c.fillStyle = '#c7654e'; for (let k = 0; k < 4; k++) { A.disc(c, x + (r() - .5) * s * 1.4, y - s * 1.25 + (r() - .5) * s, u * 1.3); c.fill(); } }
    },
    spires(c, w, b, u, far, near, r) {
      for (let i = 0; i < 13; i++) { const x = (i + r() * .6) * w / 12, s = u * (9 + r() * 7), hh = u * (34 + r() * 44); c.fillStyle = i % 2 ? far : near; A.poly(c, [x - s, b, x - s * .5, b - hh * .7, x + s * .1, b - hh, x + s * .7, b - hh * .62, x + s, b]); c.fill(); c.fillStyle = 'rgba(255,255,255,.22)'; A.poly(c, [x - s * .5, b - hh * .7, x + s * .1, b - hh, x - s * .1, b]); c.fill(); }
    },
    belltower(c, w, b, u, far, near, r) {
      for (let i = 0; i < 9; i++) { const x = i * w / 8.4, hh = u * (16 + r() * 16); c.fillStyle = far; c.fillRect(x, b - hh, w / 9.6, hh); A.poly(c, [x - u * 3, b - hh, x + w / 19, b - hh - u * 13, x + w / 9.6 + u * 3, b - hh]); c.fill(); }
      const x = w * .5, t = u * 23; c.fillStyle = near; c.fillRect(x - t, b - u * 74, t * 2, u * 78); A.poly(c, [x - t - u * 5, b - u * 74, x, b - u * 98, x + t + u * 5, b - u * 74]); c.fill();
      c.fillStyle = A.light(far, .45); c.beginPath(); c.moveTo(x - u * 14, b - u * 40); c.lineTo(x - u * 14, b - u * 56); c.arc(x, b - u * 56, u * 14, Math.PI, 0); c.lineTo(x + u * 14, b - u * 40); c.fill();
      A.emblem(c, 'bell', x, b - u * 53, u * 11, A.dark(near, .55));
    },
    fields(c, w, b, u, far, near, r) {
      hill(c, w, b, u * 34, far, r); hill(c, w, b, u * 18, near, r);
      c.strokeStyle = A.alpha('#7a5a22', .25); c.lineWidth = u * 1.4;
      for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(w / 2 + (i - 8) * w * .03, b - u * 14); c.lineTo(w / 2 + (i - 8) * w * .1, b); c.stroke(); }
      windmill(c, w * .82, b - u * 18, u, A.dark(near, .3));
    },
    volcano(c, w, b, u, far, near, r) {
      A.poly(c, [w * .08, b, w * .4, b - u * 76, w * .46, b - u * 70, w * .54, b - u * 70, w * .6, b - u * 76, w * .94, b]); c.fillStyle = far; c.fill();
      c.strokeStyle = '#ff9a48'; c.lineWidth = u * 2.6; c.lineCap = 'round';
      [[.47, .4], [.5, .53], [.535, .62]].forEach(p => { c.beginPath(); c.moveTo(w * p[0], b - u * 70); c.quadraticCurveTo(w * (p[0] + p[1]) / 2 + u * 6, b - u * 40, w * p[1], b - u * 6); c.stroke(); });
      c.fillStyle = '#ffd08a'; c.beginPath(); c.ellipse(w * .5, b - u * 70, w * .042, u * 3, 0, 0, TAU); c.fill();
      hill(c, w, b, u * 16, near, r); smoke(c, w * .5, b - u * 74, u * 2.2, near, r);
    },
    ruins(c, w, b, u, far, near, r) {
      hill(c, w, b, u * 22, far, r);
      for (let i = 0; i < 9; i++) { const x = (i + .3) * w / 8.6, hh = u * (22 + r() * 36); c.fillStyle = near; c.fillRect(x, b - hh, u * 9, hh); A.poly(c, [x - u * 2, b - hh, x + u * 11, b - hh, x + u * 10, b - hh - u * 4, x + u * (3 + r() * 3), b - hh - u * 2, x - u, b - hh - u * 5]); c.fill(); if (i % 3 === 0) c.fillRect(x, b - hh * .96, w / 8.6 + u * 6, u * 5); }
    },
    arches(c, w, b, u, far, near, r) {
      const n = 6, s = w / n; c.fillStyle = far; c.fillRect(0, b - u * 58, w, u * 60);
      for (let i = 0; i < n; i++) { const x = (i + .5) * s; c.fillStyle = A.light(far, .35); c.beginPath(); c.moveTo(x - s * .3, b); c.lineTo(x - s * .3, b - u * 26); c.arc(x, b - u * 26, s * .3, Math.PI, 0); c.lineTo(x + s * .3, b); c.fill(); }
      c.fillStyle = near; c.fillRect(0, b - u * 64, w, u * 7);
      for (let i = 0; i < 14; i++) c.fillRect(i * w / 13 - u * 4, b - u * 72, u * 8, u * 9);
      [-1, 1].forEach(k => { c.beginPath(); c.moveTo(w / 2 + k * w * .2, b - u * 64); c.quadraticCurveTo(w / 2 + k * w * .19, b - u * 108, w / 2 + k * w * .03, b - u * 112); c.quadraticCurveTo(w / 2 + k * w * .13, b - u * 98, w / 2 + k * w * .14, b - u * 64); c.fillStyle = '#f7efda'; c.fill(); });
    },
    masts(c, w, b, u, far, near, r) {
      c.fillStyle = far; c.fillRect(0, b - u * 16, w, u * 20);
      for (let i = 0; i < 12; i++) { const x = (i + r() * .7) * w / 11, hh = u * (46 + r() * 34); c.strokeStyle = c.fillStyle = i % 2 ? far : near; c.lineWidth = u * 2; c.beginPath(); c.moveTo(x, b); c.lineTo(x, b - hh); c.moveTo(x - u * 12, b - hh * .74); c.lineTo(x + u * 12, b - hh * .74); c.moveTo(x - u * 9, b - hh * .5); c.lineTo(x + u * 9, b - hh * .5); c.stroke(); c.lineWidth = u * .7; c.beginPath(); c.moveTo(x, b - hh); c.lineTo(x - u * 22, b); c.moveTo(x, b - hh); c.lineTo(x + u * 22, b); c.stroke(); if (i % 3 === 0) { c.beginPath(); c.moveTo(x - u * 11, b - hh * .73); c.quadraticCurveTo(x, b - hh * .6, x + u * 11, b - hh * .73); c.lineTo(x + u * 8, b - hh * .52); c.quadraticCurveTo(x, b - hh * .44, x - u * 8, b - hh * .52); c.fill(); } }
    },
    hills(c, w, b, u, far, near, r) {
      hill(c, w, b, u * 74, far, r); hill(c, w, b, u * 50, near, r);
      for (let i = 0; i < 16; i++) { const x = (i + .5) * w / 16, y = b - u * (30 + Math.sin(i * .8) * 9); c.strokeStyle = A.dark(near, .5); c.lineWidth = u; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + u * 12); c.stroke(); c.fillStyle = A.alpha('#ffd98f', .3); A.disc(c, x, y, u * 6); c.fill(); c.fillStyle = '#ffe3a6'; A.disc(c, x, y, u * 2.2); c.fill(); }
    },
    gears(c, w, b, u, far, near, r) {
      [[.14, 38, 0], [.38, 26, 1], [.64, 46, 0], [.9, 30, 1]].forEach(p => A.emblem(c, 'gear', w * p[0], b - u * p[1] * .62, u * p[1], p[2] ? near : far));
      for (let i = 0; i < 5; i++) { const x = w * (.05 + i * .235), hh = u * (32 + r() * 34); c.fillStyle = near; c.fillRect(x, b - hh, u * 9, hh); c.fillRect(x - u * 2, b - hh, u * 13, u * 4); smoke(c, x + u * 4, b - hh, u, far, r); }
    },
    marsh(c, w, b, u, far, near, r) {
      c.fillStyle = far; c.fillRect(0, b - u * 14, w, u * 18);
      for (let i = 0; i < 8; i++) { const x = (i + .3 + r() * .4) * w / 8, s = u * (.8 + r() * .6); c.strokeStyle = i % 2 ? far : near; c.lineCap = 'round'; const twig = (x1, y1, a, len, wd) => { const x2 = x1 + Math.cos(a) * len, y2 = y1 + Math.sin(a) * len; c.lineWidth = wd; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); if (len > 7 * s) { twig(x2, y2, a - .3 - r() * .4, len * .66, wd * .66); twig(x2, y2, a + .3 + r() * .4, len * .62, wd * .6); } }; twig(x, b, -Math.PI / 2 + (r() - .5) * .3, 24 * s, 5 * s); }
    },
    pennants(c, w, b, u, far, near, r) {
      hill(c, w, b, u * 24, far, r);
      for (let i = 0; i < 4; i++) { const x = (i + .5) * w / 4, s = w * .13; c.fillStyle = i % 2 ? near : A.light(near, .18); A.poly(c, [x - s, b, x - s * .92, b - u * 26, x, b - u * 58, x + s * .92, b - u * 26, x + s, b]); c.fill(); c.fillStyle = 'rgba(255,235,200,.22)'; A.poly(c, [x - s * .3, b, x - s * .28, b - u * 40, x, b - u * 58, x + s * .28, b - u * 40, x + s * .3, b]); c.fill(); c.fillStyle = '#f0c98a'; A.poly(c, [x, b - u * 72, x + u * 13, b - u * 67, x, b - u * 62]); c.fill(); c.fillRect(x - u * .7, b - u * 72, u * 1.4, u * 16); }
      for (let k = 0; k < 2; k++) for (let i = 0; i < 24; i++) { const t = i / 23, x = t * w, y = b - u * (78 - k * 13) + Math.sin(t * Math.PI * 3) * -u * 6; c.fillStyle = ['#f0c98a', '#c4414a', '#7d9c86'][i % 3]; A.poly(c, [x - u * 3.6, y, x + u * 3.6, y, x, y + u * 8]); c.fill(); }
    },
    columns(c, w, b, u, far, near, r) {
      for (let i = 0; i < 9; i++) { const x = (i + .5) * w / 9; c.fillStyle = i % 2 ? far : near; c.fillRect(x - u * 7, b - u * 72, u * 14, u * 74); c.fillRect(x - u * 10, b - u * 76, u * 20, u * 6); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x - u * 4, b - u * 70, u * 2.4, u * 70); c.fillStyle = 'rgba(90,60,20,.22)'; c.fillRect(x + u * 3, b - u * 70, u * 3.4, u * 70); }
      c.fillStyle = near; c.fillRect(0, b - u * 84, w, u * 8);
    },
    senate(c, w, b, u, far, near, r) {
      hill(c, w, b, u * 20, far, r);
      const s = Math.min(w * .4, u * 130); c.fillStyle = near; c.fillRect(w / 2 - s, b - u * 10, s * 2, u * 12); c.fillRect(w / 2 - s * .94, b - u * 58, s * 1.88, u * 7);
      A.poly(c, [w / 2 - s, b - u * 58, w / 2, b - u * 86, w / 2 + s, b - u * 58]); c.fill(); A.laurel(c, w / 2, b - u * 66, u * 7, A.light(near, .5), .7);
      for (let i = 0; i < 8; i++) { const x = w / 2 - s * .88 + i * s * 1.68 / 7; if (i === 6) { c.fillRect(x, b - u * 24, u * 8, u * 16); continue; } c.fillStyle = near; c.fillRect(x, b - u * 52, u * 8, u * 44); c.fillStyle = 'rgba(255,240,210,.25)'; c.fillRect(x + u, b - u * 52, u * 2, u * 44); c.fillStyle = near; }
    },
    throne(c, w, b, u, far, near, r) {
      for (let i = 0; i < 10; i++) { const x = (i + .5) * w / 10, hh = u * (30 + Math.abs(i - 4.5) * 9 + r() * 10); c.fillStyle = far; A.poly(c, [x - u * 9, b, x - u * 5, b - hh, x, b - hh - u * 12, x + u * 5, b - hh, x + u * 9, b]); c.fill(); }
      const x = w / 2; c.fillStyle = near; A.poly(c, [x - u * 34, b, x - u * 27, b - u * 14, x + u * 27, b - u * 14, x + u * 34, b]); c.fill();
      A.poly(c, [x - u * 19, b - u * 14, x - u * 21, b - u * 74, x - u * 13, b - u * 60, x - u * 7, b - u * 88, x, b - u * 66, x + u * 7, b - u * 88, x + u * 13, b - u * 60, x + u * 21, b - u * 74, x + u * 19, b - u * 14]); c.fill();
      A.flame(c, x, b - u * 42, u * 15, '#d9582a', '#ffc873');
    }
  };
  function hill(c, w, b, h, fill, r) {
    const p = r() * 6; c.fillStyle = fill; c.beginPath(); c.moveTo(0, b + 4);
    for (let i = 0; i <= 20; i++) { const x = i / 20; c.lineTo(x * w, b - h * (.55 + .32 * Math.sin(x * 6 + p) + .13 * Math.sin(x * 13 + p * 2))); }
    c.lineTo(w, b + 4); c.fill();
  }
  function smoke(c, x, y, u, col, r) { c.fillStyle = A.alpha(col, .28); for (let i = 0; i < 6; i++) { A.disc(c, x + u * (i * 4 + r() * 5), y - u * (5 + i * 7), u * (3.5 + i * 1.9)); c.fill(); } }
  function windmill(c, x, y, u, col) { c.fillStyle = c.strokeStyle = col; A.poly(c, [x - u * 7, y + u * 6, x - u * 4, y - u * 22, x + u * 4, y - u * 22, x + u * 7, y + u * 6]); c.fill(); c.lineWidth = u * 2.2; for (let i = 0; i < 4; i++) { const a = .5 + i * TAU / 4; c.beginPath(); c.moveTo(x, y - u * 22); c.lineTo(x + Math.cos(a) * u * 19, y - u * 22 + Math.sin(a) * u * 19); c.stroke(); } }

  /* ---------- light in the sky ---------- */
  function sky(c, L, T) {
    const horizon = L.standTop + 8;
    const g = c.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, T.sky[0]); g.addColorStop(.58, T.sky[1]); g.addColorStop(1, T.sky[2]);
    c.fillStyle = g; c.fillRect(0, 0, L.w, L.h);
    const l = T.light, u = L.wide * 1.25, x = l.x * L.w, y = Math.max(l.r * u + 8, l.y * horizon * 1.4), r = l.r * u;
    const night = l.kind === 'moon' || l.kind === 'eclipse';
    if (night) { const s = A.scatter(77); c.fillStyle = '#ffffff'; for (let i = 0; i < (l.kind === 'eclipse' ? 0 : 60); i++) { c.globalAlpha = .25 + s() * .6; c.fillRect(s() * L.w, s() * horizon, 1.4, 1.4); } c.globalAlpha = 1; }
    const halo = c.createRadialGradient(x, y, r * .5, x, y, r * 5.5);
    halo.addColorStop(0, A.alpha(l.color, night ? .35 : .6)); halo.addColorStop(1, A.alpha(l.color, 0));
    c.fillStyle = halo; c.fillRect(0, 0, L.w, horizon + 20);
    if (l.kind === 'glow' || l.kind === 'haze') return;
    if (l.kind === 'storm') { c.fillStyle = 'rgba(20,30,40,.4)'; const s = A.scatter(5); for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(s() * L.w, s() * horizon * .6, 30 + s() * 60, 9 + s() * 14, 0, 0, TAU); c.fill(); } return; }
    c.fillStyle = l.color; A.disc(c, x, y, r); c.fill();
    if (l.kind === 'moon') { c.fillStyle = 'rgba(120,120,150,.22)'; [[-.3, -.2, .22], [.3, .25, .3], [.1, -.5, .14]].forEach(p => { A.disc(c, x + p[0] * r, y + p[1] * r, p[2] * r); c.fill(); }); }
    if (l.kind === 'eclipse') { c.fillStyle = '#05060b'; A.disc(c, x + r * .1, y + r * .06, r * .93); c.fill(); }
    if (l.kind === 'sun') { c.fillStyle = A.alpha('#fff8e0', .22); const s = A.scatter(Math.round(l.x * 100)); for (let i = 0; i < 5; i++) { const cx = s() * L.w, cy = horizon * (.12 + s() * .6), cw = 26 + s() * 46; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(cx + (k - 1.5) * cw * .4, cy + (k % 2) * 3, cw * .42, cw * .11, 0, 0, TAU); c.fill(); } } }
  }

  /* ---------- the still picture ---------- */
  function paint(c, L, T, seed) {
    const r = A.scatter(seed + 3), [lit, shade] = T.stone;
    sky(c, L, T);
    const far = A.mix(T.sky[1], shade, .42), near = A.mix(T.sky[1], shade, .74);
    const room = L.standTop - L.bowl;
    c.save();
    SKYLINE[T.backdrop](c, L.w, L.standTop + 6, Math.max(.5, Math.min(1.5 * L.wide, room / 92)), far, near, r);
    c.restore();

    // stands: a dark bowl, stepped by rows, broken by stairways
    band(c, L, L.standTop - 7, L.wallTop + 8, A.dark(shade, .3));
    band(c, L, L.standTop - 7, L.standTop - 1, lit);
    for (let i = 0; i < L.rows; i++) {
      const y = L.standTop + i * L.rowH;
      band(c, L, y + 1, y + L.rowH, A.mix(A.dark(shade, .28), shade, i / L.rows * .75));
      c.beginPath(); arcLine(c, L, y + L.rowH, 0, L.w); c.strokeStyle = A.alpha(A.light(lit, .1), .35); c.lineWidth = 1.4; c.stroke();
    }
    for (let i = -1; i <= 1; i++) {
      const x = L.w / 2 + i * L.w * .36, y0 = L.standTop + curve(L, x) + L.bowl * .5, y1 = L.wallTop + curve(L, x) + L.bowl * .5, k = i * 7;
      A.poly(c, [x - 5 + k, y0, x + 5 + k, y0, x + 9, y1, x - 9, y1]); c.fillStyle = A.mix(shade, lit, .35); c.fill();
      c.strokeStyle = A.alpha(A.dark(shade, .4), .6); c.lineWidth = 1; for (let s = 1; s < L.rows * 2; s++) { const y = y0 + (y1 - y0) * s / (L.rows * 2); c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.stroke(); }
    }

    // wall with arches, cap stone and a painted meander
    const wallH = L.wallBottom - L.wallTop;
    band(c, L, L.wallTop, L.wallBottom + 2, A.mix(shade, lit, .55));
    band(c, L, L.wallTop - 4, L.wallTop + 4, A.light(lit, .18));
    c.beginPath(); arcLine(c, L, L.wallTop + 4.6, 0, L.w); c.strokeStyle = A.alpha(A.dark(shade, .5), .6); c.lineWidth = 1.4; c.stroke();
    const gap = Math.max(40, L.w / 9);
    for (let i = -5; i <= 5; i++) {
      const x = L.w / 2 + (i + .5) * gap, y = L.wallBottom + curve(L, x) + L.bowl * .5; if (x < -20 || x > L.w + 20) continue;
      const aw = Math.min(9, gap * .17), ah = wallH * .5;
      c.beginPath(); c.moveTo(x - aw, y + 1); c.lineTo(x - aw, y - ah + aw); c.arc(x, y - ah + aw, aw, Math.PI, 0); c.lineTo(x + aw, y + 1); c.closePath(); c.fillStyle = A.dark(shade, .5); c.fill(); c.strokeStyle = A.alpha(A.light(lit, .2), .5); c.lineWidth = 1.6; c.stroke();
      c.strokeStyle = A.alpha(A.dark(shade, .3), .8); c.lineWidth = 1; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * aw * .5, y); c.lineTo(x + k * aw * .5, y - ah + 3); c.stroke(); }
    }

    // sand, ringed and scuffed
    const sg = c.createLinearGradient(0, L.wallBottom - L.bowl, 0, L.h);
    sg.addColorStop(0, A.mix(T.sand[1], T.sand[0], .35)); sg.addColorStop(.35, T.sand[0]); sg.addColorStop(1, T.sand[1]);
    c.fillStyle = sg; c.beginPath(); arcLine(c, L, L.wallBottom, 0, L.w); c.lineTo(L.w, L.h); c.lineTo(0, L.h); c.closePath(); c.fill();
    const contact = c.createLinearGradient(0, L.wallBottom, 0, L.wallBottom + 16); contact.addColorStop(0, 'rgba(40,24,28,.34)'); contact.addColorStop(1, 'rgba(40,24,28,0)');
    c.save(); c.clip(); c.fillStyle = contact; c.fillRect(0, L.wallBottom - L.bowl, L.w, L.bowl + 24);
    c.strokeStyle = A.alpha(A.light(T.sand[0], .5), .5); c.lineWidth = 2.4; c.beginPath(); c.ellipse(L.w / 2, L.ground + 4, L.w * .47, (L.h - L.wallBottom) * .42, 0, 0, TAU); c.stroke();
    for (let i = 0; i < 90; i++) { const x = r() * L.w, y = L.wallBottom + r() * (L.h - L.wallBottom); c.fillStyle = r() > .5 ? A.alpha(A.dark(T.sand[1], .35), .35) : A.alpha(A.light(T.sand[0], .5), .4); c.beginPath(); c.ellipse(x, y, 1 + r() * 3.4, .8 + r() * .8, 0, 0, TAU); c.fill(); }
    c.restore();

    // evening gathers at the edges
    const v = c.createRadialGradient(L.w / 2, L.h * .6, Math.min(L.w, L.h) * .35, L.w / 2, L.h * .6, Math.max(L.w, L.h) * .78);
    v.addColorStop(0, 'rgba(20,14,28,0)'); v.addColorStop(1, 'rgba(20,14,28,.42)');
    c.fillStyle = v; c.fillRect(0, 0, L.w, L.h);
  }

  /* ---------- the crowd ---------- */
  const SKIN = ['#d9b08c', '#a8745a', '#74503f', '#c79a78'];
  function crowd(L, T, seed, dpr, groups) {
    const y0 = L.standTop - L.bowl - 14, height = Math.ceil(L.wallTop - y0 + 4), r = A.scatter(seed + 11);
    const cloth = [T.color, A.light(T.color, .35), A.dark(T.color, .3), '#cbb68c', '#6d6570', '#8d7a63'];
    const mk = () => { const cv = document.createElement('canvas'); cv.width = Math.ceil(L.w * dpr); cv.height = Math.ceil(height * dpr); const c = cv.getContext('2d'); c.scale(dpr, dpr); c.translate(0, -y0); return { cv, c }; };
    const calm = [], wild = [];
    for (let i = 0; i < groups; i++) { calm.push(mk()); wild.push(mk()); }
    const s = L.wide, dim = T.light.kind === 'eclipse' ? .45 : T.light.kind === 'moon' ? .32 : .14;
    for (let row = 0; row < L.rows; row++) {
      const y = L.standTop + (row + 1) * L.rowH, step = 9.4 * s;
      for (let x = -4 + (row % 2) * step / 2; x < L.w + 6; x += step) {
        const px = x + (r() - .5) * 3, stair = [-1, 0, 1].some(i => Math.abs(px - (L.w / 2 + i * L.w * .36)) < 11), empty = r() < .09;
        const g = Math.floor(r() * groups), robe = A.dark(cloth[Math.floor(r() * cloth.length)], dim), skin = A.dark(SKIN[Math.floor(r() * 4)], dim), size = (3.1 + r() * .7) * s, arms = r(), hat = r();
        if (stair || empty) continue;
        const py = y + curve(L, px) + L.bowl * .5 - 1;
        [calm[g].c, wild[g].c].forEach((c, up) => {
          const top = up ? 2.4 * s : 0;
          if (up && arms < .75) { c.strokeStyle = skin; c.lineWidth = 1.7 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(px - size, py - size * 1.2 - top); c.lineTo(px - size * 1.7, py - size * 3.4 - top); if (arms < .5) { c.moveTo(px + size, py - size * 1.2 - top); c.lineTo(px + size * 1.7, py - size * 3.5 - top); } c.stroke(); }
          c.fillStyle = robe; c.beginPath(); c.moveTo(px - size * 1.35, py + 1); c.quadraticCurveTo(px - size * 1.3, py - size * 1.7 - top, px, py - size * 1.7 - top); c.quadraticCurveTo(px + size * 1.3, py - size * 1.7 - top, px + size * 1.35, py + 1); c.fill();
          c.fillStyle = skin; A.disc(c, px, py - size * 2.25 - top, size * .86); c.fill();
          c.fillStyle = hat < .2 ? cloth[(row + g) % 6] : A.dark(hat < .6 ? '#4a352b' : '#2b2430', dim); c.beginPath(); c.arc(px, py - size * 2.45 - top, size * .9, Math.PI * .96, TAU * 1.02); c.fill();
          if (up && arms > .93) { c.fillStyle = T.color; c.fillRect(px + size, py - size * 5.6 - top, 1, size * 4); A.poly(c, [px + size, py - size * 5.6 - top, px + size + 7 * s, py - size * 4.9 - top, px + size, py - size * 4 - top]); c.fill(); }
        });
      }
    }
    return { y: y0, height, calm: calm.map(k => k.cv), wild: wild.map(k => k.cv) };
  }

  // Hanging banners sway, so they are drawn every frame.
  function banners(c, L, T, t, still) {
    const n = L.w > 520 ? 4 : 3, hgt = (L.wallBottom - L.wallTop) * .84, wd = Math.min(26, hgt * .56);
    for (let i = 0; i < n; i++) {
      const x = L.w * (i + .5) / n, y = L.wallTop + curve(L, x) + L.bowl * .5 - 1, s = still ? 0 : Math.sin(t * 1.6 + i * 1.7) * 1.8;
      c.beginPath(); c.moveTo(x - wd / 2, y); c.lineTo(x + wd / 2, y); c.quadraticCurveTo(x + wd / 2 + s * .4, y + hgt * .5, x + wd / 2 + s, y + hgt); c.lineTo(x + s, y + hgt * .8); c.lineTo(x - wd / 2 + s, y + hgt); c.quadraticCurveTo(x - wd / 2 + s * .4, y + hgt * .5, x - wd / 2, y); c.closePath();
      c.fillStyle = T.color; c.fill(); c.lineWidth = 1.3; c.strokeStyle = A.alpha('#1d1420', .6); c.stroke();
      c.strokeStyle = A.alpha('#f6e3b4', .75); c.lineWidth = 1; c.beginPath(); c.moveTo(x - wd / 2 + 2.4, y + 1); c.quadraticCurveTo(x - wd / 2 + 2.4 + s * .4, y + hgt * .5, x - wd / 2 + 2.4 + s, y + hgt * .92); c.moveTo(x + wd / 2 - 2.4, y + 1); c.quadraticCurveTo(x + wd / 2 - 2.4 + s * .4, y + hgt * .5, x + wd / 2 - 2.4 + s, y + hgt * .92); c.stroke();
      A.emblem(c, T.emblem, x + s * .4, y + hgt * .42, wd * .29, '#f6e3b4');
      c.fillStyle = '#6a4a30'; c.fillRect(x - wd / 2 - 3, y - 2, wd + 6, 3);
    }
  }

  return { layout, paint, crowd, banners };
})(ALArt);
