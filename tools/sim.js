#!/usr/bin/env node
'use strict';
/*
 * Plays the whole 80-bout campaign with simple bots and prints win rates.
 *   node tools/sim.js [campaigns per build] [--per-bout]
 * A bot retries a lost bout until it wins (as a player would), spends points by
 * its build's ratio and buys the best gear it can afford between bouts.
 */
const path = require('path');
const L = require(path.join(__dirname, '../app/src/main/assets/www/js/logic.js'));

const args = process.argv.slice(2);
const RUNS = Number(args.find(a => /^\d+$/.test(a))) || 200;
const PER_BOUT = args.includes('--per-bout');
const WALL = 25; // attempts at one bout before a campaign is declared stuck

const BUILDS = {
  melee: { start: { str: 9, agi: 5, vit: 6, wis: 4 }, ratio: { str: 5, agi: 1.5, vit: 3.5, wis: 0 } },
  archer: { start: { str: 4, agi: 10, vit: 6, wis: 4 }, ratio: { str: 1.5, agi: 5.5, vit: 3, wis: 0 } },
  mage: { start: { str: 4, agi: 4, vit: 6, wis: 10 }, ratio: { str: 0, agi: .5, vit: 3.5, wis: 6 } },
  balanced: { start: { str: 6, agi: 6, vit: 6, wis: 6 }, ratio: { str: 2.5, agi: 2.5, vit: 2.5, wis: 2.5 } }
};

/* ---- policies: (g, b) => action ---- */

function first(g, b, list) {
  for (const k of list) if (L.legal(g, b, k)) return k;
  return 'guard';
}

// Reads the tell the way the handbook suggests; plays to the build's best attack.
function thoughtful(g, b) {
  const hp = b.hp, max = L.maxHp(g), incoming = L.intentDamage(g, b), heavyIn = b.intent === 'heavy';
  const value = k => { if (!L.legal(g, b, k)) return -1; const p = L.preview(g, b, k); return p.average * p.chance * (1 + p.crit * .5); };
  const best = k => value(k) >= b.foeHp;
  for (const k of ['magic', 'quick', 'bow', 'heavy']) if (L.legal(g, b, k) && best(k) && L.preview(g, b, k).chance > .8) return k;
  if (hp < max * .4 && incoming < hp && L.legal(g, b, 'potion')) return 'potion';
  if (heavyIn && !b.open) return 'guard';
  if (hp <= incoming * 1.3) return first(g, b, ['potion', 'heal', 'guard']);
  if (hp < max * .5 && g.stats.wis > 12 && L.legal(g, b, 'heal') && L.mendAmount(g) > incoming * 1.1) return 'heal';
  const melee = b.range === 1;
  if (b.shielded) {
    const q = value('quick');
    if (value('heavy') > 0 && value('heavy') >= value('magic')) return 'heavy';
    if (value('magic') > q) return 'magic';
    if (b.stamina < 24 || b.spirit < 20) return 'guard';
  }
  const quick = value('quick'), heavy = value('heavy'), bow = value('bow'), magic = value('magic');
  const top = Math.max(quick, heavy * .85, bow, magic * (b.spirit > 34 || b.foe.style === 'guard' ? 1 : .9));
  if (top <= 0) return first(g, b, ['advance', 'guard']);
  const meleePower = L.weaponPower(g.weapon) + g.stats.str * 1.65 + g.stats.agi * .5;
  const rangedPower = Math.max(bow, magic);
  if (!melee && meleePower > rangedPower * 1.05) return 'advance';
  if (!melee && rangedPower <= 0) return 'advance';
  if (melee && b.foe.style !== 'ranged' && b.foe.style !== 'mage' && rangedPower > quick * 1.25 && b.intent !== 'shield' && hp < max * .75) return 'retreat';
  if (heavy * .85 >= top) return 'heavy';
  if (top === quick) return 'quick';
  if (top === bow) return 'bow';
  if (top >= magic * .9 && magic > 0 && magic >= quick) return 'magic';
  return melee ? 'quick' : first(g, b, ['bow', 'magic', 'advance']);
}

// The same player on a bus: one action in four is picked at random.
function distracted(g, b) {
  if (L.rng(g) < .25) {
    const all = ['quick', 'heavy', 'bow', 'magic', 'advance', 'retreat', 'guard', 'heal', 'potion'].filter(k => L.legal(g, b, k));
    return all[Math.floor(L.rng(g) * all.length)];
  }
  return thoughtful(g, b);
}

