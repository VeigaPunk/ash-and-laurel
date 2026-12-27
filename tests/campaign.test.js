'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const sim = require('../tools/sim.js'), L = require('../app/src/main/assets/www/js/logic.js');
const WWW = path.join(__dirname, '../app/src/main/assets/www');

test('every build can finish the campaign without a wall', () => {
  for (const build of Object.keys(sim.BUILDS)) {
    const s = sim.study(build, sim.thoughtful, 30);
    assert.equal(s.finished, 30, build + ' got stuck: ' + JSON.stringify(s.stuck));
    s.per.forEach((p, i) => assert.ok(p.tries / p.n < 7, build + ' needs ' + (p.tries / p.n).toFixed(1) + ' tries at bout ' + (i + 1)));
    s.per.slice(0, 12).forEach((p, i) => assert.ok(p.first / p.n >= .9, build + ' finds bout ' + (i + 1) + ' too hard'));
  }
});

test('mashing one button is a poor plan', () => {
  for (const [build, kind] of [['melee', 'quick'], ['mage', 'magic'], ['archer', 'bow'], ['melee', 'heavy']]) {
    const s = sim.study(build, sim.spam(kind), 20), wise = sim.study(build, sim.thoughtful, 20);
    assert.ok(s.finished < 20 || s.losses > wise.losses * 3, build + '/' + kind);
  }
});

test('every number in a long campaign stays finite and saveable', () => {
  const c = sim.campaign('balanced', sim.thoughtful, 99);
  c.g.lessons = true; // the interface ticks this after the first win
  assert.deepEqual(L.validateSave(JSON.stringify(c.g)), JSON.parse(JSON.stringify(c.g)));
});

test('the page uses nothing newer than the WebViews it targets, and nothing remote', () => {
  const files = ['index.html', 'css/style.css'].concat(fs.readdirSync(WWW + '/js').map(f => 'js/' + f));
  for (const f of files) {
    const text = fs.readFileSync(path.join(WWW, f), 'utf8');
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(text), f + ' mentions a remote address');
    if (f.endsWith('.js')) { assert.ok(!/\?\.[a-zA-Z_[(]/.test(text), f + ' uses optional chaining'); assert.ok(!/\?\?/.test(text), f + ' uses ??'); assert.ok(!/\.(replaceAll|at|flat|flatMap|roundRect|structuredClone)\(/.test(text.replace(/const at =[^;]*;/g, '')), f + ' uses a newer method'); }
    if (f.endsWith('.css')) { assert.ok(!/[;{ ]inset:/.test(text), 'inset'); assert.ok(!/aspect-ratio:/.test(text), 'aspect-ratio'); assert.ok(!/[;{ ]gap:/.test(text), 'gap'); assert.ok(!/(clamp|min|max)\(/.test(text), 'css maths'); }
  }
});
