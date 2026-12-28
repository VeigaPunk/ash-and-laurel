'use strict';
/*
 * logic.js: the rules. Pure functions over plain objects; no DOM, no timers,
 * no Math.random (all chance comes from the gladiator's own saved seed).
 *
 *   gladiator `g`  the saved character
 *   bout `b`       one fight, never saved
 *
 * playerAct() and enemyAct() mutate both and return a list of events that the
 * arena plays back; the interface never has to guess what happened.
 */
const ALLogic = (function (D) {
  const SAVE_VERSION = 2;
  const TOTAL_BOUTS = 80;
  const MAX_TONICS = 5;
  const TONICS_PER_BOUT = 2;

  // Everything the simulation in tools/sim.js was used to tune.
  const TUNE = {
    guard: .38,            // share of damage that gets through a brace
    shield: .5,            // ... through a raised enemy shield
    shieldCracked: .85,    // ... when the blow is heavy or made of ember
    openAccuracy: .12, openDamage: 1.3,
    heavyCost: 24, heavyMult: 1.75, heavyAccuracy: -.12,
    offBalance: 1.3,       // a missed heavy strike makes the answering blow this much worse
    quickGain: 6, braceStamina: 24, braceSpirit: 5, turnStamina: 3, turnSpirit: 1,
    boltCost: 10, mendCost: 14,
    tonicHeal: .55, tonicPrice: 30,
    restlessTurn: 30, restlessStep: .06,
    rallyAt: .5, rallyPower: 1.15,
    lossXp: .3,
    spread: .3,            // damage rolls from 85% to 115% of average
    foeCrit: .07,
    studyStep: .05, studyMax: 5   // damage gained per loss to the same opponent
  };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const isInt = x => typeof x === 'number' && isFinite(x) && Math.floor(x) === x;

  /* ---------- chance ---------- */

  // Mulberry32 with its state kept on the holder, so a save replays exactly.
  function rng(holder) {
    holder.seed = (holder.seed + 0x6D2B79F5) >>> 0;
    let t = holder.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  const roll = holder => 1 - TUNE.spread / 2 + rng(holder) * TUNE.spread;

  /* ---------- the gladiator ---------- */

  function newRecords() {
    return {
      wins: 0, losses: 0, yields: 0, turns: 0, damageDealt: 0, damageTaken: 0, biggestHit: 0,
      hits: 0, misses: 0, crits: 0, arrows: 0, bolts: 0, braces: 0, healed: 0, tonics: 0,
      goldEarned: 0, goldSpent: 0, fastestWin: 0, closestWin: 0, flawless: 0, streak: 0, bestStreak: 0, exhibitions: 0
    };
  }

  function cleanName(name) {
    return String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  }

  function newGladiator(opts) {
    const o = opts || {};
    const stats = o.stats || { str: 6, agi: 6, vit: 6, wis: 6 };
    return {
      version: SAVE_VERSION,
      name: cleanName(o.name) || 'Rook',
      color: o.color || 0, skin: o.skin || 0, hair: o.hair || 0,
      stats: { str: stats.str, agi: stats.agi, vit: stats.vit, wis: stats.wis },
      points: 0, gold: 150, xp: 0, level: 1, progress: 0,
      weapon: 0, armor: 0, ownedW: [0], ownedA: [0], potions: 3,
      seed: (isInt(o.seed) ? o.seed : 719883) >>> 0,
      completed: false, lessons: false,
      study: 0,             // losses in a row to the current opponent
      crownTurns: [],
      records: newRecords()
    };
  }

  const maxHp = g => 70 + g.stats.vit * 8 + (g.level - 1) * 5;
  const maxStamina = g => 48 + g.stats.vit;
  const maxSpirit = g => 22 + g.stats.wis * 4;
  const maxArrows = g => Math.min(9, 5 + Math.floor((g.stats.agi - 4) / 12));
  const weaponPower = tier => 7 + tier * 7;
  const armorValue = tier => tier * 3;
  const defense = g => armorValue(g.armor) + Math.floor(g.stats.vit * .25);
  const nextXp = g => 45 + g.level * 12;
  const mendAmount = g => Math.round(18 + g.stats.wis * 2.2);
  const tonicAmount = g => Math.round(maxHp(g) * TUNE.tonicHeal);
  const tonicPrice = g => TUNE.tonicPrice + Math.min(19, Math.floor(g.progress / 4)) * 4;
  const healerFee = g => Math.min(35 + Math.floor(g.progress / 4) * 4, Math.floor(g.gold * .08));

  /* ---------- smithy ---------- */

  const gearPrice = (tier, kind) => (kind === 'W' ? 100 : 90) + tier * tier * 38 + tier * 80;
  const gearGate = g => Math.min(9, 1 + Math.floor(g.progress / 8));
  const crownsNeeded = tier => Math.max(0, (tier - 1) * 2);

  // state: equipped | owned | locked | poor | buy
  function gearOffer(g, kind, tier) {
    const owned = (kind === 'W' ? g.ownedW : g.ownedA).indexOf(tier) >= 0;
    const equipped = (kind === 'W' ? g.weapon : g.armor) === tier;
    const price = gearPrice(tier, kind);
    const state = equipped ? 'equipped' : owned ? 'owned' : tier > gearGate(g) ? 'locked' : g.gold < price ? 'poor' : 'buy';
    const value = kind === 'W' ? weaponPower(tier) : armorValue(tier);
    const current = kind === 'W' ? weaponPower(g.weapon) : armorValue(g.armor);
    return { kind, tier, price, state, value, delta: value - current, crowns: crownsNeeded(tier) };
  }

  function takeGear(g, kind, tier) {
    if (!isInt(tier) || tier < 0 || tier > 9 || (kind !== 'W' && kind !== 'A')) return false;
    const offer = gearOffer(g, kind, tier);
    if (offer.state !== 'buy' && offer.state !== 'owned') return false;
    if (offer.state === 'buy') {
      g.gold -= offer.price;
      g.records.goldSpent += offer.price;
      (kind === 'W' ? g.ownedW : g.ownedA).push(tier);
    }
    if (kind === 'W') g.weapon = tier; else g.armor = tier;
    return true;
  }

  function buyTonic(g) {
    const price = tonicPrice(g);
    if (g.gold < price || g.potions >= MAX_TONICS) return false;
    g.gold -= price;
    g.records.goldSpent += price;
    g.potions++;
    return true;
  }

  function spendPoint(g, stat) {
    if (g.points < 1 || D.STAT_ORDER.indexOf(stat) < 0) return false;
    g.points--;
    g.stats[stat]++;
    return true;
  }

  /* ---------- opponents ---------- */

  function opponent(progress) {
    const p = clamp(progress, 0, TOTAL_BOUTS - 1);
    const stage = Math.floor(p / 4), bout = p % 4, crown = D.CROWNS[stage], champ = bout === 3;
    const style = champ ? crown.style : D.STYLE_ORDER[(stage + bout) % 5];
    const body = { guard: 1, nimble: .9, ranged: .98, heavy: .95, mage: .9 }[style];
    const arm = { guard: 1.05, nimble: .92, ranged: 1.14, heavy: .9, mage: .92 }[style];
    return {
      name: champ ? crown.champion : D.PLACE_WORDS[stage] + ' ' + D.RANKS[bout],
      stage, bout, champ, style, color: crown.color,
      hp: Math.round((56 + stage * 26 + stage * stage * .42 + bout * 9 + (champ ? 10 : 0)) * (champ ? 2.6 : 2.3) * body),
      power: Math.round((11 + stage * 6.9 - stage * stage * .012 + bout * 1.4) * (champ ? 1.09 : 1) * arm),
      agi: 4 + Math.floor(stage * 1.5) + (style === 'nimble' ? 5 : 0),
      def: Math.floor(stage * 1.5) + (style === 'guard' ? 4 : 0),
      embers: 2 + Math.floor(stage / 6) + (champ ? 1 : 0),
      gold: 65 + stage * 23 + (champ ? 80 : 0),
      xp: 45 + stage * 10 + (champ ? 25 : 0)
    };
  }

  /* ---------- a bout ---------- */

  function createBout(g, progress, exhibition) {
    const foe = opponent(progress);
    const b = {
      foe, exhibition: !!exhibition,
      hp: maxHp(g), stamina: maxStamina(g), spirit: maxSpirit(g), arrows: maxArrows(g),
      foeHp: foe.hp, foeEmbers: foe.embers,
      range: 2, turn: 0, phase: 'player',       // player | enemy | over
      braced: false, open: false, shielded: false, rallied: false, offBalance: false,
      tonicsUsed: 0, intent: null,
      study: exhibition ? 0 : Math.min(TUNE.studyMax, g.study),
      damageDealt: 0, damageTaken: 0, result: null
    };
    plan(b);
    return b;
  }

  // What the opponent will do next. Set before the player chooses, always shown.
  function plan(b) {
    const s = b.foe.style, t = b.turn;
    let next;
    if (b.range > 1) {
      if (s === 'ranged') next = t % 4 === 3 ? 'advance' : 'arrow';
      else if (s === 'mage') next = b.foeEmbers > 0 ? 'ember' : 'advance';
      else next = 'advance';
    } else if (s === 'guard') next = t % 3 === 0 ? 'shield' : b.rallied && t % 3 === 2 ? 'heavy' : 'strike';
    else if (s === 'heavy') next = t % 3 === 1 || (b.rallied && t % 3 === 2 && t % 2 === 0) ? 'heavy' : 'strike';
    else if (s === 'nimble') next = t % 2 === 1 || b.rallied ? 'twin' : 'strike';
    else if (s === 'ranged') next = t % 4 === 2 ? 'stepback' : 'strike';
    else next = b.foeEmbers > 0 && t % 2 === 0 ? 'ember' : b.foeEmbers < 1 && t % 5 === 1 ? 'gather' : 'strike';
    b.intent = next;
  }

  const restlessness = b => 1 + Math.max(0, b.turn - TUNE.restlessTurn) * TUNE.restlessStep;

  // Raw numbers behind an opponent's blow, before the dice.
  function blow(g, b, intent) {
    const foe = b.foe;
    const mult = intent === 'heavy' ? 1.9 : intent === 'twin' ? .62 : intent === 'arrow' ? .95 : 1;
    const magic = intent === 'ember';
    const raw = foe.power * mult * (b.rallied ? TUNE.rallyPower : 1) * (b.offBalance ? TUNE.offBalance : 1) * restlessness(b) + (magic ? 5 : 0);
    return {
      magic, raw,
      armor: magic ? defense(g) * .4 : intent === 'twin' ? defense(g) * .8 : defense(g),
      hits: intent === 'twin' ? 2 : 1,
      chance: magic ? 1 : clamp(.88 + (foe.agi - g.stats.agi) * .0075 - (intent === 'heavy' ? .04 : 0), .68, .95)
    };
  }

  const ATTACKING = { strike: 1, heavy: 1, twin: 1, arrow: 1, ember: 1 };

  // The number shown beside the opponent's intent: likely damage if you do not brace.
  function intentDamage(g, b) {
    if (!ATTACKING[b.intent]) return 0;
    const k = blow(g, b, b.intent);
    return Math.max(1, Math.round(k.raw - k.armor)) * k.hits;
  }

  // Chance and average damage for one of the player's attacks.
  function preview(g, b, kind) {
    const foe = b.foe, s = g.stats;
    let base, chance, armor = foe.def, shield = TUNE.shield;
    const accuracy = clamp(.88 + (s.agi - foe.agi) * .011, .66, .97);
    if (kind === 'quick' || kind === 'heavy') {
      base = weaponPower(g.weapon) + s.str * 1.7 + s.agi * .45 + (g.level - 1) * .6;
      chance = accuracy;
      if (kind === 'heavy') { base *= TUNE.heavyMult; chance = Math.max(.55, accuracy + TUNE.heavyAccuracy); shield = TUNE.shieldCracked; }
    } else if (kind === 'bow') {
      base = 9 + s.agi * 1.6 + g.weapon * 4.5 + (g.level - 1) * .6;
      chance = Math.min(.97, accuracy + .05);
      armor = foe.def * .7;
    } else {
      base = 14 + s.wis * 1.45 + g.weapon * 3 + g.level * .6;
      chance = 1;
      armor = foe.def * .3;
      shield = TUNE.shieldCracked;
    }
    if (b.open) { chance = Math.min(1, chance + TUNE.openAccuracy); }
    const factor = (b.shielded ? shield : 1) * (b.open ? TUNE.openDamage : 1) * (1 + b.study * TUNE.studyStep);
    return {
      chance, base, armor, factor,
      crit: kind === 'magic' ? 0 : clamp(.05 + s.agi * .0022, 0, .24),
      average: Math.max(2, Math.round((base - armor) * factor))
    };
  }

  // Why an action cannot be taken right now, or '' when it can.
  function blocked(g, b, kind) {
    if (b.phase !== 'player') return 'Wait';
    switch (kind) {
      case 'quick': return b.range > 1 ? 'Out of reach' : '';
      case 'heavy': return b.range > 1 ? 'Out of reach' : b.stamina < TUNE.heavyCost ? 'Need ' + TUNE.heavyCost + ' stamina' : '';
      case 'bow': return b.arrows < 1 ? 'No arrows' : '';
      case 'magic': return b.spirit < TUNE.boltCost ? 'Need ' + TUNE.boltCost + ' spirit' : '';
      case 'heal': return b.hp >= maxHp(g) ? 'Unhurt' : b.spirit < TUNE.mendCost ? 'Need ' + TUNE.mendCost + ' spirit' : '';
      case 'potion': return g.potions < 1 ? 'None left' : b.tonicsUsed >= TONICS_PER_BOUT ? 'Two per bout' : b.hp >= maxHp(g) ? 'Unhurt' : '';
      case 'advance': return b.range <= 1 ? 'Toe to toe' : '';
      case 'retreat': return b.range >= 3 ? 'At the wall' : '';
      case 'guard': return '';
      default: return 'Unknown';
    }
  }
  const legal = (g, b, kind) => blocked(g, b, kind) === '';

  function playerAct(g, b, kind) {
    if (!legal(g, b, kind)) return null;
    const events = [], r = g.records, foe = b.foe;
    const stamina = n => { b.stamina = clamp(b.stamina + n, 0, maxStamina(g)); };
    const spirit = n => { b.spirit = clamp(b.spirit + n, 0, maxSpirit(g)); };
    b.turn++;
    r.turns++;
    b.braced = false;

    if (kind === 'advance' || kind === 'retreat') {
      const from = b.range;
      b.range = clamp(b.range + (kind === 'advance' ? -1 : 1), 1, 3);
      stamina(kind === 'advance' ? 10 : 8);
      b.braced = true;
      events.push({ type: 'move', who: 'player', from, to: b.range, guard: true,
        log: kind === 'advance' ? 'You close to range ' + b.range + ' behind your guard.' : 'You give ground, guard up.' });
    } else if (kind === 'guard') {
      stamina(TUNE.braceStamina);
      spirit(TUNE.braceSpirit);
      b.braced = true;
      r.braces++;
      events.push({ type: 'brace', who: 'player', log: 'You set your feet and breathe.' });
    } else if (kind === 'potion' || kind === 'heal') {
      const full = kind === 'potion' ? tonicAmount(g) : mendAmount(g);
      const amount = Math.min(maxHp(g) - b.hp, full);
      if (kind === 'potion') { g.potions--; b.tonicsUsed++; r.tonics++; } else spirit(-TUNE.mendCost);
      b.hp += amount;
      r.healed += amount;
      events.push({ type: 'heal', who: 'player', kind, amount, hp: b.hp,
        log: kind === 'potion' ? 'The tonic tastes of regret. ' + amount + ' health back.' : 'Mending light restores ' + amount + ' health.' });
    } else {
      const p = preview(g, b, kind);
      const label = { quick: 'Quick strike', heavy: 'Heavy strike', bow: 'Arrow', magic: 'Ember bolt' }[kind];
      if (kind === 'quick') stamina(TUNE.quickGain);
      if (kind === 'heavy') stamina(-TUNE.heavyCost);
      if (kind === 'bow') { b.arrows--; r.arrows++; }
      if (kind === 'magic') { spirit(-TUNE.boltCost); r.bolts++; }
      const ev = { type: 'attack', who: 'player', kind, hit: false, crit: false, damage: 0,
        shielded: b.shielded, cracked: b.shielded && (kind === 'heavy' || kind === 'magic'), open: b.open, hp: b.foeHp };
      if (rng(g) < p.chance) {
        ev.hit = true;
        ev.crit = rng(g) < p.crit;
        ev.damage = Math.max(2, Math.round((p.base * roll(g) - p.armor) * p.factor * (ev.crit ? 1.5 : 1)));
        ev.damage = Math.min(ev.damage, b.foeHp);
        b.foeHp -= ev.damage;
        ev.hp = b.foeHp;
        b.damageDealt += ev.damage;
        r.damageDealt += ev.damage;
        r.hits++;
        if (ev.crit) r.crits++;
        if (ev.damage > r.biggestHit) r.biggestHit = ev.damage;
        ev.log = (ev.crit ? 'Critical! ' : '') + label + (ev.shielded ? (ev.cracked ? ' cracks the shield for ' : ' thuds off the shield for ') : ' lands for ') + ev.damage + '.';
      } else {
        r.misses++;
        ev.log = kind === 'bow' ? 'The arrow visits the third row.' : kind === 'heavy' ? 'Your heavy swing finds only warm arena air.' : 'Your swing finds only warm arena air.';
      }
      events.push(ev);
      // Missing with everything you have costs your footing for the reply.
      if (!ev.hit && kind === 'heavy' && ATTACKING[b.intent]) {
        b.offBalance = true;
        events.push({ type: 'offbalance', who: 'player', log: 'The miss drags you off balance.' });
      }
      b.open = false;
    }
    b.shielded = false;

    if (b.foeHp <= 0) {
      b.phase = 'over';
      b.result = 'won';
      events.push({ type: 'ko', who: 'foe', log: foe.name + ' is down.' });
      return events;
    }
    if (foe.champ && !b.rallied && b.foeHp <= foe.hp * TUNE.rallyAt) {
      b.rallied = true;
      if (foe.style === 'mage') b.foeEmbers += 2;
      events.push({ type: 'rally', who: 'foe', log: foe.name + ' finds a second wind.' });
    }
    b.phase = 'enemy';
    return events;
  }

  function enemyAct(g, b) {
    if (b.phase !== 'enemy') return null;
    const events = [], foe = b.foe, intent = b.intent, r = g.records;
    // An opening lasts for the player's next action only.
    b.open = false;

    if (intent === 'advance' || intent === 'stepback') {
      const from = b.range;
      b.range = clamp(b.range + (intent === 'advance' ? -1 : 1), 1, 3);
      events.push({ type: 'move', who: 'foe', from, to: b.range,
        log: intent === 'advance' ? (from === b.range ? foe.name + ' circles, looking for an angle.' : foe.name + ' closes the distance.') : foe.name + ' hops back out of reach.' });
    } else if (intent === 'shield') {
      b.shielded = true;
      events.push({ type: 'brace', who: 'foe', log: foe.name + ' raises a shield.' });
    } else if (intent === 'gather') {
      b.foeEmbers += 2;
      b.open = true;
      events.push({ type: 'gather', who: 'foe', log: foe.name + ' gathers embers, wide open.' });
    } else {
      const k = blow(g, b, intent);
      if (intent === 'ember') b.foeEmbers--;
      const noun = { strike: 'strike', heavy: 'heavy blow', twin: 'cut', arrow: 'arrow', ember: 'ember' }[intent];
      let landed = 0;
      for (let i = 0; i < k.hits && b.hp > 0; i++) {
        const ev = { type: 'attack', who: 'foe', kind: intent, hit: rng(g) < k.chance, crit: rng(g) < TUNE.foeCrit, damage: 0, guarded: b.braced, hp: b.hp, index: i };
        if (ev.hit) {
          landed++;
          ev.damage = Math.max(1, Math.round((k.raw * roll(g) - k.armor) * (ev.crit ? 1.5 : 1) * (b.braced ? TUNE.guard : 1)));
          ev.damage = Math.min(ev.damage, b.hp);
          b.hp -= ev.damage;
          ev.hp = b.hp;
          b.damageTaken += ev.damage;
          r.damageTaken += ev.damage;
          ev.log = (ev.crit ? 'Critical! ' : '') + foe.name + ': ' + noun + ' for ' + ev.damage + (b.braced ? ', guarded.' : '.');
        } else { ev.crit = false; ev.log = foe.name + ' misses.'; }
        events.push(ev);
      }
      // A clean miss, or a heavy blow met with a brace, leaves them open.
      if (b.hp > 0 && (landed === 0 || (intent === 'heavy' && b.braced))) {
        b.open = true;
        events.push({ type: 'open', who: 'foe', log: landed === 0 ? 'An opening!' : foe.name + ' stumbles off your guard. An opening!' });
      }
    }

    if (b.hp <= 0) {
      b.phase = 'over';
      b.result = 'lost';
      events.push({ type: 'ko', who: 'player', log: 'You see the sky. It is a nice sky.' });
      return events;
    }
    b.braced = false;
    b.offBalance = false;
    b.stamina = Math.min(maxStamina(g), b.stamina + TUNE.turnStamina);
    b.spirit = Math.min(maxSpirit(g), b.spirit + TUNE.turnSpirit);
    if (b.turn === TUNE.restlessTurn) events.push({ type: 'restless', who: 'foe', log: 'The crowd grows restless. ' + foe.name + ' obliges.' });
    b.phase = 'player';
    plan(b);
    return events;
  }

  function yieldBout(g, b) {
    if (b.phase === 'over') return false;
    b.phase = 'over';
    b.result = 'lost';
    b.yielded = true;
    g.records.yields++;
    return true;
  }

  // Pays out a finished bout exactly once and says what changed.
  function settle(g, b) {
    if (b.phase !== 'over' || b.settled) return null;
    b.settled = true;
    const foe = b.foe, r = g.records, won = b.result === 'won';
    const out = { won, champ: foe.champ, stage: foe.stage, exhibition: b.exhibition, yielded: !!b.yielded, gold: 0, xp: 0, tonics: 0, fee: 0,
      levels: 0, turns: b.turn, xpFrom: g.xp, levelFrom: g.level, crown: false, completed: false, record: false };
    if (won) {
      r.wins++;
      r.streak++;
      r.bestStreak = Math.max(r.bestStreak, r.streak);
      if (!r.fastestWin || b.turn < r.fastestWin) { out.record = r.wins > 1; r.fastestWin = b.turn; }
      if (!r.closestWin || b.hp < r.closestWin) r.closestWin = b.hp;
      if (b.damageTaken === 0) r.flawless++;
      out.gold = b.exhibition ? Math.round(foe.gold * .4) : foe.gold;
      out.xp = b.exhibition ? 0 : foe.xp;
      if (b.exhibition) r.exhibitions++;
      else {
        g.progress = Math.min(TOTAL_BOUTS, g.progress + 1);
        g.study = 0;
        if (foe.champ) {
          out.crown = true;
          out.tonics = Math.min(MAX_TONICS - g.potions, 2);
          g.potions += out.tonics;
          g.crownTurns[foe.stage] = b.turn;
        }
        g.completed = g.progress === TOTAL_BOUTS;
        out.completed = g.completed;
      }
      g.gold += out.gold;
      r.goldEarned += out.gold;
    } else {
      r.losses++;
      r.streak = 0;
      if (!b.exhibition) {
        if (!b.yielded && b.turn >= 4) g.study++;
        out.fee = healerFee(g);
        g.gold -= out.fee;
        // Yielding teaches nothing; being beaten does.
        out.xp = b.yielded || b.turn < 4 ? 0 : Math.round(foe.xp * TUNE.lossXp);
        // The healer never sends anyone back without two tonics, so a bad run cannot starve you.
        if (g.potions < 2) { out.tonics = 2 - g.potions; g.potions = 2; }
      }
    }
    g.xp += out.xp;
    while (g.xp >= nextXp(g) && g.level < 100) {
      g.xp -= nextXp(g);
      g.level++;
      g.points += 3;
      out.levels++;
    }
    return out;
  }

  /* ---------- saves ---------- */

  const intIn = (x, lo, hi) => isInt(x) && x >= lo && x <= hi;

  /*
   * Turns whatever was in storage into a playable gladiator, or null.
   * Identity and progress must make sense or the save is rejected; everything
   * else is repaired to the nearest legal value.
   */
  function validateSave(data) {
    let d = data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return null; } }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    if (d.version !== 1 && d.version !== SAVE_VERSION) return null;
    if (typeof d.name !== 'string' || !intIn(d.progress, 0, TOTAL_BOUTS)) return null;
    if (!d.stats || typeof d.stats !== 'object') return null;
    if (!D.STAT_ORDER.every(k => intIn(d.stats[k], 1, 400))) return null;
    if (!intIn(d.level, 1, 100)) return null;

    const fix = (x, lo, hi, or) => (typeof x === 'number' && isFinite(x) ? clamp(Math.floor(x), lo, hi) : or);
    const g = newGladiator({ name: d.name, seed: fix(d.seed, 0, 4294967295, 719883) });
    g.color = fix(d.color, 0, D.COLORS.length - 1, 0);
    g.skin = fix(d.skin, 0, D.SKINS.length - 1, 0);
    g.hair = fix(d.hair, 0, D.HAIRS.length - 1, 0);
    D.STAT_ORDER.forEach(k => { g.stats[k] = Math.max(4, d.stats[k]); });
    g.level = d.level;
    g.progress = d.progress;
    g.points = fix(d.points, 0, 300, 0);
    g.gold = fix(d.gold, 0, 1e9, 0);
    g.study = fix(d.study, 0, 99, 0);
    g.xp = fix(d.xp, 0, nextXp(g) - 1, 0);
    g.potions = fix(d.potions, 0, MAX_TONICS, 1);
    const tiers = list => {
      const seen = [0];
      if (Array.isArray(list)) list.forEach(t => { if (intIn(t, 0, 9) && seen.indexOf(t) < 0) seen.push(t); });
      return seen.sort((a, b) => a - b);
    };
    g.ownedW = tiers(d.ownedW);
    g.ownedA = tiers(d.ownedA);
    g.weapon = g.ownedW.indexOf(d.weapon) >= 0 ? d.weapon : g.ownedW[g.ownedW.length - 1];
    g.armor = g.ownedA.indexOf(d.armor) >= 0 ? d.armor : g.ownedA[g.ownedA.length - 1];
    g.completed = g.progress === TOTAL_BOUTS;
    g.lessons = d.lessons === true || g.progress > 0;
    if (Array.isArray(d.crownTurns)) {
      for (let i = 0; i < Math.floor(g.progress / 4); i++) g.crownTurns[i] = fix(d.crownTurns[i], 0, 9999, 0);
    }
    const old = d.records && typeof d.records === 'object' ? d.records : { wins: d.wins, losses: d.losses };
    Object.keys(g.records).forEach(k => { g.records[k] = fix(old[k], 0, 1e12, 0); });
    g.records.wins = Math.max(g.records.wins, g.progress);
    return g;
  }

  const DEFAULT_SETTINGS = { version: 1, music: .6, sfx: .8, haptics: true, reducedMotion: false, brisk: false };

  function validateSettings(data, defaults) {
    let d = data;
    const out = Object.assign({}, DEFAULT_SETTINGS, defaults || {});
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
    if (!d || typeof d !== 'object') return out;
    ['music', 'sfx'].forEach(k => { if (typeof d[k] === 'number' && isFinite(d[k])) out[k] = clamp(d[k], 0, 1); });
    ['haptics', 'reducedMotion', 'brisk'].forEach(k => { if (typeof d[k] === 'boolean') out[k] = d[k]; });
    return out;
  }

  return {
    SAVE_VERSION, TOTAL_BOUTS, MAX_TONICS, TONICS_PER_BOUT, TUNE, clamp, rng, cleanName, newGladiator, newRecords,
    maxHp, maxStamina, maxSpirit, maxArrows, weaponPower, armorValue, defense, nextXp, mendAmount, tonicAmount,
    tonicPrice, healerFee, gearPrice, gearGate, crownsNeeded, gearOffer, takeGear, buyTonic, spendPoint,
    opponent, createBout, plan, intentDamage, preview, blocked, legal, playerAct, enemyAct, yieldBout, settle,
    validateSave, validateSettings, DEFAULT_SETTINGS
  };
})(typeof module !== 'undefined' ? require('./data.js') : ALData);
if (typeof module !== 'undefined') module.exports = ALLogic;