// Someone mashing one button: the check that no single action wins the game.
const spam = kind => (g, b) => {
  if (L.legal(g, b, kind)) return kind;
  if ((kind === 'quick' || kind === 'heavy') && b.range > 1) return 'advance';
  if (kind === 'heavy') return 'guard';
  if (kind === 'heal') return first(g, b, ['magic', 'guard']);
  return first(g, b, kind === 'bow' ? ['quick', 'advance'] : ['guard']);
};

/* ---- between bouts ---- */

function spend(g, ratio) {
  while (g.points > 0) {
    let pick = 'vit', low = Infinity;
    for (const k of Object.keys(ratio)) {
      if (!ratio[k]) continue;
      const share = (g.stats[k] - 3) / ratio[k];
      if (share < low) { low = share; pick = k; }
    }
    L.spendPoint(g, pick);
  }
}

function shop(g, build) {
  while (g.potions < 3 && L.buyTonic(g));
  const order = build === 'mage' ? ['A', 'W'] : ['W', 'A'];
  for (const kind of order) {
    for (let t = 9; t > (kind === 'W' ? g.weapon : g.armor); t--) {
      const step = t - (kind === 'W' ? g.weapon : g.armor);
      // Saves up rather than buying every single tier late on.
      if (t > 4 && step < 2 && t < 9) continue;
      if (L.takeGear(g, kind, t)) break;
    }
  }
}

const used = {};
function campaign(name, policy, seed) {
  const build = BUILDS[name];
  const g = L.newGladiator({ stats: build.start, seed });
  const rows = [];
  while (g.progress < L.TOTAL_BOUTS) {
    const at = g.progress;
    let tries = 0, firstWin = false, turns = 0, hpLeft = 0;
    while (g.progress === at) {
      spend(g, build.ratio);
      shop(g, name);
      const b = L.createBout(g, g.progress);
      while (b.phase !== 'over') {
        const act = policy(g, b);
        if (policy === thoughtful) { used[name] = used[name] || {}; used[name][act] = (used[name][act] || 0) + 1; }
        L.playerAct(g, b, act);
        if (b.phase === 'enemy') L.enemyAct(g, b);
      }
      L.settle(g, b);
      tries++;
      if (b.result === 'won') { firstWin = tries === 1; turns = b.turn; hpLeft = b.hp / L.maxHp(g); }
      if (tries >= WALL) return { stuck: at, rows, g };
    }
    rows.push({ tries, firstWin, turns, hpLeft });
  }
  return { stuck: -1, rows, g };
}

function study(name, policy, runs) {
  const per = Array.from({ length: 80 }, () => ({ n: 0, first: 0, tries: 0, turns: 0, worst: 0, hp: 0 }));
  let finished = 0, losses = 0, level = 0, gold = 0; const stuck = {};
  for (let i = 0; i < runs; i++) {
    const c = campaign(name, policy, 1000 + i * 7919);
    c.rows.forEach((r, k) => { const p = per[k]; p.n++; p.first += r.firstWin ? 1 : 0; p.tries += r.tries; p.turns += r.turns; p.hp += r.hpLeft; p.worst = Math.max(p.worst, r.tries); });
    if (c.stuck < 0) { finished++; losses += c.g.records.losses; level += c.g.level; gold += c.g.gold; } else stuck[c.stuck + 1] = (stuck[c.stuck + 1] || 0) + 1;
  }
  return { per, finished, losses: losses / (finished || 1), level: level / (finished || 1), gold: gold / (finished || 1), stuck };
}

const pct = x => (100 * x).toFixed(0).padStart(3) + '%';
function phase(per, from, to, champ) {
  let n = 0, w = 0;
  for (let i = from * 4; i < to * 4; i++) if (per[i].n && (i % 4 === 3) === champ) { n += per[i].n; w += per[i].first; }
  return n ? pct(w / n) : '  - ';
}

