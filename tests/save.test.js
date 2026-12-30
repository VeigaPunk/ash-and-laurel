'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const L = require('../app/src/main/assets/www/js/logic.js');
const good = extra => JSON.parse(JSON.stringify(Object.assign(L.newGladiator({ name: 'Rook', seed: 5 }), extra)));

test('a healthy save survives the round trip unchanged', () => {
  const g = good({ progress: 9, level: 6, gold: 321, weapon: 1, ownedW: [0, 1], crownTurns: [8, 11], points: 2, lessons: true });
  g.records.wins = 9;
  assert.deepEqual(L.validateSave(JSON.stringify(g)), g);
});

test('nonsense is rejected', () => {
  for (const bad of [null, undefined, '', '{', '[]', '5', 'null', {}, { version: 99 }, good({ name: 5 }), good({ progress: 81 }), good({ progress: -1 }), good({ progress: 1.5 }), good({ level: 0 }), good({ level: 101 }), good({ stats: null }), good({ stats: { str: 'x', agi: 4, vit: 4, wis: 4 } }), good({ version: 3 })]) {
    assert.equal(L.validateSave(bad), null, JSON.stringify(bad));
  }
});

test('damaged details are repaired', () => {
  const g = L.validateSave(good({ gold: -50, potions: 99, color: 77, skin: -1, hair: 'x', weapon: 8, ownedW: [0, 3, 3, 'a', 40], armor: 2, ownedA: 'none', points: 1e9, xp: 1e9, seed: null, completed: true, records: { wins: 'many', crits: 4 }, study: -2 }));
  assert.equal(g.gold, 0); assert.equal(g.potions, 5); assert.equal(g.color, 4); assert.equal(g.skin, 0); assert.equal(g.hair, 0);
  assert.deepEqual(g.ownedW, [0, 3]); assert.equal(g.weapon, 3); assert.deepEqual(g.ownedA, [0]); assert.equal(g.armor, 0);
  assert.equal(g.points, 300); assert.ok(g.xp < L.nextXp(g)); assert.equal(g.completed, false); assert.equal(g.records.wins, 0); assert.equal(g.records.crits, 4); assert.equal(g.study, 0);
  assert.ok(Number.isInteger(g.seed));
});

test('names are cleaned and kept short', () => {
  assert.equal(L.validateSave(good({ name: '<img src=x>   Bo\u0007b the Extremely Long' })).name, 'img src=x Bob th');
  assert.equal(L.validateSave(good({ name: '   ' })).name, 'Rook');
});

test('a story from the browser original can be read', () => {
  const g = L.validateSave({ version: 1, name: 'Old Rook', color: 2, skin: 1, hair: 1, stats: { str: 12, agi: 6, vit: 9, wis: 4 }, points: 0, gold: 200, xp: 10, level: 5, progress: 7, weapon: 1, armor: 0, ownedW: [0, 1], ownedA: [0], potions: 2, wins: 7, losses: 3, seed: 1, completed: false });
  assert.equal(g.version, 2); assert.equal(g.progress, 7); assert.equal(g.records.losses, 3); assert.equal(g.records.wins, 7);
});

test('settings fall back field by field', () => {
  assert.deepEqual(L.validateSettings('junk'), L.DEFAULT_SETTINGS);
  const s = L.validateSettings('{"music":7,"sfx":"loud","haptics":false,"brisk":1}');
  assert.equal(s.music, 1); assert.equal(s.sfx, .8); assert.equal(s.haptics, false); assert.equal(s.brisk, false);
  assert.equal(L.validateSettings(null, { reducedMotion: true }).reducedMotion, true);
});

function loadPlatform(nativeBridge, localStorage) {
  const window = { localStorage };
  if (nativeBridge) window.AndroidBridge = nativeBridge;
  const code = fs.readFileSync(path.join(__dirname, '../app/src/main/assets/www/js/platform.js'), 'utf8');
  return vm.runInNewContext(code + '\nALPlatform;', { window });
}

test('a failed native disk write reports failure instead of pretending to save', () => {
  const stored = {};
  const ls = { getItem: k => stored[k] || null, setItem(k, v) { stored[k] = v; } };
  const P = loadPlatform({ load: () => '', save: () => false }, ls);
  assert.equal(P.save('save', '{"version":2}'), false);
  assert.deepEqual(stored, {}, 'a failed native commit is not hidden by a browser-storage copy');
});

test('native saves returning true or nothing (the published bridge) still count as saved', () => {
  for (const result of [true, undefined]) {
    let written = null;
    const P = loadPlatform({ load: k => (k === 'save' && written) || '', save(k, v) { written = v; return result; } }, { getItem: () => null, setItem() { throw new Error('should not use localStorage'); } });
    const text = JSON.stringify(good({ progress: 12, gold: 88 }));
    assert.equal(P.save('save', text), true);
    assert.equal(written, text);
    assert.equal(L.validateSave(P.load('save')).progress, 12, 'published save format still loads');
  }
});

test('a native bridge that throws falls back to browser storage, and browser quota failures report false', () => {
  const stored = {};
  const ls = { getItem: k => stored[k] || null, setItem(k, v) { stored[k] = v; } };
  const throwing = { load() { throw new Error('bridge gone'); }, save() { throw new Error('bridge gone'); } };
  assert.equal(loadPlatform(throwing, ls).save('save', 'kept'), true);
  assert.equal(stored['ash-laurel.save'], 'kept');

  const full = { getItem: () => null, setItem() { throw new Error('quota'); } };
  assert.equal(loadPlatform(null, full).save('save', 'kept'), false);
});
