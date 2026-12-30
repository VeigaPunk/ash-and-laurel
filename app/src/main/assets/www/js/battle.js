'use strict';
/*
 * battle.js: the combat screen. Takes taps, asks logic.js what happens, has the
 * arena act it out, and moves the bars at the instant each blow lands.
 */
const ALBattle = (function (D, L, F, U) {
  const { $, btn, iconBtn, icon, esc, meter } = U;

  // Touch layout, bottom row nearest the thumb.
  const GRID = ['bow', 'magic', 'heal', 'retreat', 'advance', 'potion', 'quick', 'heavy', 'guard'];
  const NAME = { quick: 'Quick strike', heavy: 'Heavy strike', bow: 'Arrow', magic: 'Ember bolt', heal: 'Mend', retreat: 'Retreat', advance: 'Advance', potion: 'Tonic', guard: 'Brace' };
  const KIND = { quick: 'steel', heavy: 'steel', bow: 'wood', magic: 'fire', heal: 'light', potion: 'light', retreat: 'stance', advance: 'stance', guard: 'stance' };
  const DANGER = { heavy: 'grave', twin: 'warn', strike: 'warn', arrow: 'warn', ember: 'grave' };

  let g = null, b = null, arena = null, hooks = null, live = false, seen = {}, lesson = null, logs = [], shown = {};

  function start(ctx) {
    g = ctx.g; b = ctx.bout; arena = ctx.arena; hooks = ctx;
    live = true; lesson = null; logs = [];
    if (!g.lessons && !g.progress && !b.exhibition) seen = {}; else seen = null;
    shown = { hp: b.hp, foeHp: b.foeHp };
    const o = b.foe, crown = D.CROWNS[o.stage];
    U.mount('combat', '<header class="bar">' + iconBtn('pause', 'pause', 'Pause') + '<div class="bar-title"><p class="eyebrow">' + crown.name + '</p><h2>' + (b.exhibition ? 'Rematch' : o.champ ? 'Champion bout' : 'Qualifier ' + (o.bout + 1) + ' of 3') + '</h2></div><span class="turns" id="turns"></span></header>' +
      '<section class="plates"><div class="plate me"><b class="name">' + esc(g.name) + '</b><div id="p-hp"></div><div id="p-st"></div><div id="p-sp"></div></div>' +
      '<div class="plate foe"><b class="name' + (o.name.length > 17 ? ' long' : '') + '">' + esc(o.name) + '</b><div id="f-hp"></div><div class="states" id="f-state"></div></div></section>' +
      '<section class="arena"><div id="slot"></div><div id="lesson" hidden></div><div class="range" id="range"></div><div class="move" id="move"></div></section>' +
      '<section class="tell" id="tell"></section><div class="sr-only" id="tell-live" role="status" aria-live="polite"></div><section class="log" id="log" role="log" aria-live="polite" aria-relevant="additions"></section>' +
      '<section class="grid" id="grid">' + GRID.map(k => '<button type="button" class="act ' + KIND[k] + '" id="act-' + k + '" data-act="play:' + k + '"><span class="act-top">' + icon(k) + '<em></em></span><b>' + NAME[k] + '</b><small></small></button>').join('') + '</section>');
    ['p-hp', 'p-st', 'p-sp', 'f-hp'].forEach((id, i) => { $(id).innerHTML = meter(['hp', 'st', 'sp', 'hp foe'][i], 1, 1, ''); });
    write('The gates open. ' + o.name + ' waits at range 2.');
    refresh();
  }

  function setMeter(id, value, max, label) {
    const m = $(id); if (!m) return;
    const p = Math.max(0, Math.min(100, 100 * value / max)) + '%', el = m.firstChild;
    el.children[0].style.width = p; el.children[1].style.width = p; el.children[2].textContent = label;
    el.setAttribute('aria-label', label);
    if (id === 'p-hp') el.classList.toggle('low', value < max * .3);
  }
  function write(text) {
    if (!text) return;
    logs.unshift(text);
    logs = logs.slice(0, 5);
    const el = $('log');
    if (!el) return;
    const p = document.createElement('p');
    p.textContent = text;
    el.insertBefore(p, el.firstChild);
    if (el.children.length > 5) el.removeChild(el.lastChild);
  }

  function bars() {
    const hp = L.maxHp(g);
    setMeter('p-hp', shown.hp, hp, shown.hp + ' / ' + hp);
    setMeter('p-st', b.stamina, L.maxStamina(g), b.stamina + ' stamina');
    setMeter('p-sp', b.spirit, L.maxSpirit(g), b.spirit + ' spirit');
    setMeter('f-hp', shown.foeHp, b.foe.hp, shown.foeHp + ' / ' + b.foe.hp);
    arena.setTired('player', shown.hp < hp * .3);
    arena.setTired('foe', shown.foeHp < b.foe.hp * .25);
  }

  function detail(k) {
    const why = L.blocked(g, b, k);
    const T = L.TUNE, cost = { quick: '+' + T.quickGain, heavy: '−' + T.heavyCost, bow: '×' + b.arrows, magic: '−' + T.boltCost, heal: '−' + T.mendCost, potion: '×' + Math.min(g.potions, L.TONICS_PER_BOUT - b.tonicsUsed), advance: '+10', retreat: '+8', guard: '+' + T.braceStamina }[k];
    let sub = why;
    if (!why || why === 'Wait') {
      if (k === 'quick' || k === 'heavy' || k === 'bow' || k === 'magic') { const p = L.preview(g, b, k); sub = p.average + ' · ' + Math.round(p.chance * 100) + '%'; } else if (k === 'heal') sub = 'heals ' + Math.min(L.mendAmount(g), L.maxHp(g) - b.hp);
      else if (k === 'potion') sub = 'heals ' + Math.min(L.tonicAmount(g), L.maxHp(g) - b.hp);
      else sub = { advance: 'to range ' + Math.max(1, b.range - 1), retreat: 'to range ' + Math.min(3, b.range + 1), guard: 'blocks 62%' }[k];
    }
    return { why, cost, sub };
  }

  function grid() {
    if (!live || !$('grid')) return;
    const mine = b.phase === 'player' && !arena.busy;
    $('grid').classList.toggle('waiting', !mine);
    GRID.forEach(k => {
      const el = $('act-' + k), d = detail(k), off = !mine || (!!d.why && d.why !== 'Wait');
      el.disabled = off;
      el.classList.toggle('hint', !!lesson && lesson.focus === k && !off);
      el.querySelector('em').textContent = d.cost;
      el.querySelector('small').textContent = d.sub;
    });
  }
  function refresh() {
    if (!live || !$('grid')) return;
    bars();
    const mine = b.phase === 'player' && !arena.busy;
    $('turns').innerHTML = '<small>Turn</small><b>' + (b.turn + (mine ? 1 : 0)) + '</b>';
    grid();
    range();
    const move = $('move');
    move.textContent = b.phase === 'over' ? '' : mine ? 'Your move' : 'Their move';
    move.className = 'move' + (mine ? ' mine' : '');
    states();
    if (mine) { tell(); teach(); }
  }
  function range() { const r = arena.range; $('range').innerHTML = 'Range ' + r + ' <i class="on"></i><i class="' + (r > 1 ? 'on' : '') + '"></i><i class="' + (r > 2 ? 'on' : '') + '"></i>'; }
  function states() {
    const el = $('f-state'); if (!el) return;
    el.innerHTML = '<span class="chip-s">' + D.STYLES[b.foe.style].name + '</span>' + (b.shielded ? '<span class="chip-s cold">Shield up</span>' : '') + (b.open ? '<span class="chip-s hot">Open</span>' : '') + (b.rallied ? '<span class="chip-s ember">Second wind</span>' : '');
  }
  function tell() {
    const i = b.intent, info = D.INTENTS[i], dmg = L.intentDamage(g, b);
    const advice = b.shielded ? 'Shield raised: crack it with a heavy strike, or cast.' : b.open ? 'Off balance! Your next attack hits a third harder.' : dmg >= b.hp ? 'That could finish you. Brace, mend, or finish first.' : info.advice;
    const word = { advance: 'advance', strike: 'strike', heavy: 'strike heavily', twin: 'strike twice', arrow: 'loose an arrow', ember: 'cast ember', shield: 'raise a shield', stepback: 'step back', gather: 'gather embers' }[i];
    const el = $('tell');
    el.className = 'tell ' + (DANGER[i] || 'calm') + (dmg >= b.hp ? ' deadly' : '');
    el.innerHTML = '<span class="disc">' + icon(i) + '</span><div><b><small>Next, they</small> ' + word + '</b><p>' + advice + '</p></div>' + (dmg ? '<strong aria-label="about ' + dmg + ' damage">' + dmg + '<small>damage</small></strong>' : '<strong class="none"><small>no blow</small></strong>');
    const liveEl = $('tell-live'), summary = 'Next, they ' + word + (dmg ? ' for about ' + dmg + ' damage.' : ', no blow.');
    if (liveEl && liveEl.textContent !== summary) liveEl.textContent = summary;
  }

  /* ---------- first-bout lessons ---------- */
  function teach() {
    lesson = null;
    if (seen) {
      const pick = (id, text, focus) => { if (!lesson && !seen[id]) lesson = { id, text, focus }; };
      if (b.shielded) pick('shield', 'Shield up. A heavy strike cracks it; ember slips past it.', b.stamina >= 24 && b.range === 1 ? 'heavy' : 'magic');
      if (b.intent === 'shield') pick('free', 'They will raise a shield: a free turn for you. Strike heavily.', b.stamina >= 24 ? 'heavy' : 'guard');
      if (b.hp < L.maxHp(g) * .5) pick('tonic', 'Bleeding is permitted. A tonic gives back over half your health.', 'potion');
      if (b.range > 1) pick('range', 'Blades reach range 1. They stand at ' + b.range + '. Advance, guard up.', 'advance');
      if (b.range === 1) pick('quick', 'Below is their next move. Now strike: buttons show damage and hit chance.', 'quick');
      if (b.stamina < 24) pick('brace', 'Out of breath? Brace restores 24 stamina and softens their next hit.', 'guard');
    }
    const el = $('lesson');
    el.hidden = !lesson;
    el.innerHTML = lesson ? '<p>' + lesson.text + '</p>' + btn('Skip', 'skip-lessons', { cls: 'slim', label: 'Skip lessons' }) : '';
    GRID.forEach(k => $('act-' + k).classList.toggle('hint', !!lesson && lesson.focus === k && !$('act-' + k).disabled));
  }
  function skipLessons() { seen = null; g.lessons = true; hooks.save(); refresh(); }

  /* ---------- turns ---------- */
  function play(kind) {
    if (!live || arena.busy || b.phase !== 'player') return false;
    const why = L.blocked(g, b, kind);
    if (why) { hooks.fx('deny'); return false; }
    if (lesson) { seen[lesson.id] = true; }
    lesson = null; $('lesson').hidden = true;
    hooks.fx('tap'); hooks.buzz('tick');
    const tonic = kind === 'potion';
    arena.relax('player');
    const events = L.playerAct(g, b, kind);
    if (tonic) hooks.save(); // a tonic drunk stays drunk
    act(events, () => {
      arena.relax('foe');
      if (b.phase === 'over') return finish();
      arena.after(.12, () => {
        if (!live) return;
        const reply = L.enemyAct(g, b);
        act(reply, () => {
          arena.relax('player');
          if (b.phase === 'over') return finish();
          refresh();
        });
        refresh();
      });
    });
    refresh();
    return true;
  }
  function act(events, done) {
    arena.play(events, {
      begin(ev) { if (ev.type !== 'attack') write(ev.log); if (ev.type === 'offbalance') tell(); },
      impact(ev) {
        if (!live) return;
        if (ev.type === 'attack') { write(ev.log); if (ev.who === 'player') shown.foeHp = ev.hp; else shown.hp = ev.hp; }
        if (ev.type === 'heal') shown.hp = ev.hp;
        if (ev.type === 'move') range();
        bars(); states(); grid();
      }
    }, () => { if (live) done(); });
  }
  function finish() {
    if (!live) return;
    refresh();
    live = false;
    arena.after(.35, () => hooks.done());
  }
  function yieldNow() { live = false; L.yieldBout(g, b); }
  function stop() { live = false; }

  return { start, play, refresh, skipLessons, yieldNow, stop, GRID, get bout() { return b; }, get live() { return live; } };
})(ALData, ALLogic, ALFighter, ALUI);