function main() {
  console.log('First-attempt win rate by campaign phase (' + RUNS + ' campaigns per build)');
  console.log('build      done  losses  lvl  gold | qualifiers 1-5  6-10 11-15 16-20 | champions 1-5  6-10 11-15 16-20 | worst bout (first try / avg tries) | turns');
  const all = {};
  for (const [name, policy] of Object.keys(BUILDS).map(n => [n, thoughtful]).concat(Object.keys(BUILDS).map(n => [n, distracted]))) {
    const s = study(name, policy, RUNS);
    if (policy === thoughtful) all[name] = s;
    else if (name === 'melee') console.log('-- the same bots with one action in four chosen at random --');
    let w = 0;
    s.per.forEach((p, i) => { if (p.n && p.tries / p.n > s.per[w].tries / s.per[w].n) w = i; });
    const turns = s.per.reduce((a, p) => a + (p.n ? p.turns / p.n : 0), 0) / 80;
    console.log(name.padEnd(9), pct(s.finished / RUNS), s.losses.toFixed(1).padStart(6), s.level.toFixed(0).padStart(5), s.gold.toFixed(0).padStart(5), '|',
      '          ', phase(s.per, 0, 5, false), ' ' + phase(s.per, 5, 10, false), ' ' + phase(s.per, 10, 15, false), ' ' + phase(s.per, 15, 20, false), '|',
      '         ', phase(s.per, 0, 5, true), ' ' + phase(s.per, 5, 10, true), ' ' + phase(s.per, 10, 15, true), ' ' + phase(s.per, 15, 20, true), '|',
      ('bout ' + (w + 1)).padEnd(8), pct(s.per[w].first / s.per[w].n), (s.per[w].tries / s.per[w].n).toFixed(1), '|', turns.toFixed(1),
      Object.keys(s.stuck).length ? 'STUCK ' + JSON.stringify(s.stuck) : '');
  }

  console.log('\nOne-button players (same gear and stats, no thought). "stuck" = lost one bout ' + WALL + ' times.');
  const spamRuns = Math.max(20, Math.round(RUNS / 4));
  for (const [name, kind] of [['melee', 'quick'], ['melee', 'heavy'], ['archer', 'bow'], ['mage', 'magic'], ['mage', 'heal'], ['balanced', 'quick']]) {
    const s = study(name, spam(kind), spamRuns);
    const reach = s.per.filter(p => p.n > 0).length;
    console.log((name + ' / ' + kind).padEnd(17), 'finished', pct(s.finished / spamRuns), ' losses', s.finished ? s.losses.toFixed(0).padStart(4) : '   -',
      ' first-try late', phase(s.per, 10, 20, false), 'qualifiers', phase(s.per, 10, 20, true), 'champions', ' furthest bout', reach);
  }

  console.log('\nShare of actions chosen by the thoughtful bots');
  for (const name of Object.keys(BUILDS)) {
    const total = Object.values(used[name]).reduce((a, n) => a + n, 0);
    console.log(name.padEnd(9), Object.keys(used[name]).sort((a, b) => used[name][b] - used[name][a]).map(k => k + pct(used[name][k] / total)).join('  '));
  }

  console.log('\nHealth left after a win, by crown (qualifiers / champion)');
  for (const name of Object.keys(BUILDS)) {
    let line = name.padEnd(9);
    for (let c = 0; c < 20; c++) {
      const h = i => { const p = all[name].per[i]; return p.n ? p.hp / p.n : NaN; };
      line += (100 * (h(c * 4) + h(c * 4 + 1) + h(c * 4 + 2)) / 3).toFixed(0).padStart(4) + '/' + (100 * h(c * 4 + 3)).toFixed(0).padEnd(2);
    }
    console.log(line);
  }

  if (PER_BOUT) {
    console.log('\nFirst-attempt win rate / average attempts, per bout');
    console.log('bout  opponent                     style   ' + Object.keys(BUILDS).map(n => n.padEnd(12)).join(''));
    for (let i = 0; i < 80; i++) {
      const o = L.opponent(i);
      console.log(String(i + 1).padStart(3) + '   ' + (o.champ ? '* ' : '  ') + o.name.padEnd(27) + o.style.padEnd(8) +
        Object.keys(BUILDS).map(n => { const p = all[n].per[i]; return (p.n ? pct(p.first / p.n) + ' ' + (p.tries / p.n).toFixed(1) : '-').padEnd(12); }).join(''));
    }
  }
}

if (require.main === module) main();
module.exports = { campaign, thoughtful, spam, BUILDS, study };
