'use strict';
/*
 * art.js: shared drawing helpers, crown emblems and weapons.
 * Everything is drawn from paths; there are no image files in the game.
 */
const ALArt = (function () {
  const INK = '#2a2026';
  const TAU = Math.PI * 2;

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  const mixCache = {};
  function mix(a, b, t) {
    const key = a + b + t;
    if (mixCache[key]) return mixCache[key];
    const x = rgb(a), y = rgb(b);
    const out = '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
    mixCache[key] = out;
    return out;
  }
  const dark = (c, t) => mix(c, '#1a1420', t);
  const light = (c, t) => mix(c, '#fff4d8', t);
  function alpha(hex, a) {
    const c = rgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }

  // CanvasRenderingContext2D.roundRect is too new for older WebViews.
  function round(c, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function poly(c, pts) {
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[0], pts[1]);
    c.closePath();
  }
  function disc(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }

  // Deterministic scatter, so scenery is identical every time it is drawn.
  function scatter(seed) {
    let s = seed * 9301 + 49297;
    return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  }

  function laurel(c, x, y, r, color, open) {
    // Two boughs of paired leaves meeting at the bottom.
    c.save();
    c.translate(x, y);
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineWidth = r * .07;
    const gap = open || .42;
    for (let side = -1; side <= 1; side += 2) {
      c.beginPath();
      c.arc(0, 0, r, Math.PI / 2, Math.PI / 2 - side * (Math.PI - gap), side > 0);
      c.stroke();
      for (let i = 0; i < 7; i++) {
        const a = Math.PI / 2 - side * (.32 + i * (Math.PI - gap - .3) / 6.4);
        for (let k = -1; k <= 1; k += 2) {
          c.save();
          c.translate(Math.cos(a) * r, Math.sin(a) * r);
          c.rotate(a - side * (Math.PI / 2 + k * .55));
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(r * .16, -r * .13, r * .36, 0);
          c.quadraticCurveTo(r * .16, r * .13, 0, 0);
          c.fill();
          c.restore();
        }
      }
    }
    c.restore();
  }

  function flame(c, x, y, s, outer, inner) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = outer;
    c.beginPath();
    c.moveTo(0, 1);
    c.bezierCurveTo(-.9, .95, -.85, .1, -.35, -.3);
    c.bezierCurveTo(-.3, 0, -.1, .02, -.08, -.18);
    c.bezierCurveTo(-.05, -.6, .05, -.85, .3, -1.1);
    c.bezierCurveTo(.25, -.6, .85, -.2, .72, .4);
    c.bezierCurveTo(.66, .8, .4, 1, 0, 1);
    c.fill();
    if (inner) {
      c.fillStyle = inner;
      c.beginPath();
      c.moveTo(.02, .92);
      c.bezierCurveTo(-.45, .85, -.4, .4, -.08, .12);
      c.bezierCurveTo(0, .35, .16, .2, .16, 0);
      c.bezierCurveTo(.5, .4, .45, .88, .02, .92);
      c.fill();
    }
    c.restore();
  }

  // Emblems are drawn inside a unit circle.
  const EMBLEMS = {
    cup(c) { poly(c, [-.6, -.7, .6, -.7, .42, .1, .14, .3, .14, .6, .45, .78, -.45, .78, -.14, .6, -.14, .3, -.42, .1]); c.fill(); c.beginPath(); c.arc(-.62, -.32, .26, 1.2, 4.6); c.arc(.62, -.32, .26, -1.4, 1.9); c.stroke(); },
    wave(c) { for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-.85, -.45 + i * .45); c.bezierCurveTo(-.45, -.85 + i * .45, -.3, -.1 + i * .45, 0, -.45 + i * .45); c.bezierCurveTo(.3, -.8 + i * .45, .45, -.1 + i * .45, .85, -.45 + i * .45); c.stroke(); } },
    wreath(c, col) { laurel(c, 0, .02, .66, col, .5); },
    leaf(c) { c.beginPath(); c.moveTo(-.7, .75); c.quadraticCurveTo(-.75, -.6, .75, -.78); c.quadraticCurveTo(.7, .65, -.5, .55); c.closePath(); c.fill(); },
    prism(c) { poly(c, [0, -.85, .8, .6, -.8, .6]); c.stroke(); poly(c, [0, -.45, .4, .35, -.1, .35]); c.fill(); },
    bell(c) { c.beginPath(); c.moveTo(-.7, .45); c.quadraticCurveTo(-.42, .2, -.42, -.25); c.quadraticCurveTo(-.4, -.75, 0, -.78); c.quadraticCurveTo(.4, -.75, .42, -.25); c.quadraticCurveTo(.42, .2, .7, .45); c.closePath(); c.fill(); disc(c, 0, .68, .17); c.fill(); },
    flower(c) { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.beginPath(); c.ellipse(Math.cos(a) * .48, Math.sin(a) * .48, .34, .19, a, 0, TAU); c.fill(); } disc(c, 0, 0, .13); c.fill(); },
    flame(c, col) { flame(c, 0, .05, .85, col); },
    moon(c) { c.beginPath(); c.arc(0, 0, .8, .7, 5.1); c.arc(.32, -.1, .6, 4.55, 1.35, true); c.closePath(); c.fill(); },
    gate(c) { c.beginPath(); c.moveTo(-.75, .75); c.lineTo(-.75, -.15); c.arc(0, -.05, .75, Math.PI, 0); c.lineTo(.75, .75); c.lineTo(.4, .75); c.lineTo(.4, 0); c.arc(0, 0, .4, 0, Math.PI, true); c.lineTo(-.4, .75); c.closePath(); c.fill(); },
    feather(c) { c.beginPath(); c.moveTo(-.65, .85); c.quadraticCurveTo(-.65, -.45, .7, -.85); c.quadraticCurveTo(.6, .3, -.35, .4); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-.65, .85); c.lineTo(-.4, .45); c.stroke(); },
    thistle(c) { c.beginPath(); c.arc(0, .15, .38, 0, TAU); c.fill(); for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * .13, 0); c.lineTo(i * .3, -.82 + Math.abs(i) * .08); c.stroke(); } c.beginPath(); c.moveTo(0, .5); c.lineTo(0, .9); c.stroke(); },
    gear(c) { c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? .82 : .58, w = .13; c.lineTo(Math.cos(a - w) * r, Math.sin(a - w) * r); c.lineTo(Math.cos(a + w) * r, Math.sin(a + w) * r); } c.closePath(); c.moveTo(.25, 0); c.arc(0, 0, .25, 0, TAU, true); c.fill('evenodd'); },
    reed(c) { [-.42, 0, .42].forEach((x, i) => { c.beginPath(); c.moveTo(x * .4, .85); c.lineTo(x, -.2); c.stroke(); round(c, x - .1, -.82 + (i % 2 ? 0 : .2), .2, .55, .1); c.fill(); }); },
    fan(c) { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .5; c.beginPath(); c.moveTo(0, .7); c.arc(0, .7, 1.4, a - .2, a + .2); c.closePath(); c.fill(); } },
    eclipse(c) { c.beginPath(); c.arc(0, 0, .6, 0, TAU); c.stroke(); disc(c, .05, .05, .44); c.fill(); },
    mask(c) { c.beginPath(); c.moveTo(-.62, -.7); c.quadraticCurveTo(0, -.95, .62, -.7); c.quadraticCurveTo(.7, .3, 0, .88); c.quadraticCurveTo(-.7, .3, -.62, -.7); c.moveTo(-.42, -.2); c.quadraticCurveTo(-.25, -.4, -.08, -.15); c.closePath(); c.moveTo(.42, -.2); c.quadraticCurveTo(.25, -.4, .08, -.15); c.closePath(); c.fill('evenodd'); },
    bolt(c) { poly(c, [.2, -.9, -.55, .12, -.08, .12, -.25, .9, .58, -.2, .1, -.2]); c.fill(); },
    pillar(c) { c.fillRect(-.6, -.8, 1.2, .2); c.fillRect(-.6, .6, 1.2, .2); [-.4, -.1, .2].forEach(x => c.fillRect(x, -.52, .2, 1.04)); },
    ember(c, col) { flame(c, 0, .18, .5, col); laurel(c, 0, 0, .74, col, .8); }
  };
  function emblem(c, name, x, y, s, color) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = .16;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    (EMBLEMS[name] || EMBLEMS.wreath)(c, color);
    c.restore();
  }

  /* ---------- weapons: grip at 0,0, blade along +x ---------- */

  function outlined(c, fill, w) {
    c.lineWidth = w || 1.6;
    c.strokeStyle = INK;
    c.lineJoin = 'round';
    c.stroke();
    c.fillStyle = fill;
    c.fill();
  }
  function hilt(c, guardColor, gripColor, span) {
    round(c, -8, -1.7, 11, 3.4, 1.4); outlined(c, gripColor);
    round(c, 2.4, -span / 2, 3.2, span, 1.4); outlined(c, guardColor);
    disc(c, -8.4, 0, 2.3); outlined(c, guardColor);
  }

  const WEAPON = [
    c => { // Training blade: ash wood with a wrapped grip
      poly(c, [4, -2.6, 36, -2.8, 41, 0, 36, 2.8, 4, 2.6]); outlined(c, '#c79a62');
      c.strokeStyle = '#a57a48'; c.lineWidth = .8; c.beginPath(); c.moveTo(8, .6); c.lineTo(33, .2); c.stroke();
      hilt(c, '#8d6238', '#e0cfa6', 10);
    },
    c => { // Copper falchion: broad, clipped tip
      c.beginPath(); c.moveTo(4, -2); c.quadraticCurveTo(22, -4, 37, -8); c.lineTo(42, -1.5); c.quadraticCurveTo(34, 5.5, 4, 3); c.closePath(); outlined(c, '#c57b4a');
      c.strokeStyle = '#f0b98a'; c.lineWidth = 1; c.beginPath(); c.moveTo(7, 2); c.quadraticCurveTo(30, 4, 40, -1); c.stroke();
      hilt(c, '#8a5530', '#5b3a2c', 11);
    },
    c => { // Hooked saber
      c.beginPath(); c.moveTo(4, -2.4); c.quadraticCurveTo(24, -3.6, 36, -10); c.quadraticCurveTo(46, -13, 44, -3); c.quadraticCurveTo(41, -6.5, 37, -4); c.quadraticCurveTo(24, 4, 4, 2.6); c.closePath(); outlined(c, '#b9bec0');
      c.strokeStyle = '#eef0ea'; c.lineWidth = .9; c.beginPath(); c.moveTo(7, 1.6); c.quadraticCurveTo(24, 2, 36, -5); c.stroke();
      hilt(c, '#b08a4c', '#40353c', 9);
    },
    c => { // Bellringer mace
      round(c, -9, -1.8, 37, 3.6, 1.6); outlined(c, '#7a563a');
      c.beginPath(); c.moveTo(24, -3); c.quadraticCurveTo(30, -4, 32, -9); c.lineTo(41, -10.5); c.quadraticCurveTo(46, 0, 41, 10.5); c.lineTo(32, 9); c.quadraticCurveTo(30, 4, 24, 3); c.closePath(); outlined(c, '#8f938f');
      c.strokeStyle = '#c9ccc2'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(39.5, -7.5); c.quadraticCurveTo(42, 0, 39.5, 7.5); c.stroke();
      disc(c, 45, 0, 2.6); outlined(c, '#b99a55');
    },
    c => { // Sun bronze spear
      round(c, -26, -1.5, 66, 3, 1.4); outlined(c, '#8b6340');
      poly(c, [38, -2.4, 43, -5.6, 57, 0, 43, 5.6, 38, 2.4]); outlined(c, '#d8a94f');
      c.strokeStyle = '#fbe3a4'; c.lineWidth = 1; c.beginPath(); c.moveTo(42, 0); c.lineTo(53, 0); c.stroke();
      c.fillStyle = '#b55743'; poly(c, [36, -2, 30, -7, 32, 0, 30, 7, 36, 2]); c.fill();
    },
    c => { // Moonsteel cleaver
      c.beginPath(); c.moveTo(5, -3); c.lineTo(9, -8.5); c.lineTo(37, -9.5); c.quadraticCurveTo(42, -2, 36, 5); c.lineTo(6, 3); c.closePath(); outlined(c, '#aebfcb');
      c.fillStyle = '#e4eef0'; c.beginPath(); c.moveTo(7, 2.4); c.lineTo(36, 4); c.quadraticCurveTo(39, .5, 39.6, -2); c.lineTo(8, -.4); c.closePath(); c.fill();
      c.fillStyle = INK; c.beginPath(); c.arc(31, -5, 2, 0, TAU); c.fill();
      hilt(c, '#6d7f8e', '#39404f', 9);
    },
    c => { // Harbor greatsword
      poly(c, [5, -4, 48, -4.6, 55, 0, 48, 4.6, 5, 4]); outlined(c, '#7f9ba1');
      c.fillStyle = '#5a747c'; c.fillRect(9, -1.1, 34, 2.2);
      c.strokeStyle = '#d4e2de'; c.lineWidth = .9; c.beginPath(); c.moveTo(8, 3); c.lineTo(47, 3.4); c.stroke();
      c.beginPath(); c.arc(4, 0, 9, -1.9, 1.9); c.arc(1.5, 0, 7.4, 1.5, -1.5, true); c.closePath(); outlined(c, '#c1a263');
      round(c, -13, -1.8, 16, 3.6, 1.6); outlined(c, '#33475a'); disc(c, -13.4, 0, 2.8); outlined(c, '#c1a263');
    },
    (c, t) => { // Violet fang: a curved, humming blade
      const hum = .5 + .5 * Math.sin((t || 0) * 5);
      c.fillStyle = alpha('#c08ae0', .16 + hum * .16);
      c.beginPath(); c.ellipse(25, -4, 25, 9, -.16, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(4, -2.6); c.quadraticCurveTo(24, -2, 46, -14); c.quadraticCurveTo(36, 5, 4, 3); c.closePath(); outlined(c, '#8f5fae');
      c.strokeStyle = '#e8c5f5'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(7, 1.6); c.quadraticCurveTo(28, 1.6, 42, -10); c.stroke();
      hilt(c, '#d3b06a', '#3f2a4b', 10);
    },
    (c, t) => { // Stormglass edge: a translucent shard with a live spark
      poly(c, [5, -3, 20, -6.4, 27, -4, 44, -6, 52, 1, 37, 4.4, 26, 3, 14, 5, 5, 3]);
      c.globalAlpha *= .92; outlined(c, '#8fcbdc'); c.globalAlpha /= .92;
      c.fillStyle = 'rgba(235,252,255,.65)'; poly(c, [8, -1, 21, -4, 40, -3, 26, -1]); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.beginPath(); c.moveTo(6, 0);
      const f = Math.floor((t || 0) * 14);
      for (let i = 1; i < 6; i++) c.lineTo(6 + i * 7.6, ((f * 7 + i * 13) % 7 - 3));
      c.stroke();
      hilt(c, '#4f7f95', '#26343f', 11);
    },
    (c, t) => { // Ashen sovereign: black iron with fire in the cracks
      const heat = .6 + .4 * Math.sin((t || 0) * 3.2);
      c.fillStyle = alpha('#ff9a4a', .1 + heat * .13);
      c.beginPath(); c.ellipse(29, 0, 29, 9.5, 0, 0, TAU); c.fill();
      poly(c, [5, -4, 18, -5, 22, -7.5, 27, -5, 46, -5, 56, 0, 46, 5, 27, 5, 22, 7.5, 18, 5, 5, 4]); outlined(c, '#3f343a');
      c.strokeStyle = mix('#d0502a', '#ffd98a', heat); c.lineWidth = 1.7; c.beginPath(); c.moveTo(7, 0); c.lineTo(17, 1.4); c.lineTo(24, -1.6); c.lineTo(35, 1.2); c.lineTo(50, 0); c.stroke();
      c.lineWidth = .9; c.beginPath(); c.moveTo(24, -1.6); c.lineTo(28, -4); c.moveTo(35, 1.2); c.lineTo(38, 4); c.stroke();
      hilt(c, '#d9ae5a', '#57221c', 15);
      disc(c, 4, 0, 2.2); c.fillStyle = '#ffb75c'; c.fill();
    }
  ];
  const WEAPON_REACH = [41, 42, 45, 47, 57, 40, 55, 46, 52, 56];

  function staff(c, color, t) {
    round(c, -30, -1.5, 62, 3, 1.4); outlined(c, '#5f4736');
    c.beginPath(); c.arc(37, 0, 7, .9, TAU - .9); c.lineWidth = 3.8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#b99a55'; c.stroke();
    const p = 1 + .12 * Math.sin((t || 0) * 6);
    c.fillStyle = alpha(color, .3); disc(c, 37, 0, 8 * p); c.fill();
    c.fillStyle = light(color, .5); disc(c, 37, 0, 3.6 * p); c.fill();
  }

  // Bow held at the grip; pull 0..1 draws the string back along -x.
  function bow(c, pull, withArrow) {
    c.lineCap = 'round';
    const bend = 5 + pull * 4;
    const limb = () => { c.beginPath(); c.moveTo(-bend, -25); c.quadraticCurveTo(7, -14, 1, 0); c.quadraticCurveTo(7, 14, -bend, 25); };
    limb(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    limb(); c.lineWidth = 2.8; c.strokeStyle = '#a06a3c'; c.stroke();
    c.lineWidth = .9; c.strokeStyle = '#efe3c4';
    c.beginPath(); c.moveTo(-bend, -25); c.lineTo(-bend - pull * 17, 0); c.lineTo(-bend, 25); c.stroke();
    if (withArrow) { c.save(); c.translate(-bend - pull * 17, 0); arrow(c); c.restore(); }
  }
  function arrow(c) { // tail at 0,0 pointing +x
    c.lineWidth = 3.2; c.strokeStyle = INK; c.beginPath(); c.moveTo(0, 0); c.lineTo(29, 0); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = '#d8b981'; c.stroke();
    poly(c, [28, -3.2, 36, 0, 28, 3.2]); outlined(c, '#d7dcd6', 1.2);
    c.fillStyle = '#efe3c4'; poly(c, [-1, -3.4, 7, -.6, 7, .6, -1, 3.4, 2, 0]); c.fill();
  }

  const urls = {};
  function toUrl(key, size, draw) {
    if (!urls[key]) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = size;
      draw(cv.getContext('2d'), size);
      urls[key] = cv.toDataURL();
    }
    return urls[key];
  }
  const emblemUrl = (name, color) => toUrl('e' + name + color, 96, (c, s) => emblem(c, name, s / 2, s / 2, s * .44, color));
  const weaponUrl = tier => toUrl('w' + tier, 168, (c, s) => {
    // Fit the whole weapon, pommel to tip, across the diagonal.
    const tail = tier === 4 ? 27 : tier === 6 ? 17 : 11, long = tail + WEAPON_REACH[tier] + 5, k = s * 1.24 / long;
    c.translate(s * .06 + tail * k * .71, s * .94 - tail * k * .71);
    c.scale(k, k);
    c.rotate(-Math.PI / 4 - .06);
    WEAPON[tier](c, .4);
  });

  return { INK, TAU, mix, dark, light, alpha, round, poly, disc, scatter, laurel, flame, emblem, outlined, WEAPON, WEAPON_REACH, staff, bow, arrow, toUrl, emblemUrl, weaponUrl };
})();
