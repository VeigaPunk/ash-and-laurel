'use strict';
/*
 * fighter.js: the articulated gladiator. A pose is a small bag of numbers;
 * limbs are solved from it with two-bone IK, so every animation is a list of
 * poses to move through. Units: a fighter stands about 100 tall, feet at 0,0,
 * facing +x. The near (weapon) arm is drawn last, the shield arm behind it.
 */
const ALFighter = (function (A) {
  const INK = A.INK, TAU = A.TAU;
  const HAIR = ['#4a352b', '#c39a52', '#2b2430'];

  // lean: torso tilt. hx, hy: hip offset (hy down). a: near foot, b: far foot.
  // hand: near hand from shoulder. off: far hand from shoulder. wa: weapon angle.
  const POSES = {
    idle: { lean: .1, hx: 0, hy: 4, ax: -13, ay: 0, bx: 13, by: 0, hand: 8, handY: 15, off: 17, offY: 9, wa: -.95, head: 0, rot: 0 },
    stand: { lean: .02, hx: 0, hy: 1, ax: -7, ay: 0, bx: 7, by: 0, hand: 8, handY: 22, off: 10, offY: 17, wa: .9, head: 0, rot: 0 },
    brace: { lean: .16, hx: -3, hy: 10, ax: -17, ay: 0, bx: 14, by: 0, hand: 3, handY: 14, off: 20, offY: 0, wa: -1.35, head: .12, rot: 0 },
    quickBack: { lean: -.1, hx: -3, hy: 5, ax: -14, ay: 0, bx: 13, by: 0, hand: -15, handY: -4, off: 18, offY: 6, wa: -2.35, head: 0, rot: 0 },
    quickHit: { lean: .36, hx: 9, hy: 8, ax: -15, ay: 0, bx: 27, by: 0, hand: 27, handY: 3, off: 2, offY: 14, wa: .1, head: -.12, rot: 0 },
    quickLow: { lean: .3, hx: 8, hy: 9, ax: -15, ay: 0, bx: 26, by: 0, hand: 20, handY: 19, off: 2, offY: 14, wa: .75, head: -.05, rot: 0 },
    heavyBack: { lean: -.28, hx: -5, hy: 3, ax: -16, ay: 0, bx: 14, by: 0, hand: -9, handY: -24, off: 4, offY: -20, wa: -2.75, head: -.12, rot: 0 },
    heavyHit: { lean: .55, hx: 12, hy: 14, ax: -16, ay: 0, bx: 31, by: 0, hand: 22, handY: 17, off: 17, offY: 16, wa: .55, head: 0, rot: 0 },
    bowAim: { lean: -.05, hx: -2, hy: 5, ax: -14, ay: 0, bx: 14, by: 0, hand: 4, handY: -1, off: 30, offY: -2, wa: 0, head: 0, rot: 0 },
    bowLoose: { lean: -.1, hx: -2, hy: 5, ax: -14, ay: 0, bx: 14, by: 0, hand: -8, handY: -1, off: 31, offY: -2, wa: 0, head: 0, rot: 0 },
    castBack: { lean: -.18, hx: -4, hy: 6, ax: -15, ay: 0, bx: 13, by: 0, hand: -10, handY: 6, off: -2, offY: 4, wa: -1.9, head: .05, rot: 0 },
    castOut: { lean: .22, hx: 5, hy: 6, ax: -15, ay: 0, bx: 20, by: 0, hand: -8, handY: 12, off: 30, offY: -4, wa: -2.2, head: -.05, rot: 0 },
    raise: { lean: -.12, hx: 0, hy: 2, ax: -10, ay: 0, bx: 10, by: 0, hand: -8, handY: 6, off: 14, offY: -16, wa: -2.3, head: -.3, rot: 0 },
    drink: { lean: -.14, hx: -1, hy: 3, ax: -11, ay: 0, bx: 11, by: 0, hand: 4, handY: 20, off: 14, offY: -7, wa: .6, head: -.35, rot: 0 },
    hurt: { lean: -.38, hx: -7, hy: 7, ax: -17, ay: 0, bx: 9, by: 0, hand: 4, handY: 17, off: 5, offY: 13, wa: -.2, head: -.35, rot: 0 },
    fall: { lean: -.25, hx: -4, hy: 10, ax: -10, ay: 0, bx: 8, by: -4, hand: -6, handY: -14, off: 14, offY: -12, wa: -1, head: -.3, rot: -.75 },
    down: { lean: -.06, hx: 0, hy: 3, ax: -5, ay: 0, bx: 8, by: -7, hand: -12, handY: -14, off: 8, offY: 17, wa: -1, head: -.12, rot: -1.5 },
    cheerUp: { lean: -.1, hx: 0, hy: 0, ax: -11, ay: 0, bx: 11, by: 0, hand: -3, handY: -30, off: 16, offY: -20, wa: -1.75, head: -.25, rot: 0 },
    cheerLow: { lean: -.02, hx: 0, hy: 5, ax: -12, ay: 0, bx: 12, by: 0, hand: -9, handY: -22, off: 19, offY: -4, wa: -1.95, head: -.1, rot: 0 },
    stepA: { lean: .14, hx: 0, hy: 4, ax: 12, ay: 0, bx: -12, by: -4, hand: 9, handY: 15, off: 17, offY: 8, wa: -.95, head: 0, rot: 0 },
    stepB: { lean: .14, hx: 0, hy: 2, ax: -12, ay: -5, bx: 14, by: 0, hand: 8, handY: 14, off: 18, offY: 8, wa: -.95, head: 0, rot: 0 }
  };
  const KEYS = Object.keys(POSES.idle);

  function blend(out, a, b, t) {
    for (let i = 0; i < KEYS.length; i++) out[KEYS[i]] = a[KEYS[i]] + (b[KEYS[i]] - a[KEYS[i]]) * t;
    return out;
  }

  function knee(ax, ay, bx, by, l1, l2, dir) {
    let dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || .001;
    const m = l1 + l2 - .1;
    if (d > m) { bx = ax + dx / d * m; by = ay + dy / d * m; dx = bx - ax; dy = by - ay; d = m; }
    const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - k * k)) * dir;
    return { x: ax + dx * k / d - dy * h / d, y: ay + dy * k / d + dx * h / d, ex: bx, ey: by };
  }

  function limb(c, x1, y1, x2, y2, w1, w2, color) {
    const a = Math.atan2(y2 - y1, x2 - x1), s = Math.sin(a), k = Math.cos(a);
    c.beginPath();
    c.arc(x1, y1, w1, a + Math.PI / 2, a - Math.PI / 2);
    c.lineTo(x2 + s * w2, y2 - k * w2);
    c.arc(x2, y2, w2, a - Math.PI / 2, a + Math.PI / 2);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.stroke();
  }

  /* ---------- armor ---------- */

  // main, trim and pattern for each tier
  const SUITS = [
    { main: '#d9c7a2', trim: '#b79c70', kind: 'wraps' },
    { main: '#8c6148', trim: '#c79a62', kind: 'quilt' },
    { main: '#b9774a', trim: '#6f9a83', kind: 'scales' },
    { main: '#7d848a', trim: '#4e555e', kind: 'cuirass' },
    { main: '#c89a45', trim: '#f2d489', kind: 'mail' },
    { main: '#9fb0c0', trim: '#e2ebf0', kind: 'plate' },
    { main: '#4f7280', trim: '#c9ac68', kind: 'ward' },
    { main: '#7b5592', trim: '#e0b96a', kind: 'mantle' },
    { main: '#7fb4c4', trim: '#e6fbff', kind: 'shell' },
    { main: '#f0e4c4', trim: '#d2a03e', kind: 'regalia' }
  ];

  function torsoPath(c, w) {
    c.beginPath();
    c.moveTo(-8 * w, 1);
    c.quadraticCurveTo(-11 * w, -14, -10.5 * w, -26);
    c.quadraticCurveTo(-9 * w, -32, 0, -32);
    c.quadraticCurveTo(9 * w, -32, 10.8 * w, -25);
    c.quadraticCurveTo(12 * w, -14, 8 * w, 1);
    c.closePath();
  }

  function suit(c, look, w) {
    const s = SUITS[look.armor];
    torsoPath(c, w);
    c.fillStyle = look.armor === 0 ? look.skin : s.main;
    c.fill();
    c.save();
    c.clip();
    c.lineWidth = 1;
    c.strokeStyle = s.trim;
    c.fillStyle = s.trim;
    switch (s.kind) {
      case 'wraps':
        c.strokeStyle = s.main; c.lineWidth = 4.4;
        for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-13, -4 - i * 5); c.lineTo(13, -6 - i * 5); c.stroke(); }
        c.lineWidth = 5; c.beginPath(); c.moveTo(-9, -31); c.lineTo(9, -10); c.stroke();
        c.strokeStyle = s.trim; c.lineWidth = .7;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-13, -1.6 - i * 5); c.lineTo(13, -3.6 - i * 5); c.stroke(); }
        break;
      case 'quilt':
        for (let i = -6; i < 7; i++) { c.beginPath(); c.moveTo(i * 6 - 16, 2); c.lineTo(i * 6 + 16, -34); c.moveTo(i * 6 + 16, 2); c.lineTo(i * 6 - 16, -34); c.stroke(); }
        break;
      case 'scales':
        for (let y = 0; y < 7; y++) for (let x = -3; x < 4; x++) {
          c.beginPath(); c.arc(x * 5 + (y % 2) * 2.5, -30 + y * 4.8, 2.7, 0, Math.PI);
          c.fillStyle = (x + y) % 3 ? '#cf8f5e' : s.trim; c.fill(); c.strokeStyle = '#7b4a2e'; c.lineWidth = .7; c.stroke();
        }
        break;
      case 'cuirass':
        c.strokeStyle = s.trim; c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(2, -30); c.lineTo(2, 0); c.moveTo(-9, -20); c.quadraticCurveTo(-3, -14, 2, -20); c.quadraticCurveTo(7, -14, 11, -20); c.moveTo(-6, -9); c.lineTo(9, -9); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(-7, -29, 4, 26);
        break;
      case 'mail':
        for (let y = 0; y < 8; y++) for (let x = -5; x < 6; x++) { c.beginPath(); c.arc(x * 3.4 + (y % 2) * 1.7, -30 + y * 4, 1, 0, TAU); c.fill(); }
        c.fillStyle = '#e6b95d'; A.disc(c, 1, -18, 5); c.fill(); c.strokeStyle = '#8a6426'; c.stroke();
        break;
      case 'plate':
        c.fillStyle = 'rgba(255,255,255,.3)'; A.poly(c, [-10, -32, -2, -32, -6, 0, -10, 0]); c.fill();
        c.strokeStyle = '#5f7082'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(2, -32); c.lineTo(4, -12); c.lineTo(1, 1); c.moveTo(-12, -12); c.lineTo(12, -10); c.moveTo(-12, -5); c.lineTo(12, -4); c.stroke();
        break;
      case 'ward':
        c.fillStyle = '#3b5865'; for (let i = 0; i < 4; i++) c.fillRect(-13, -26 + i * 8, 26, 3);
        c.strokeStyle = s.trim; c.lineWidth = 2; c.beginPath(); c.moveTo(-10, -32); c.lineTo(8, 0); c.stroke();
        A.emblem(c, 'wave', 3, -19, 5, s.trim);
        break;
      case 'mantle':
        c.fillStyle = '#5a3a70'; A.poly(c, [-12, -32, 0, -10, 12, -32, 12, 2, -12, 2]); c.fill();
        c.strokeStyle = s.trim; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-11, -32); c.lineTo(1, -10); c.lineTo(11, -31); c.moveTo(1, -10); c.lineTo(1, 2); c.stroke();
        A.disc(c, 1, -12, 2.4); c.fillStyle = s.trim; c.fill();
        break;
      case 'shell':
        c.fillStyle = 'rgba(235,252,255,.5)'; A.poly(c, [-10, -30, 2, -26, -3, -14, -11, -10]); c.fill(); A.poly(c, [4, -20, 11, -26, 11, -8, 6, -6]); c.fill();
        c.strokeStyle = s.trim; c.lineWidth = 1; c.beginPath(); c.moveTo(-10, -10); c.lineTo(-3, -14); c.lineTo(4, -20); c.lineTo(6, -6); c.lineTo(0, 1); c.moveTo(-3, -14); c.lineTo(2, -26); c.stroke();
        break;
      default:
        c.fillStyle = '#e2cfa0'; c.fillRect(-13, -10, 26, 12);
        c.strokeStyle = s.trim; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-12, -10); c.lineTo(12, -10); c.moveTo(-11, -28); c.quadraticCurveTo(0, -20, 11, -28); c.stroke();
        A.laurel(c, 1, -17, 4.6, s.trim, .7);
    }
    // One soft shade down the back gives the flat colours some volume.
    c.fillStyle = 'rgba(26,18,32,.2)';
    A.poly(c, [-13, -33, -6, -33, -5, 2, -13, 2]);
    c.fill();
    c.restore();
    torsoPath(c, w);
    c.lineWidth = 1.7;
    c.strokeStyle = INK;
    c.stroke();
  }

  /* ---------- heads ---------- */

  function face(c, look, blink) {
    c.beginPath();
    c.moveTo(-9, -1);
    c.bezierCurveTo(-10, -13, 8, -13.5, 8.6, -4);
    c.lineTo(11.6, 1.8);
    c.quadraticCurveTo(10.8, 3.2, 8.8, 3);
    c.lineTo(8.8, 6.2);
    c.quadraticCurveTo(8, 10.6, 3, 10.4);
    c.lineTo(-3, 8);
    c.quadraticCurveTo(-8.6, 6, -9, -1);
    c.closePath();
    c.fillStyle = look.skin; c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke();
    // The long almond eye of a painted vase.
    c.strokeStyle = INK; c.lineWidth = 1.1;
    if (blink) { c.beginPath(); c.moveTo(2.4, -.8); c.lineTo(7.4, -.6); c.stroke(); } else {
      c.beginPath(); c.moveTo(1.8, -.6); c.quadraticCurveTo(4.8, -3.4, 8, -.8); c.quadraticCurveTo(5, 1.2, 1.8, -.6); c.closePath(); c.fillStyle = '#fbf3df'; c.fill(); c.stroke();
      A.disc(c, 5.4, -1, 1.2); c.fillStyle = INK; c.fill();
    }
    c.lineWidth = 1.4; c.beginPath(); c.moveTo(1.6, -4.4); c.quadraticCurveTo(5, -6, 8, -3.8); c.stroke();
    c.lineWidth = 1; c.beginPath(); c.moveTo(6, 6.2); c.lineTo(9, 5.7); c.stroke();
    c.beginPath(); c.arc(-2, .6, 2, -1.2, 2); c.stroke();
  }

  function hair(c, look, t) {
    const col = HAIR[look.hair];
    c.strokeStyle = INK; c.lineWidth = 1.5; c.fillStyle = col;
    if (look.hair === 2) {
      const w = Math.sin(t * 2.4) * 2;
      c.beginPath(); c.moveTo(-7, -6); c.bezierCurveTo(-17, -4, -15 + w, 10, -19 + w, 18); c.bezierCurveTo(-10 + w, 16, -8, 8, -5, 5); c.closePath(); c.fill(); c.stroke();
    }
    if (look.hair === 1) {
      c.beginPath(); c.moveTo(-10, 4); c.quadraticCurveTo(-18, -12, -6, -17); c.quadraticCurveTo(4, -21, 10, -12); c.quadraticCurveTo(4, -11, 0, -9.5); c.quadraticCurveTo(-7, -7, -10, 4); c.closePath(); c.fill(); c.stroke();
    } else {
      c.beginPath(); c.moveTo(-9.6, 3); c.bezierCurveTo(-13, -13, 5, -17, 9.4, -5.4); c.quadraticCurveTo(4, -9, 0, -6.4); c.quadraticCurveTo(-4, -4, -5, -.6); c.quadraticCurveTo(-6, 3, -9.6, 3); c.closePath(); c.fill(); c.stroke();
    }
  }

  function shell(c, fill, brow) { // a basic open helm over the skull
    c.beginPath(); c.moveTo(-10.6, 5); c.bezierCurveTo(-14, -16, 10, -18, 10.4, brow || -4.4); c.lineTo(1, -3.6); c.lineTo(-.5, 6); c.quadraticCurveTo(-6, 8, -10.6, 5); c.closePath();
    A.outlined(c, fill);
  }
  function plume(c, color, t, h) {
    const w = Math.sin(t * 3) * 1.6;
    c.beginPath(); c.moveTo(7, -13); c.quadraticCurveTo(-3, -17 - (h || 9), -14 + w, -10); c.quadraticCurveTo(-19 + w, -2, -17 + w, 6); c.quadraticCurveTo(-12, -4, -9, -9); c.quadraticCurveTo(-2, -14, 7, -13); c.closePath();
    A.outlined(c, color);
  }

  // Head coverings by name. Each may paint over or replace the hair.
  const HEADS = {
    ironcap(c, k) { shell(c, '#7d848a'); c.strokeStyle = '#4e555e'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-10, -2); c.lineTo(9, -5); c.stroke(); },
    bronze(c, k, t) { plume(c, k.color, t); shell(c, '#c89a45'); A.poly(c, [1, -4, 7, -3, 5, 7, .5, 6]); A.outlined(c, '#e0b45c', 1.2); },
    moon(c, k, t) { plume(c, k.color, t, 5); shell(c, '#a9b9c8'); c.beginPath(); c.arc(-1, -12, 5, .2, 2.9, true); c.lineWidth = 2; c.strokeStyle = '#eaf1f4'; c.stroke(); },
    ward(c, k) { A.poly(c, [-12, -4, -3, -25, 3, -11]); A.outlined(c, k.color); shell(c, '#4f7280'); c.strokeStyle = '#c9ac68'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-10, -2); c.lineTo(9.6, -5); c.stroke(); },
    circlet(c, k) { c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-9.4, -3); c.quadraticCurveTo(0, -8, 9, -5.6); c.stroke(); c.strokeStyle = '#e0b96a'; c.lineWidth = 2.2; c.stroke(); A.disc(c, 6.6, -6.6, 2.2); A.outlined(c, '#b06fd0', 1.1); },
    glass(c) { [[-7, -10, -12, -21], [-2, -12, -3, -25], [4, -11, 7, -21]].forEach(p => { A.poly(c, [p[0] - 2.6, p[1] + 3, p[2], p[3], p[0] + 2.8, p[1] + 2]); A.outlined(c, '#9ad6e6', 1.2); }); c.strokeStyle = '#4f7f95'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-9.4, -4); c.quadraticCurveTo(0, -9, 9, -6); c.stroke(); },
    laurel(c) { c.strokeStyle = '#8d6a24'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-9, -1); c.quadraticCurveTo(-1, -8, 9, -7); c.stroke(); for (let i = 0; i < 6; i++) { c.save(); c.translate(-8 + i * 3.3, -3.4 - Math.sin(i / 5 * 2) * 4); c.rotate(-.9 + i * .1); c.beginPath(); c.ellipse(2.6, 0, 3.6, 1.6, 0, 0, TAU); A.outlined(c, '#e6b84c', 1); c.restore(); } },
    // rank and file
    closed(c, k) { c.beginPath(); c.moveTo(-10.6, 8); c.bezierCurveTo(-14, -17, 11, -18, 11, -2); c.lineTo(11, 8); c.quadraticCurveTo(2, 13, -10.6, 8); c.closePath(); A.outlined(c, A.mix('#8a8d8c', k.color, .25)); c.fillStyle = INK; A.poly(c, [2, -3.4, 11, -2.6, 11, -.4, 7.5, 0, 7.5, 8, 5.6, 8.6, 5.6, 0, 2, -.8]); c.fill(); A.poly(c, [-9, -10.4, 7, -10.4, 2, -18, -13, -16]); A.outlined(c, k.color); },
    scarf(c, k, t) { const w = Math.sin(t * 5) * 3; A.poly(c, [-8, -4, -22, -6 + w, -20, 0 + w, -8, 0]); A.outlined(c, k.color, 1.3); c.beginPath(); c.moveTo(-9.6, 0); c.quadraticCurveTo(-1, -9, 9.4, -7); c.lineTo(9.6, -3.4); c.quadraticCurveTo(0, -4, -9.4, 3); c.closePath(); A.outlined(c, k.color, 1.3); },
    hood(c, k) { c.beginPath(); c.moveTo(-10, 12); c.bezierCurveTo(-19, -10, -4, -21, 6, -14); c.quadraticCurveTo(11, -11, 8, -6.4); c.quadraticCurveTo(-1, -7, -1.4, 3); c.lineTo(1, 12); c.closePath(); A.outlined(c, A.dark(k.color, .3)); },
    strap(c, k) { c.beginPath(); c.moveTo(-10.4, 2); c.bezierCurveTo(-13, -15, 8, -17, 9.6, -5); c.lineTo(-1, -4); c.closePath(); A.outlined(c, '#6d5140'); for (let i = -1; i < 2; i++) { A.poly(c, [i * 5 - 2, -11 - (i ? 0 : 1.6), i * 5, -19, i * 5 + 2.4, -11]); A.outlined(c, '#c9c2ad', 1.1); } },
    cowl(c, k) { c.beginPath(); c.moveTo(-12, 13); c.bezierCurveTo(-18, -8, -12, -18, 1, -23); c.quadraticCurveTo(12, -12, 10.6, -3); c.quadraticCurveTo(1, -8, 0, 4); c.lineTo(5, 13); c.closePath(); A.outlined(c, A.dark(k.color, .45)); c.strokeStyle = '#d2aa62'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(10, -4); c.quadraticCurveTo(1, -8, 0, 4); c.stroke(); },
    // the champions
    pot(c) { c.beginPath(); c.moveTo(-9, -4); c.bezierCurveTo(-18, -14, -8, -22, -6, -24); c.lineTo(7, -24); c.bezierCurveTo(9, -22, 17, -14, 9.6, -5); c.closePath(); A.outlined(c, '#c2703f'); c.strokeStyle = '#3a211c'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-11.6, -14); for (let i = 0; i < 6; i++) c.lineTo(-9.4 + i * 4.2, i % 2 ? -14 : -10.4); c.stroke(); round2(c, -8, -27, 17, 4, '#a4572f'); },
    fin(c, k, t) { c.beginPath(); c.moveTo(8, -13); c.quadraticCurveTo(0, -30, -17, -22); c.quadraticCurveTo(-13, -14, -18, -7); c.quadraticCurveTo(-12, -4, -13, 4); c.lineTo(-6, -4); c.closePath(); A.outlined(c, '#4f8a93'); c.strokeStyle = '#2f5a66'; c.lineWidth = 1; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(2 - i * 4, -13 + i * 3); c.lineTo(-7 - i * 4, -22 + i * 9); c.stroke(); } shell(c, '#c7b27a'); },
    goggles(c) { c.beginPath(); c.moveTo(-10, 3); c.bezierCurveTo(-14, -14, 6, -18, 9.6, -6); c.lineTo(-1, -5); c.closePath(); A.outlined(c, '#8b3f2c'); c.fillStyle = INK; c.fillRect(-10, -6.4, 19, 3); A.disc(c, 4.8, -5.4, 4); A.outlined(c, '#d98a4f'); A.disc(c, 4.8, -5.4, 2.1); c.fillStyle = '#ffd98a'; c.fill(); },
    leafhood(c) { HEADS.hood(c, { color: '#7f9150' }); for (let i = 0; i < 5; i++) { c.save(); c.translate(-12 + i * 4, -8 - Math.sin(i * .8) * 7); c.rotate(-2 + i * .35); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4, -4, 10, 0); c.quadraticCurveTo(4, 4, 0, 0); A.outlined(c, i % 2 ? '#a9b86a' : '#6b8145', 1); c.restore(); } },
    shards(c, k, t) { const cols = ['#a7c5e8', '#d9b7e6', '#b9e3d6', '#f0dba8', '#e8b3b3']; for (let i = 0; i < 5; i++) { const a = -2.6 + i * .5, b = Math.sin(t * 2 + i) * 1.2; A.poly(c, [Math.cos(a - .16) * 11, Math.sin(a - .16) * 11 - 1, Math.cos(a) * (24 + b), Math.sin(a) * (24 + b) - 1, Math.cos(a + .16) * 11, Math.sin(a + .16) * 11 - 1]); A.outlined(c, cols[i], 1.1); } },
    bell(c) { c.beginPath(); c.moveTo(-15, 7); c.quadraticCurveTo(-10, 0, -10, -10); c.quadraticCurveTo(-9, -21, 1, -21); c.quadraticCurveTo(10, -21, 10.6, -10); c.quadraticCurveTo(11, 0, 16, 7); c.closePath(); A.outlined(c, '#7f827c'); c.fillStyle = INK; c.fillRect(2, -4, 10, 2.8); c.strokeStyle = '#b4b5a6'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-10.4, -10); c.lineTo(10.6, -10); c.moveTo(-13, 3.4); c.lineTo(13.6, 3.4); c.stroke(); A.disc(c, 1, -23, 2.6); A.outlined(c, '#b99a55'); },
    widehat(c, k, t) { c.beginPath(); c.ellipse(-1, -8, 21, 5, -.08, 0, TAU); A.outlined(c, '#d8a740'); c.beginPath(); c.moveTo(-9, -9); c.quadraticCurveTo(-8, -21, 1, -21); c.quadraticCurveTo(9, -20, 8, -10); c.closePath(); A.outlined(c, '#e7be5e'); A.emblem(c, 'flower', -8, -12, 4.6, '#b5533c'); const w = Math.sin(t * 2.6) * 2; c.strokeStyle = '#f3e3b0'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-18, -6); c.quadraticCurveTo(-24, 2 + w, -20 + w, 12); c.stroke(); },
    ironjaw(c, k, t) { c.beginPath(); c.moveTo(-4, 2); c.lineTo(11, 2); c.lineTo(14, 8); c.lineTo(9, 15); c.lineTo(-2, 13); c.closePath(); A.outlined(c, '#4e4a4e'); c.fillStyle = '#efe3c8'; for (let i = 0; i < 4; i++) { A.poly(c, [1 + i * 3, 3, 3.6 + i * 3, 3, 2.3 + i * 3, 7.4]); c.fill(); } c.fillStyle = A.alpha('#ff8a3c', .5 + .4 * Math.sin(t * 6)); c.fillRect(2, 8, 9, 2); A.poly(c, [-9, -8, -4, -21, -1, -10]); A.outlined(c, '#3a3036'); A.poly(c, [0, -11, 5, -20, 6, -9]); A.outlined(c, '#3a3036'); },
    crescent(c) { c.beginPath(); c.arc(-1, -17, 13, .25, Math.PI - .25); c.arc(-1, -23, 12.6, Math.PI - .55, .55, true); c.closePath(); A.outlined(c, '#f0ead6'); c.beginPath(); c.moveTo(-10, 6); c.quadraticCurveTo(-15, -12, 0, -13); c.quadraticCurveTo(8, -12, 9, -6); c.quadraticCurveTo(-3, -9, -5, 8); c.closePath(); A.outlined(c, '#4a4f7a'); },
    tusks(c, k) { shell(c, '#a99c7e'); c.beginPath(); c.moveTo(3, 6); c.quadraticCurveTo(18, 11, 17, -7); c.quadraticCurveTo(13, 4, 4, 1.6); c.closePath(); A.outlined(c, '#fbf4e0'); c.beginPath(); c.moveTo(4, -12); c.quadraticCurveTo(13, -14, 14, -24); c.quadraticCurveTo(4, -23, -1, -14); c.closePath(); A.outlined(c, '#fbf4e0'); },
    feathers(c, k, t) { for (let i = 0; i < 9; i++) { c.save(); c.translate(-3, -5); c.rotate(-2.9 + i * .22 + Math.sin(t * 3 + i) * .03); c.beginPath(); c.moveTo(7, 0); c.quadraticCurveTo(16, -3.4, 25, 0); c.quadraticCurveTo(16, 3.4, 7, 0); A.outlined(c, i % 3 ? '#54747c' : '#d8d2bd', 1); c.restore(); } c.fillStyle = INK; A.poly(c, [-9, -4, 9, -5, 9, .6, 1, 1.4, -9, 1]); c.fill(); c.fillStyle = '#fbf3df'; A.poly(c, [3, -2.6, 8, -2.6, 5, -.4]); c.fill(); },
    thistle(c) { for (let i = 0; i < 9; i++) { const a = -2.75 + i * .29; A.poly(c, [Math.cos(a - .12) * 10, Math.sin(a - .12) * 10 - 2, Math.cos(a) * (i % 2 ? 25 : 20), Math.sin(a) * (i % 2 ? 25 : 20) - 2, Math.cos(a + .12) * 10, Math.sin(a + .12) * 10 - 2]); A.outlined(c, i % 2 ? '#b77cc4' : '#7f4d8d', 1.1); } c.strokeStyle = '#8fa86e'; c.lineWidth = 3; c.beginPath(); c.moveTo(-9.6, -4); c.quadraticCurveTo(0, -9.6, 9, -6.4); c.stroke(); },
    gear(c, k, t) { c.save(); c.translate(-2, -9); c.rotate(t * .7); c.scale(15, 15); c.fillStyle = INK; c.scale(1.08, 1.08); gearShape(c); c.fill(); c.scale(.92, .92); c.fillStyle = '#c9a24e'; gearShape(c); c.fill(); c.restore(); shell(c, '#8d7038'); A.disc(c, 5, -1, 4.4); A.outlined(c, '#e8cd84'); A.disc(c, 5, -1, 1.6); c.fillStyle = '#8f2f1e'; c.fill(); },
    reeds(c, k, t) { for (let i = 0; i < 6; i++) { const w = Math.sin(t * 1.8 + i) * 1.5, x = -10 + i * 3.4; c.strokeStyle = '#4c6348'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x, -8); c.lineTo(x * 1.5 + w, -21 - (i % 2) * 5); c.stroke(); A.round(c, x * 1.5 + w - 1.8, -29 - (i % 2) * 5, 3.6, 9, 1.8); A.outlined(c, '#8a6238', 1); } c.beginPath(); c.moveTo(-10, 8); c.quadraticCurveTo(-15, -10, 0, -12.6); c.quadraticCurveTo(9, -12, 9.4, -5); c.quadraticCurveTo(-2, -6, -5, 9); c.closePath(); A.outlined(c, '#5f7a58'); c.beginPath(); c.moveTo(2, 7); c.quadraticCurveTo(12, 8, 7, 20); c.quadraticCurveTo(1, 17, -2, 8); c.closePath(); A.outlined(c, '#5f7a58'); },
    fancrest(c, k, t) { for (let i = 0; i < 6; i++) { const a = -2.9 + i * .3, s = Math.sin(t * 2) * .02 * i; c.beginPath(); c.moveTo(-3, -6); c.arc(-3, -6, 24, a + s, a + .28 + s); c.closePath(); A.outlined(c, i % 2 ? '#c4414a' : '#f0c98a', 1.1); } A.disc(c, -3, -6, 5); A.outlined(c, '#e0b45c'); },
    veil(c, k, t) { const w = Math.sin(t * 2) * 2; c.beginPath(); c.moveTo(-12, 22 + w); c.bezierCurveTo(-20, -6, -10, -20, 2, -20); c.bezierCurveTo(14, -18, 12, 0, 13, 13 - w); c.quadraticCurveTo(4, 9, 0, 18); c.closePath(); A.outlined(c, '#14162a'); c.fillStyle = '#dfe4ff'; for (let i = 0; i < 6; i++) { A.disc(c, -7 + (i * 7) % 15, -12 + (i * 5) % 22, .8); c.fill(); } A.poly(c, [3, -3, 10, -3.6, 6.5, 0]); c.fillStyle = '#c9d2ff'; c.fill(); },
    goldmask(c) { c.beginPath(); c.moveTo(-9, -8); c.quadraticCurveTo(-8, -17, 2, -16); c.quadraticCurveTo(12, -15, 11.6, -3); c.lineTo(13.4, 2); c.lineTo(10.6, 3.4); c.quadraticCurveTo(10, 13, 2, 13); c.quadraticCurveTo(-8, 9, -9, -8); c.closePath(); A.outlined(c, '#e7bd55'); c.fillStyle = '#1c1210'; A.poly(c, [2.6, -3, 9, -4, 8, -.6, 4, 0]); c.fill(); c.fillRect(5.4, 6, 5, 1.8); c.strokeStyle = '#fff0b8'; c.lineWidth = 1.2; c.beginPath(); c.arc(1, -4, 9.6, 3.4, 4.7); c.stroke(); for (let i = 0; i < 5; i++) { const a = -2.7 + i * .5; A.poly(c, [Math.cos(a - .14) * 13 + 1, Math.sin(a - .14) * 13 - 3, Math.cos(a) * 21 + 1, Math.sin(a) * 21 - 3, Math.cos(a + .14) * 13 + 1, Math.sin(a + .14) * 13 - 3]); A.outlined(c, '#d19a35', 1); } },
    stormcrown(c, k, t) { c.fillStyle = 'rgba(210,235,245,.85)'; for (let i = 0; i < 5; i++) { A.disc(c, -11 + i * 5, -12 - Math.sin(i * .9 + .3) * 4 + Math.sin(t * 2 + i) * .8, 5); c.fill(); } c.strokeStyle = '#fff6b0'; c.lineWidth = 1.6; const f = Math.floor(t * 9) % 4; c.beginPath(); c.moveTo(-8 + f * 4, -17); c.lineTo(-11 + f * 4, -23); c.lineTo(-7 + f * 4, -24); c.lineTo(-10 + f * 4, -31); c.stroke(); HEADS.glass(c); },
    consul(c) { HEADS.laurel(c); c.strokeStyle = '#b8b2a4'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(2, 10); c.quadraticCurveTo(7, 13, 9, 7); c.stroke(); c.beginPath(); c.moveTo(-3, 5); c.quadraticCurveTo(0, 16, 8, 13); c.quadraticCurveTo(11, 9, 8.6, 6.4); c.quadraticCurveTo(3, 9, 0, 3); c.closePath(); A.outlined(c, '#d5cfc0'); },
    embercrown(c, k, t) { for (let i = 0; i < 5; i++) A.flame(c, -10 + i * 4.6, -15 - Math.sin(i * .8) * 4, 5.4 + Math.sin(t * 7 + i * 2) * 1.1, i % 2 ? '#e8602c' : '#ff9a42', '#ffe39a'); c.beginPath(); c.moveTo(-10.4, -2); c.lineTo(-13, -14); c.lineTo(-7, -9); c.lineTo(-4, -17); c.lineTo(0, -10); c.lineTo(5, -17); c.lineTo(6, -9); c.lineTo(12, -12); c.lineTo(9.6, -3.6); c.quadraticCurveTo(0, -7, -10.4, -2); c.closePath(); A.outlined(c, '#332a30'); }
  };
  function round2(c, x, y, w, h, col) { A.round(c, x, y, w, h, 1.6); A.outlined(c, col); }
  function gearShape(c) { c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; c.lineTo(Math.cos(a - .24) * .74, Math.sin(a - .24) * .74); c.lineTo(Math.cos(a - .15) * 1, Math.sin(a - .15) * 1); c.lineTo(Math.cos(a + .15) * 1, Math.sin(a + .15) * 1); c.lineTo(Math.cos(a + .24) * .74, Math.sin(a + .24) * .74); } c.closePath(); }

  const HIDES_HAIR = { strap: 1, ironcap: 1, ward: 1, closed: 1, hood: 1, cowl: 1, leafhood: 1, bell: 1, veil: 1, goldmask: 1, reeds: 1, crescent: 1, pot: 1 };
  const PLAYER_HEADS = [null, null, null, 'ironcap', 'bronze', 'moon', 'ward', 'circlet', 'glass', 'laurel'];

  function shield(c, look, flash) {
    const big = look.big ? 1.25 : 1, s = SUITS[look.armor];
    c.save();
    c.scale(.82 * big, 1.06 * big);
    A.disc(c, 0, 0, 14.5); A.outlined(c, look.armor > 2 ? s.main : '#8b6340', 2);
    A.disc(c, 0, 0, 11.4); c.fillStyle = look.color; c.fill(); c.lineWidth = 1; c.strokeStyle = INK; c.stroke();
    if (look.emblem) A.emblem(c, look.emblem, 0, 0, 7.6, '#f3e3b8');
    else { A.disc(c, 0, 0, 3.6); A.outlined(c, '#e0bd74', 1.2); }
    c.strokeStyle = 'rgba(255,248,220,.5)'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 12.6, 3.5, 4.8); c.stroke();
    if (flash > 0) { A.disc(c, 0, 0, 16); c.fillStyle = 'rgba(255,250,225,' + flash * .75 + ')'; c.fill(); }
    c.restore();
  }

  const joints = { hand: { x: 0, y: 0 }, off: { x: 0, y: 0 }, chest: { x: 0, y: 0 }, head: { x: 0, y: 0 } };

  /*
   * look  { skin, hair, color, weapon, armor, head, cape, build, shield, bow, staff, robe, emblem, big, champ }
   * fx    { t, pull (bow draw 0..1), item: 'bow'|'flask'|null, flash, white, dropped, blink, glow }
   * Returns joint positions in fighter space, for effects.
   */
  function draw(c, look, p, fx) {
    const t = fx.t || 0, w = look.build || 1, s = SUITS[look.armor];
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    if (p.rot) { c.translate(0, -5 * Math.sin(-p.rot)); c.rotate(p.rot); }

    const hipX = p.hx, hipY = -46 + p.hy;
    const sn = Math.sin(p.lean), cs = Math.cos(p.lean);
    const at = (x, y) => ({ x: hipX + x * cs - y * sn, y: hipY + x * sn + y * cs });
    const nearSh = at(-3 * w, -26), farSh = at(5 * w, -26), neck = at(1, -33);
    const legCol = look.armor > 3 ? A.mix(s.main, look.skin, .15) : look.skin;
    const line = () => { c.strokeStyle = INK; c.lineWidth = 1.6; };

    // cape, behind everything
    if (look.cape) {
      const b = at(-9 * w, -28), sway = Math.sin(t * 2.2) * 4 - (p.lean * 24), e = -10 + p.hy;
      c.beginPath();
      c.moveTo(b.x + 9, b.y - 3);
      c.quadraticCurveTo(b.x - 7, b.y + 16, b.x - 15 + sway, e);
      c.quadraticCurveTo(b.x - 6 + sway * .6, e + 5, b.x + 2 + sway * .3, e - 1);
      c.quadraticCurveTo(b.x + 7, e + 3, b.x + 13, e - 4);
      c.lineTo(b.x + 15, b.y + 8);
      c.closePath();
      A.outlined(c, look.cape, 1.8);
      c.strokeStyle = A.dark(look.cape, .35); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(b.x, b.y + 8); c.quadraticCurveTo(b.x - 3, b.y + 24, b.x - 6 + sway * .6, e - 2); c.stroke();
    }

    const leg = (hx, fx1, fy1, shade) => {
      const k = knee(hx, hipY, hipX * .3 + fx1, fy1 - 4, 22.5, 22.5, -1);
      if (look.robe && !p.rot) { line(); A.round(c, k.ex - 5, k.ey - .5, 13, 5, 2.2); c.fillStyle = '#5a4030'; c.fill(); c.stroke(); return; }
      line();
      limb(c, hx, hipY, k.x, k.y, 6 * w, 4.7 * w, A.dark(look.skin, shade));
      line();
      limb(c, k.x, k.y, k.ex, k.ey, 4.6 * w, 3.2, A.dark(look.armor > 1 ? s.main : legCol, shade));
      if (look.armor > 1) { A.disc(c, k.x + .5, k.y, 3.6); A.outlined(c, A.dark(s.trim, shade), 1.2); }
      line();
      A.round(c, k.ex - 5, k.ey - .5, 13, 5, 2.2); c.fillStyle = A.dark(look.armor > 3 ? s.main : '#6d4b35', shade); c.fill(); c.stroke();
    };
    leg(hipX + 3, p.bx, p.by, .28);

    // far arm, then what it holds
    const ft = { x: farSh.x + p.off, y: farSh.y + p.offY };
    const fe = knee(farSh.x, farSh.y, ft.x, ft.y, 16, 16, 1);
    line(); limb(c, farSh.x, farSh.y, fe.x, fe.y, 4.6 * w, 3.7, A.dark(look.armor > 0 ? s.main : look.skin, .28));
    line(); limb(c, fe.x, fe.y, fe.ex, fe.ey, 3.7, 3, A.dark(look.skin, .24));

    leg(hipX - 3, p.ax, p.ay, 0);

    // kilt or robe
    const sw = Math.sin(t * 2) * .8;
    if (look.robe) {
      c.beginPath(); c.moveTo(hipX - 9 * w, hipY - 3); c.quadraticCurveTo(hipX - 14, hipY + 20, p.ax - 6 + sw, -5); c.quadraticCurveTo((p.ax + p.bx) / 2, 0, p.bx + 5 + sw, -5); c.quadraticCurveTo(hipX + 16, hipY + 18, hipX + 8 * w, hipY - 3); c.closePath();
      A.outlined(c, A.dark(look.color, .2), 1.8);
      c.strokeStyle = A.dark(look.color, .5); c.lineWidth = 1.2; c.beginPath(); c.moveTo(hipX - 2, hipY + 4); c.lineTo((p.ax + p.bx) / 2 - 3, -5); c.moveTo(hipX + 4, hipY + 4); c.lineTo(p.bx - 1, -6); c.stroke();
      c.strokeStyle = '#d2aa62'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(p.ax - 6 + sw, -7); c.quadraticCurveTo((p.ax + p.bx) / 2, -2, p.bx + 5 + sw, -7); c.stroke();
    } else {
      const kick = (p.ax + p.bx) * .12;
      c.beginPath(); c.moveTo(hipX - 9 * w, hipY - 4); c.lineTo(hipX - 12.5 * w + kick + sw, hipY + 15); c.lineTo(hipX - 6 * w + kick, hipY + 17.5); c.lineTo(hipX + kick + sw, hipY + 16); c.lineTo(hipX + 6.5 * w + kick, hipY + 17.5); c.lineTo(hipX + 12.5 * w + kick + sw, hipY + 14.5); c.lineTo(hipX + 8.5 * w, hipY - 4); c.closePath();
      A.outlined(c, look.color, 1.7);
      c.strokeStyle = A.dark(look.color, .35); c.lineWidth = 1.1; c.beginPath();
      for (let i = -1; i < 3; i++) { c.moveTo(hipX - 3 + i * 4.6, hipY + 1); c.lineTo(hipX - 4 + i * 6 + kick, hipY + 15); }
      c.stroke();
    }

    // torso and belt, in the torso's own frame
    c.save();
    c.translate(hipX, hipY);
    c.rotate(p.lean);
    suit(c, look, w);
    A.round(c, -9.4 * w, -4.4, 18.6 * w, 5.4, 1.6); A.outlined(c, look.armor > 6 ? s.trim : '#8a6234', 1.3);
    A.disc(c, 2.4, -1.7, 2.8); A.outlined(c, '#e6c47a', 1);
    c.restore();

    // head
    c.save();
    c.translate(neck.x, neck.y);
    c.rotate(p.lean * .45 + p.head);
    line(); A.round(c, -4, -3, 8.4, 8, 3); c.fillStyle = A.dark(look.skin, .18); c.fill(); c.stroke();
    c.translate(1, -11.5);
    c.scale(1.04, 1.04);
    face(c, look, fx.blink);
    const head = look.head;
    if (!HIDES_HAIR[head]) hair(c, look, t);
    if (head && HEADS[head]) HEADS[head](c, look, t);
    c.restore();
    joints.head.x = neck.x; joints.head.y = neck.y - 12;

    // off hand item in front of the body
    const aimed = fx.item === 'bow';
    if (aimed) {
      c.save(); c.translate(fe.ex, fe.ey); A.bow(c, fx.pull || 0, (fx.pull || 0) > .05); c.restore();
    } else if (fx.item === 'flask') {
      c.save(); c.translate(fe.ex, fe.ey); c.rotate(-1.9);
      A.round(c, -3.4, -10, 6.8, 11, 3); A.outlined(c, '#7fb08a', 1.4); c.fillStyle = '#d9c39a'; c.fillRect(-1.8, -14, 3.6, 4.4);
      c.restore();
    } else if (look.shield && !fx.dropped) {
      c.save(); c.translate(fe.ex + 1, fe.ey); shield(c, look, fx.flash || 0); c.restore();
    } else if (look.bow && !fx.dropped) {
      c.save(); c.translate(fe.ex, fe.ey); c.rotate(.35); A.bow(c, 0, false); c.restore();
    }
    if (fx.glow > 0) {
      const g = c.createRadialGradient(fe.ex + 4, fe.ey, 0, fe.ex + 4, fe.ey, 22);
      g.addColorStop(0, 'rgba(255,225,150,' + .95 * fx.glow + ')'); g.addColorStop(.35, 'rgba(255,140,60,' + .6 * fx.glow + ')'); g.addColorStop(1, 'rgba(255,90,40,0)');
      c.fillStyle = g; c.fillRect(fe.ex - 20, fe.ey - 24, 48, 48);
    }

    // near arm and weapon
    const nt = { x: nearSh.x + p.hand, y: nearSh.y + p.handY };
    const ne = knee(nearSh.x, nearSh.y, nt.x, nt.y, 16.5, 16.5, 1);
    if (!aimed && !fx.dropped) {
      c.save(); c.translate(ne.ex, ne.ey); c.rotate(p.wa);
      if (look.staff) A.staff(c, look.staff, t);
      else if (!look.bow) { const k = look.weaponScale || 1; c.scale(k, k); A.WEAPON[look.weapon](c, t); }
      c.restore();
    }
    line(); limb(c, nearSh.x, nearSh.y, ne.x, ne.y, 5.2 * w, 4.1, look.armor > 0 ? A.dark(s.main, .08) : look.skin);
    line(); limb(c, ne.x, ne.y, ne.ex, ne.ey, 4.1, 3.2, look.copperArm ? '#c57b4a' : look.skin);
    if (look.armor > 0) { const mx = (ne.x + ne.ex) / 2, my = (ne.y + ne.ey) / 2; line(); limb(c, mx, my, ne.ex - (ne.ex - ne.x) * .12, ne.ey - (ne.ey - ne.y) * .12, 4.1, 3.7, s.trim); }
    A.disc(c, ne.ex, ne.ey, 3.7); A.outlined(c, look.copperArm ? '#e09a62' : look.skin, 1.4);
    if (look.armor > 1) { c.beginPath(); c.arc(nearSh.x, nearSh.y + 1, 7.4 * w, Math.PI * .95, Math.PI * 2.05); c.closePath(); A.outlined(c, look.armor > 6 ? s.trim : s.main, 1.5); if (look.armor > 4) { c.strokeStyle = s.trim; c.lineWidth = 1.3; c.beginPath(); c.arc(nearSh.x, nearSh.y + 1, 5, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); } }

    c.restore();
    joints.hand.x = ne.ex; joints.hand.y = ne.ey;
    joints.off.x = fe.ex; joints.off.y = fe.ey;
    joints.chest.x = hipX + 2; joints.chest.y = hipY - 16;
    return joints;
  }

  /* ---------- who wears what ---------- */

  function playerLook(g, D) {
    return { skin: D.SKINS[g.skin], hair: g.hair, color: D.COLORS[g.color].hex, weapon: g.weapon, armor: g.armor,
      head: PLAYER_HEADS[g.armor], shield: true, build: 1, cape: g.armor > 6 ? A.dark(D.COLORS[g.color].hex, .25) : null };
  }

  function foeLook(foe, D) {
    const crown = D.CROWNS[foe.stage];
    if (foe.champ) {
      const k = crown.champ;
      return { skin: D.SKINS[k.skin], hair: (foe.stage + 1) % 3, color: crown.color, weapon: k.weapon, armor: k.armor, head: k.head,
        cape: k.cape, build: k.build, champ: true, emblem: crown.emblem, big: foe.style === 'guard',
        shield: foe.style === 'guard', bow: foe.style === 'ranged', staff: foe.style === 'mage' ? emberColor(foe.stage) : null,
        robe: foe.style === 'mage', weaponScale: foe.style === 'heavy' ? 1.25 : 1, copperArm: k.head === 'goggles' };
    }
    const tier = Math.min(9, Math.floor((foe.stage + 1) / 2)), n = foe.stage * 3 + foe.bout;
    return { skin: D.SKINS[(n + 1) % 3], hair: n % 3, color: A.mix(crown.color, '#5a4a48', foe.bout * .16), armor: foe.style === 'mage' || foe.style === 'nimble' ? Math.max(0, Math.min(7, tier - 1)) : Math.min(8, tier),
      weapon: foe.style === 'heavy' ? (foe.stage < 9 ? 3 : 6) : foe.style === 'nimble' ? (foe.stage < 6 ? 1 : foe.stage < 13 ? 2 : 7) : Math.min(8, tier),
      head: { guard: 'closed', nimble: 'scarf', ranged: 'hood', heavy: 'strap', mage: 'cowl' }[foe.style],
      build: { guard: 1.05, nimble: .93, ranged: .97, heavy: 1.16, mage: .96 }[foe.style],
      shield: foe.style === 'guard', big: foe.style === 'guard', bow: foe.style === 'ranged', robe: foe.style === 'mage',
      staff: foe.style === 'mage' ? emberColor(foe.stage) : null };
  }
  const emberColor = stage => ({ 4: '#a99be8', 8: '#c9d0ff', 11: '#c07ad8', 17: '#8fdcff' }[stage] || '#ff9a4a');

  // Smithy pictures: the torso and helm of each suit on a stand-in.
  const armorUrl = (tier, skin, color) => A.toUrl('a' + tier + skin + color, 168, (c, s) => {
    c.scale(s / 62, s / 62);
    c.translate(27, 93);
    draw(c, { skin, hair: 0, color, weapon: 0, armor: tier, head: PLAYER_HEADS[tier], shield: false, build: 1, bow: true }, POSES.stand, { t: 1, dropped: true });
  });

  return { POSES, blend, draw, playerLook, foeLook, emberColor, armorUrl, SUITS };
})(ALArt);
