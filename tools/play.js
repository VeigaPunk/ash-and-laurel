#!/usr/bin/env node
'use strict';
/*
 * Plays the real game in Chromium with touch, at several screen sizes, from
 * file:// (the closest thing to the WebView). Fails on any console error,
 * uncaught exception, sideways scroll, clipped text, off-screen control or
 * touch target under 48 px. Screenshots go to ../ash-and-laurel-shots.
 *   node tools/play.js [--only=360x640] [--shots=dir]
 */
const path = require('path'), fs = require('fs'), assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const L = require('../app/src/main/assets/www/js/logic.js');
const opt = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const OUT = opt('shots', path.join(__dirname, '../../ash-and-laurel-shots'));
const PAGE = 'file://' + path.join(__dirname, '../app/src/main/assets/www/index.html');
const SIZES = [
  { name: '360x640', w: 360, h: 640, dpr: 3 }, { name: '412x915', w: 412, h: 915, dpr: 2.625, insets: [36, 0, 24, 0] },
  { name: '800x1280', w: 800, h: 1280, dpr: 2 }, { name: '360x640-widefont', w: 360, h: 640, dpr: 2, insets: [24, 0, 16, 0], wide: true }
].filter(s => !opt('only') || s.name === opt('only'));
fs.mkdirSync(OUT, { recursive: true });
let problems = 0, shots = 0;

// A gladiator who has won `progress` bouts, spent and equipped sensibly.
function veteran(progress, extra) {
  const g = L.newGladiator({ name: 'Marlow', color: 1, skin: 1, hair: 2, seed: 42, stats: { str: 9, agi: 5, vit: 6, wis: 4 } });
  for (let i = 0; i < progress; i++) { const b = L.createBout(g, i); b.phase = 'over'; b.result = 'won'; b.turn = 7 + i % 5; b.damageTaken = 9; b.hp = 40 + i; g.records.turns += b.turn; g.records.damageDealt += b.foe.hp; g.records.hits += 6; g.records.misses++; g.records.biggestHit = Math.max(g.records.biggestHit, 30 + 2 * i); L.settle(g, b); }
  while (g.points > 0) { L.spendPoint(g, 'str'); L.spendPoint(g, 'vit'); L.spendPoint(g, 'str'); }
  for (let t = L.gearGate(g); t > 0; t--) { if (L.takeGear(g, 'W', t)) break; }
  for (let t = L.gearGate(g); t > 0; t--) { if (L.takeGear(g, 'A', t)) break; }
  return Object.assign(g, extra);
}

