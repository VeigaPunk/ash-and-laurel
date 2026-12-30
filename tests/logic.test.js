'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const D = require('../app/src/main/assets/www/js/data.js');
const L = require('../app/src/main/assets/www/js/logic.js');

const fresh = extra => Object.assign(L.newGladiator({ name: 'Rook', stats: { str: 6, agi: 6, vit: 6, wis: 6 }, seed: 7 }), extra);
const bout = (g, p) => L.createBout(g, p || 0);
// Runs a turn pair with chance forced to a fixed roll sequence by searching seeds.
function until(make, ok) { for (let seed = 1; seed < 5000; seed++) { const r = make(seed); if (ok(r)) return r; } throw new Error('no seed gave the case'); }

test('the campaign has twenty crowns, eighty bouts and complete copy', () => {
  assert.equal(D.CROWNS.length, 20); assert.equal(L.TOTAL_BOUTS, 80);
  assert.equal(D.WEAPONS.length, 10); assert.equal(D.ARMOR.length, 10); assert.equal(D.ACTIONS.length, 9); assert.equal(D.PLACE_WORDS.length, 20);
  D.CROWNS.forEach(c => { ['name', 'champion', 'place', 'epithet', 'quote', 'backdrop', 'weather', 'emblem'].forEach(k => assert.ok(c[k], c.name + ' lacks ' + k)); assert.ok(D.STYLES[c.style]); });
  D.PRESETS.forEach(p => assert.equal(D.STAT_ORDER.reduce((a, k) => a + p.stats[k], 0), 24, p.name));
  assert.equal(new Set(D.CROWNS.map(c => c.champ.head)).size, 20, 'every champion has a face of their own');
});

test('every fourth bout is a champion and opponents keep growing', () => {
  for (let i = 0; i < 80; i++) { const o = L.opponent(i); assert.equal(o.champ, i % 4 === 3); if (o.champ) assert.equal(o.name, D.CROWNS[o.stage].champion); if (i >= 4) assert.ok(o.hp > L.opponent(i - 4).hp * .85); }
  assert.ok(L.opponent(79).power > L.opponent(3).power * 5);
});

test('chance is seeded: the same story replays exactly', () => {
  const run = () => { const g = fresh(), b = bout(g, 2), log = []; for (let i = 0; i < 40 && b.phase !== 'over'; i++) { (L.playerAct(g, b, b.range > 1 ? 'advance' : 'quick') || []).forEach(e => log.push(e)); (L.enemyAct(g, b) || []).forEach(e => log.push(e)); } return JSON.stringify([log, g]); };
  assert.equal(run(), run());
  const h = { seed: 1 }, seen = Array.from({ length: 5000 }, () => L.rng(h));
  assert.ok(seen.every(x => x >= 0 && x < 1)); assert.ok(Math.abs(seen.reduce((a, x) => a + x) / 5000 - .5) < .02);
});

test('illegal actions are refused and change nothing', () => {
  const g = fresh({ potions: 0 }), b = bout(g), before = JSON.stringify([g, b]);
  for (const k of ['quick', 'heavy', 'heal', 'potion', 'nonsense']) assert.equal(L.playerAct(g, b, k), null, k);
  assert.equal(JSON.stringify([g, b]), before);
  assert.equal(L.blocked(g, b, 'quick'), 'Out of reach');
  L.playerAct(g, b, 'guard'); assert.equal(L.playerAct(g, b, 'guard'), null, 'not your turn');
  assert.equal(L.enemyAct(g, Object.assign(bout(g), { phase: 'player' })), null);
});

test('range moves between 1 and 3', () => {
  const g = fresh(), b = bout(g); assert.equal(b.range, 2);
  L.playerAct(g, b, 'retreat'); assert.equal(b.range, 3); assert.equal(b.braced, true); b.phase = 'player';
  assert.equal(L.blocked(g, b, 'retreat'), 'At the wall');
  L.playerAct(g, b, 'advance'); b.phase = 'player'; L.playerAct(g, b, 'advance'); assert.equal(b.range, 1); b.phase = 'player';
  assert.equal(L.blocked(g, b, 'advance'), 'Toe to toe');
});

