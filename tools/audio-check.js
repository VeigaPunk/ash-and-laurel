#!/usr/bin/env node
'use strict';
/*
 * Renders each theme and effect through an OfflineAudioContext in Chromium and
 * prints peak and RMS levels, so silence and clipping are caught without ears.
 */
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.join(__dirname, 'sheet.html'));
  await page.addScriptTag({ path: path.join(__dirname, '../app/src/main/assets/www/js/audio.js') });
  const rows = await page.evaluate(async () => {
    const out = [];
    const level = b => { let peak = 0, sum = 0; const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; sum += v * v; } return [peak, Math.sqrt(sum / d.length)]; };
    for (const name of Object.keys(ALAudio.THEMES)) {
      const ctx = new OfflineAudioContext(1, 44100 * 24, 44100), e = ALAudio.createEngine(ctx); e.music.gain.value = .34;
      let t = .05, n = 0; while (t < 23) t += e.step(name, n++, t, 0, 0);
      out.push(['theme ' + name].concat(level(await ctx.startRendering())));
    }
    const probe = ALAudio.createEngine(new OfflineAudioContext(1, 100, 44100));
    for (const name of Object.keys(probe.FX)) {
      const ctx = new OfflineAudioContext(1, 44100 * 3, 44100), e = ALAudio.createEngine(ctx); e.sfx.gain.value = 1.47; e.FX[name]();
      out.push(['fx ' + name].concat(level(await ctx.startRendering())));
    }
    return out;
  });
  let bad = 0;
  rows.forEach(r => { const flag = r[1] < .01 || r[1] > .99 || !isFinite(r[1]) ? (bad++, '  <-- check') : ''; console.log(r[0].padEnd(18), 'peak', r[1].toFixed(3), 'rms', r[2].toFixed(4) + flag); });
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