async function session(browser, size) {
  const context = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.dpr, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const fail = text => { problems++; console.log('  PROBLEM [' + size.name + '] ' + text); };
  page.on('console', m => { if (m.type() === 'error') fail('console: ' + m.text()); else if (m.type() === 'warning' && !/AudioContext was not allowed/.test(m.text())) fail('warning: ' + m.text()); });
  page.on('pageerror', e => fail('exception: ' + e.stack));
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) fail('network request: ' + r.url()); });
  const st = () => page.evaluate(() => AshLaurel.state());
  const boot = async () => {
    await page.goto(PAGE);
    if (size.insets) await page.evaluate(i => AshLaurel.insets(...i), size.insets);
    if (size.wide) await page.addStyleTag({ content: ':root{--serif:"DejaVu Serif",serif!important}' });
    await page.waitForTimeout(350);
  };
  const tap = async sel => { await page.locator(sel).first().tap({ timeout: 4000 }); await page.waitForTimeout(280); };

  async function check(label) {
    const found = await page.evaluate(insets => {
      const out = [], W = innerWidth, H = innerHeight, modal = !document.getElementById('overlay').hidden;
      const root = modal ? document.getElementById('overlay') : document.getElementById('screen');
      if (document.documentElement.scrollWidth > W + 1) out.push('page scrolls sideways');
      const seen = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
      const tag = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + String(el.className.baseVal === undefined ? el.className : '').split(' ').join('.') + ' "' + (el.textContent || '').trim().slice(0, 30) + '"';
      root.querySelectorAll('button,input').forEach(el => {
        if (!seen(el)) return;
        const r = el.getBoundingClientRect(), scrolls = el.closest('.scroll,.modal-scroll,.modal.small');
        if (r.left < -1 || r.right > W + 1) out.push('off screen sideways: ' + tag(el));
        if (!scrolls && (r.top < (insets ? insets[0] : 0) - 1 || r.bottom > H - (insets ? insets[2] : 0) + 1)) out.push('off screen or under a system area: ' + tag(el) + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom));
        if (r.width < 47.5 || r.height < 47.5) out.push('small target ' + Math.round(r.width) + 'x' + Math.round(r.height) + ': ' + tag(el));
      });
      root.querySelectorAll('.scroll,.modal-scroll,.modal').forEach(el => { if (el.scrollWidth > el.clientWidth + 1) out.push('scrolls sideways: ' + tag(el)); });
      root.querySelectorAll('h1,h2,h3,p,b,small,span,em,strong').forEach(el => {
        if (!seen(el) || el.closest('.log') || el.closest('.meter')) return;
        const r = el.getBoundingClientRect();
        if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && getComputedStyle(el).overflowX !== 'visible') out.push('clipped text: ' + tag(el));
        if (r.right > W + 1 || r.left < -1) out.push('text off screen: ' + tag(el));
        const btn = el.closest('button'); if (btn) { const b = btn.getBoundingClientRect(); if (r.bottom > b.bottom + 1 || r.right > b.right + 1) out.push('text spills out of its button: ' + tag(el)); }
      });
      return out;
    }, size.insets || null);
    found.forEach(f => fail(label + ': ' + f));
  }
  const shot = async (label, wait) => { if (wait) await page.waitForTimeout(wait); await check(label); await page.screenshot({ path: path.join(OUT, size.name + '-' + label + '.png') }); shots++; };

  /* Plays the open bout with real taps. style 'win' follows the tell; 'lose' swings away without a thought. */
  async function fight(style, snaps) {
    for (let i = 0; i < 900; i++) {
      const s = await st();
      if (s.mode !== 'combat') return s;
      if (s.busy || !s.bout || s.bout.phase !== 'player') { await page.waitForTimeout(40); continue; }
      const g = s.gladiator, b = s.bout, ok = k => L.legal(g, b, k);
      let k;
      if (style === 'lose') k = b.range > 1 ? 'advance' : 'quick';
      else k = b.hp < L.maxHp(g) * .4 && ok('potion') ? 'potion' : b.intent === 'heavy' && !b.open ? 'guard' : b.range > 1 ? 'advance' : ok('heavy') ? 'heavy' : b.shielded ? 'guard' : 'quick';
      if (!ok(k)) k = 'guard';
      if (snaps && snaps[b.turn]) { await shot(snaps[b.turn]); }
      await page.locator('#act-' + k).tap({ timeout: 4000 });
      await page.waitForTimeout(30);
    }
    throw new Error('bout did not end');
  }
  const quick = x => page.evaluate(v => AshLaurel.speed(v), x);

  /* ---- a new player ---- */
  await boot();
  assert.equal((await st()).mode, 'title');
  await shot('01-title');
  await tap('[data-act=help]'); await shot('02-handbook'); await tap('.modal-foot [data-act=close]');
  await tap('[data-act=settings]'); await shot('03-settings');
  assert.equal(await page.evaluate(() => document.getElementById('screen').hasAttribute('inert') && document.getElementById('screen').getAttribute('aria-hidden') === 'true'), true, 'screen behind dialog is inert and hidden');
  assert.ok(await page.evaluate(() => { const m = document.querySelector('.modal'), id = m.getAttribute('aria-labelledby'); return id && document.getElementById(id) && document.getElementById(id).textContent.indexOf('Settings') >= 0; }), 'settings dialog has an accessible name');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => document.querySelector('.modal').contains(document.activeElement)), true, 'Shift+Tab stays inside dialog');
  for (let i = 0; i < 14; i++) await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab');
  assert.equal(await page.evaluate(() => document.querySelector('.modal').contains(document.activeElement)), true, 'Tab and Shift+Tab stay trapped in dialog');
  await page.evaluate(() => document.querySelector('[data-act=help]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  assert.equal(await page.evaluate(() => document.querySelector('.modal h2').textContent), 'Settings', 'background actions are ignored while a dialog is open');
  await page.evaluate(() => document.querySelector('[data-act=help]').focus());
  assert.equal(await page.evaluate(() => document.querySelector('.modal').contains(document.activeElement)), true, 'programmatic focus behind a dialog is kept out');
  await tap('[data-act="toggle:brisk"]'); await tap('[data-act="toggle:brisk"]');
  await page.locator('[data-slide=music]').evaluate(el => { el.value = 30; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  assert.equal((await st()).modal, false, 'Escape closes settings');
  assert.equal(await page.evaluate(() => document.getElementById('screen').hasAttribute('inert') || document.getElementById('screen').getAttribute('aria-hidden') !== null), false, 'inert and aria-hidden removed after dialog');
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-act')), 'settings', 'focus returns to the button that opened settings');
  await tap('[data-act=new]');
  await tap('[data-act="color:3"]'); await tap('[data-act="hair:1"]'); await tap('[data-act="skin:1"]');
  await shot('04-create');
  await page.locator('#name').fill('Ysolde <b>');
  await page.locator('#name').press('Enter');
  await page.locator('[data-act="hair:1"]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-act')), 'hair:1', 'choosing hair keeps focus on that chip');
  await tap('[data-act="preset:blade"]');
  assert.equal(await page.locator('[data-act="draft-plus:vit"]').isDisabled(), true, 'plus disabled when no points remain');
  assert.equal(await page.locator('[data-act="draft-minus:wis"]').isDisabled(), true, 'minus disabled at the floor');
  await page.locator('[data-act="draft-minus:wis"]').evaluate(el => el.click()); // native click on a disabled button does nothing
  await tap('[data-act="draft-minus:str"]');
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-act')), 'draft-minus:str', 'stepper keeps focus across redraw');
  await tap('[data-act="draft-plus:vit"]');
  await shot('05-create-ready');
  await tap('[data-act=begin]');
  let s = await st();
  assert.equal(s.mode, 'hub'); assert.equal(s.gladiator.name, 'Ysolde b'); assert.equal(s.gladiator.stats.str, 8); assert.equal(s.gladiator.stats.vit, 7); assert.equal(s.gladiator.hair, 1);
  await shot('06-quarter', 2300);

  /* ---- first bout, at real speed for a few turns ---- */
  await tap('[data-act=fight]');
  await shot('07-first-bout', 500);
  await page.evaluate(() => AshLaurel.back()); await page.waitForTimeout(150);
  assert.equal((await st()).modal, true, 'back pauses a bout'); await shot('08-pause');
  const frozen = (await st()).bout.turn;
  await page.evaluate(() => AshLaurel.back()); await page.waitForTimeout(150);
  assert.equal((await st()).modal, false, 'back again resumes'); assert.equal((await st()).bout.turn, frozen);
  await tap('#act-advance'); await page.waitForTimeout(1500); await shot('09-lesson');
  await tap('#act-quick'); await page.waitForTimeout(20); await shot('10-exchange');
  assert.equal(await page.locator('.act:not([disabled])').count(), 0, 'action buttons are disabled while an exchange plays');
  assert.ok(await page.locator('#log p').count() <= 5, 'combat log keeps at most five entries');
  await page.evaluate(() => AshLaurel.resetTimer()); await page.waitForTimeout(1500);
  const perf = await st(); size.frame = perf.frameMs;
  await quick(5); s = await fight('win', { 3: '11-midbout' }); await quick(1);
  assert.equal(s.mode, 'result', 'bout reaches the result screen');
  assert.equal(s.gladiator.progress, 1, 'first bout is won');
  await shot('12-victory', 900);
  await page.evaluate(() => AshLaurel.back()); await page.waitForTimeout(200);
  assert.equal((await st()).mode, 'hub');

  /* ---- reload: the story is still there ---- */
  await boot(); await shot('13-title-continue');
  await tap('[data-act=continue]'); s = await st();
  assert.equal(s.gladiator.progress, 1, 'progress survives a reload');
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('ash-laurel.settings'))).music, .3, 'settings survive a reload');

  /* ---- a veteran shops, spends and loses ---- */
  // Leave the story first: the game saves itself when its page goes away.
  const leave = () => page.evaluate(() => { for (let i = 0; i < 6 && AshLaurel.state().mode !== 'title'; i++) { AshLaurel.back(); const y = document.querySelector('[data-act=yield]'); if (y) { y.click(); document.querySelector('[data-act="yield-confirm"]').click(); } } });
  const put = async g => { await leave(); await page.evaluate(t => localStorage.setItem('ash-laurel.save', t), JSON.stringify(g)); await boot(); await tap('[data-act=continue]'); };
  await put(veteran(14, { gold: 700, points: 4, potions: 2, weapon: 1, armor: 1, ownedW: [0, 1], ownedA: [0, 1] }));
  await shot('14-quarter-points', 300);
  await tap('[data-act="spend:agi"]'); s = await st();
  assert.equal(s.gladiator.points, 3, 'a point is spent');
  await tap('[data-act="go:shop"]'); await shot('15-smithy');
  await tap('[data-act=tonic]'); s = await st(); assert.equal(s.gladiator.potions, 3, 'a tonic is bought');
  await page.locator('[data-act="gear:W2"]').scrollIntoViewIfNeeded(); await tap('[data-act="gear:W2"]'); s = await st();
  assert.equal(s.gladiator.weapon, 2, 'the saber is bought and worn'); assert.ok(s.gladiator.gold < 700);
  await tap('[data-act="shop-tab:A"]'); await shot('16-smithy-armor', 400);
  const gold = s.gladiator.gold; await page.evaluate(() => document.querySelector('.shop .scroll').scrollTo(0, 0));
  const poor = page.locator('.item.poor .btn'); if (await poor.count()) { await poor.first().tap(); await page.waitForTimeout(100); assert.equal((await st()).gladiator.gold, gold, 'nothing is sold on credit'); await shot('17-too-poor', 300); }
  await tap('[data-act="go:crowns"]'); await shot('18-crowns');
  await tap('[data-act="go:records"]'); await shot('19-records');
  const four = { str: 4, agi: 4, vit: 4, wis: 4 };
  await put(veteran(14, { stats: four, weapon: 0, armor: 0, ownedW: [0], ownedA: [0], points: 0 }));
  await tap('[data-act=fight]'); await shot('20-arena-later', 600);
  await quick(5); s = await fight('lose'); await quick(1);
  assert.equal(s.mode, 'result'); assert.equal(s.gladiator.progress, 14, 'defeat never erases progress'); assert.equal(s.gladiator.records.losses, 1);
  await shot('21-defeat', 900);
  await tap('[data-act=fight]'); assert.equal((await st()).mode, 'combat', 'try again goes straight back in');
  await page.evaluate(() => { AshLaurel.pause(); AshLaurel.resume(); }); await page.waitForTimeout(200);
  assert.equal((await st()).modal, true, 'losing the foreground pauses a bout');
  await tap('[data-act=yield]'); await shot('22-yield'); await tap('[data-act="yield-confirm"]'); await page.waitForTimeout(300);
  assert.equal((await st()).mode, 'result'); await shot('23-yielded', 500);
  await tap('[data-act="go:hub"]');

  /* ---- a champion, a rematch and the title guard ---- */
  await put(veteran(35)); await tap('[data-act=fight]');
  assert.equal((await st()).mode, 'champion'); await shot('24-champion', 700);
  await page.evaluate(() => AshLaurel.back()); await page.waitForTimeout(200); assert.equal((await st()).mode, 'hub', 'back from the card returns to the quarter');
  await tap('[data-act=fight]'); await tap('[data-act=face]'); await shot('25-champion-bout', 700);
  await tap('#act-magic'); await page.waitForTimeout(280); await shot('26-ember');
  await page.waitForTimeout(3000);
  await put(veteran(35)); await tap('[data-act="go:crowns"]'); await tap('[data-act="rematch:6"]'); await tap('[data-act=face]');
  await quick(5); s = await fight('win'); await quick(1);
  assert.equal(s.gladiator.progress, 35, 'a rematch does not move the campaign'); await shot('27-rematch-over', 800);

  /* ---- the last bout ---- */
  await put(veteran(79, { stats: { str: 130, agi: 60, vit: 110, wis: 20 }, points: 0 }));
  await shot('28-last-quarter', 300);
  await tap('[data-act=fight]'); await shot('29-regent', 700); await tap('[data-act=face]'); await page.waitForTimeout(400);
  await quick(5); s = await fight('win'); await quick(1);
  assert.equal(s.mode, 'ending'); assert.equal(s.gladiator.completed, true); await shot('30-ending', 1200);
  await tap('[data-act="go:hub"]'); await shot('31-quarter-complete', 300);
  await tap('[data-act="go:crowns"]'); await shot('32-crowns-complete');
  await boot(); await shot('33-title-complete'); await tap('[data-act=continue]'); assert.equal((await st()).gladiator.progress, 80);

  /* ---- bad saves ---- */
  await leave();
  await page.evaluate(() => { localStorage.setItem('ash-laurel.save', '{"version":2,"name":"torn'); localStorage.setItem('ash-laurel.backup', ''); }); await boot();
  assert.equal(await page.locator('[data-act=continue]').count(), 0, 'a torn save is refused, not loaded');
  await page.evaluate(() => AshLaurel.back()); await page.waitForTimeout(200); await shot('34-exit-confirm');
  await tap('[data-act=close]');
  await context.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const size of SIZES) {
    const t = Date.now();
    try { await session(browser, size); } catch (e) { problems++; console.log('  FAILED [' + size.name + '] ' + e.stack); }
    console.log(size.name.padEnd(18), ((Date.now() - t) / 1000).toFixed(0) + ' s', size.frame ? '  frame work ' + size.frame.toFixed(2) + ' ms (software canvas)' : '');
  }
  await browser.close();
  console.log(shots + ' screenshots, ' + problems + ' problems');
  process.exit(problems ? 1 : 0);
})();