test('actions cost and return what the handbook says', () => {
  const g = fresh(), b = bout(g); b.range = 1; b.stamina = 30; b.spirit = 20; b.hp = 20; b.foeHp = 9999;
  const act = k => { b.phase = 'player'; b.foe.champ = false; assert.ok(L.playerAct(g, b, k), k); };
  act('heavy'); assert.equal(b.stamina, 6); act('quick'); assert.equal(b.stamina, 12);
  act('guard'); assert.equal(b.stamina, 36); assert.equal(b.spirit, 25);
  act('magic'); assert.equal(b.spirit, 15); act('heal'); assert.equal(b.spirit, 1); assert.equal(b.hp, 20 + L.mendAmount(g));
  const arrows = b.arrows; act('bow'); assert.equal(b.arrows, arrows - 1);
});

test('at most two tonics in a bout, five in the bag', () => {
  const g = fresh({ potions: 5, gold: 1000 }), b = bout(g);
  assert.equal(L.buyTonic(g), false);
  for (let i = 0; i < 2; i++) { b.hp = 1; b.phase = 'player'; assert.ok(L.playerAct(g, b, 'potion')); }
  b.hp = 1; b.phase = 'player'; assert.equal(L.playerAct(g, b, 'potion'), null); assert.equal(g.potions, 3);
});

test('bracing softens a blow by 62% and turns a heavy strike into an opening', () => {
  const hit = braced => until(seed => { const g = fresh({ seed }), b = bout(g, 6); b.range = 1; b.phase = 'enemy'; b.intent = 'heavy'; b.braced = braced; b.hp = 500; const e = L.enemyAct(g, b); return { e, b }; }, r => r.e[0].hit && !r.e[0].crit);
  const open = hit(false), shut = hit(true);
  assert.ok(Math.abs(shut.e[0].damage / open.e[0].damage - .38) < .03);
  assert.equal(shut.b.open, true); assert.equal(open.b.open, false);
  const g = fresh(), b = bout(g); b.range = 1; const plain = L.preview(g, b, 'quick').average; b.open = true; assert.ok(L.preview(g, b, 'quick').average > plain * 1.2);
});

test('a raised shield blunts quick strikes but not heavy ones or ember', () => {
  const g = fresh(), b = bout(g); b.range = 1;
  const ratio = k => { b.shielded = false; const a = L.preview(g, b, k).average; b.shielded = true; return L.preview(g, b, k).average / a; };
  assert.ok(ratio('quick') < .56); assert.ok(ratio('heavy') > .8); assert.ok(ratio('magic') > .8);
});

test('the intent on show is the action taken', () => {
  for (let p = 0; p < 80; p++) {
    const g = fresh({ seed: p + 1 }), b = bout(g, p); b.hp = 1e6; b.foeHp = 1e6;
    for (let i = 0; i < 12; i++) {
      const said = b.intent; assert.ok(D.INTENTS[said], said); L.playerAct(g, b, i % 4 ? 'guard' : b.range > 1 ? 'advance' : 'retreat');
      const ev = L.enemyAct(g, b)[0];
      assert.equal(ev.type, { advance: 'move', stepback: 'move', shield: 'brace', gather: 'gather' }[said] || 'attack');
      if (ev.type === 'attack') assert.equal(ev.kind, said);
    }
  }
});

test('the damage shown beside an intent is honest', () => {
  for (const p of [0, 13, 40, 79]) {
    const g = fresh({ armor: 3 }), b = bout(g, p), said = L.intentDamage(g, b); if (!said) continue;
    let sum = 0, n = 0;
    for (let s = 1; s < 800; s++) { const h = fresh({ armor: 3, seed: s }), c = bout(h, p); c.phase = 'enemy'; c.hp = 1e6; L.enemyAct(h, c).forEach(e => { if (e.hit && !e.crit) { sum += e.damage; n++; } }); }
    assert.ok(Math.abs(sum / n - said) <= Math.max(1.5, said * .05), said + ' vs ' + sum / n);
  }
});

test('champions rally once at half health', () => {
  const g = fresh(), b = bout(g, 3); b.foeHp = Math.ceil(b.foe.hp * .5) + 1;
  const ev = L.playerAct(g, b, 'magic'); assert.ok(ev.some(e => e.type === 'rally')); assert.equal(b.rallied, true);
  b.phase = 'player'; assert.ok(!L.playerAct(g, b, 'magic').some(e => e.type === 'rally'));
});

test('stalling makes the opponent hit harder', () => {
  const g = fresh(), b = bout(g, 1); b.range = 1; b.intent = 'strike'; const early = L.intentDamage(g, b); b.turn = 45; assert.ok(L.intentDamage(g, b) > early * 1.6);
});

test('winning pays once, levels up and moves the campaign', () => {
  const g = fresh({ progress: 3, xp: 50, potions: 4 }), b = bout(g, 3); b.phase = 'over'; b.result = 'won'; b.turn = 9;
  const out = L.settle(g, b);
  assert.equal(g.progress, 4); assert.equal(out.crown, true); assert.equal(out.levels, 1); assert.equal(g.points, 3); assert.equal(g.potions, 5); assert.equal(out.tonics, 1); assert.equal(g.gold, 150 + 65 + 80); assert.equal(g.crownTurns[0], 9);
  assert.equal(L.settle(g, b), null, 'never twice'); assert.equal(g.progress, 4);
});

test('losing costs a small fee and never progress', () => {
  const g = fresh({ progress: 22, gold: 400, potions: 0, armor: 2, ownedA: [0, 2] }), b = bout(g, 22); b.phase = 'over'; b.result = 'lost'; b.turn = 8;
  const out = L.settle(g, b);
  assert.equal(g.progress, 22); assert.equal(out.fee, 32); assert.equal(g.gold, 368); assert.equal(g.armor, 2); assert.equal(g.potions, 2); assert.equal(g.study, 1); assert.ok(out.xp > 0);
  const again = bout(g, 22); assert.ok(L.preview(g, Object.assign(again, { range: 1 }), 'quick').average > L.preview(g, Object.assign(bout(g, 22), { range: 1, study: 0 }), 'quick').average - 1);
  const poor = fresh({ gold: 0 }), c = bout(poor); L.yieldBout(poor, c); const y = L.settle(poor, c); assert.equal(y.fee, 0); assert.equal(y.xp, 0); assert.equal(poor.study, 0, 'yielding teaches nothing');
});

test('a rematch pays a little and leaves the campaign alone', () => {
  const g = fresh({ progress: 10, study: 3 }), b = L.createBout(g, 3, true); b.phase = 'over'; b.result = 'won'; const out = L.settle(g, b);
  assert.equal(g.progress, 10); assert.equal(g.xp, 0); assert.equal(out.gold, 58); assert.equal(g.study, 3);
  const c = L.createBout(g, 3, true); c.phase = 'over'; c.result = 'lost'; assert.equal(L.settle(g, c).fee, 0);
});

test('the eightieth win completes the story', () => {
  const g = fresh({ progress: 79 }), b = bout(g, 79); b.phase = 'over'; b.result = 'won'; const out = L.settle(g, b);
  assert.equal(out.completed, true); assert.equal(g.completed, true); assert.equal(g.progress, 80);
});

test('the smithy respects gold, gates and ownership', () => {
  const g = fresh({ gold: 5000 });
  assert.equal(L.gearOffer(g, 'W', 1).state, 'buy'); assert.equal(L.gearOffer(g, 'W', 2).state, 'locked'); assert.equal(L.takeGear(g, 'W', 2), false);
  assert.equal(L.takeGear(g, 'W', 1), true); assert.equal(g.gold, 5000 - 218); assert.equal(g.weapon, 1);
  assert.equal(L.takeGear(g, 'W', 0), true); assert.equal(g.gold, 5000 - 218, 're-equipping is free');
  assert.equal(L.takeGear(g, 'X', 1), false); assert.equal(L.takeGear(g, 'W', 1.5), false); assert.equal(L.takeGear(g, 'W', 12), false);
  g.gold = 1; assert.equal(L.gearOffer(g, 'A', 1).state, 'poor'); assert.equal(L.takeGear(g, 'A', 1), false);
  g.progress = 64; assert.equal(L.gearGate(g), 9); assert.equal(L.crownsNeeded(9), 16);
});

test('points are spent one at a time on real stats', () => {
  const g = fresh({ points: 1 }); assert.equal(L.spendPoint(g, 'luck'), false); assert.equal(L.spendPoint(g, 'vit'), true); assert.equal(g.stats.vit, 7); assert.equal(L.spendPoint(g, 'vit'), false);
});

test('a missed heavy strike leaves you off balance for the reply only', () => {
  // The second opponent opens with a strike at range 1; find a seed where the heavy swing misses.
  const r = until(seed => {
    const g = fresh({ seed }), b = bout(g, 1);
    b.range = 1; L.plan(b);
    const calm = L.intentDamage(g, b);
    const events = L.playerAct(g, b, 'heavy');
    return { g, b, events, calm };
  }, x => x.events.some(e => e.type === 'attack' && !e.hit) && x.b.phase === 'enemy');
  assert.ok(r.events.some(e => e.type === 'offbalance'), 'the miss is announced');
  assert.equal(r.b.offBalance, true);
  assert.ok(L.intentDamage(r.g, r.b) > r.calm, 'the reply is forecast to land harder');
  L.enemyAct(r.g, r.b);
  assert.equal(r.b.offBalance, false, 'footing returns after the reply');

  // A heavy strike that lands never costs your footing.
  const hit = until(seed => { const g = fresh({ seed }), b = bout(g, 1); b.range = 1; L.plan(b); return { b, events: L.playerAct(g, b, 'heavy') }; },
    x => x.events.some(e => e.type === 'attack' && e.hit) && x.b.phase === 'enemy');
  assert.equal(hit.b.offBalance, false);
});

test('the study bonus shows a whole percentage on the quarter and result screens', () => {
  let html = '';
  const noop = () => '';
  const U = { btn: noop, iconBtn: noop, icon: noop, esc: String, num: String, plural: (n, one) => n + ' ' + one, heading: noop, meter: noop, rule: '', mount: (cls, h) => { html = h; } };
  const box = { ALData: D, ALLogic: L, ALArt: { emblemUrl: noop, weaponUrl: noop }, ALFighter: { armorUrl: noop }, ALUI: U };
  const code = fs.readFileSync(path.join(__dirname, '../app/src/main/assets/www/js/screens.js'), 'utf8');
  const S = vm.runInNewContext(code + '\nALScreens;', box), g = fresh({ study: 3, progress: 5 }), foe = L.opponent(g.progress);
  S.hub(g);
  assert.ok(html.includes('You have studied them: +15% damage.'), 'quarter card shows +15%');
  S.result(g, { won: false, exhibition: false, fee: 10, xp: 0, tonics: 0, turns: 6, record: false }, foe, 'A line.');
  assert.ok(html.includes('<b>+15% damage</b>'), 'result screen shows +15%');
  for (let study = 1; study <= 9; study++) {
    S.hub(Object.assign({}, g, { study }));
    const m = html.match(/studied them: \+([^%]+)% damage/);
    assert.ok(m && /^\d+$/.test(m[1]), 'whole number for study ' + study + ': ' + (m && m[1]));
  }
});
