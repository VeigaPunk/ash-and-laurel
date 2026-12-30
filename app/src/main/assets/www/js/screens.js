'use strict';
/*
 * screens.js: every screen except the bout itself, as functions from game
 * state to HTML. The shared canvas is dropped into whichever element has
 * id="slot" after a screen is mounted.
 */
const ALScreens = (function (D, L, A, F, U) {
  const { btn, iconBtn, icon, esc, num, plural, heading, meter, rule } = U;
  const STYLE_ICON = { guard: 'guard', nimble: 'twin', ranged: 'bow', heavy: 'heavy', mage: 'magic' };
  const slot = cls => '<div class="stage ' + (cls || '') + '"><div id="slot"></div>';

  function crest() {
    return '<img class="crest" alt="" src="' + A.toUrl('crest', 260, (c, s) => { A.laurel(c, s / 2, s / 2 - 4, s * .36, '#d2aa62', .8); A.flame(c, s / 2, s / 2 + 2, s * .2, '#d9623a', '#ffd48a'); }) + '">';
  }

  /* ---------- title ---------- */
  function title(save) {
    const where = save ? (save.completed ? 'All twenty crowns' : D.CROWNS[Math.floor(save.progress / 4)].name) : '';
    U.mount('title', slot('full') + '</div><div class="title-top">' + crest() +
      '<h1>Ash <em>&amp;</em> Laurel</h1><p class="tag">The Twenty Crowns</p></div><div class="title-bottom">' +
      (save ? btn('Continue', 'continue', { cls: 'primary big wide', sub: esc(save.name) + ', level ' + save.level + ' · ' + where }) : '<p class="lead">One hopeful. Twenty crowns. Eighty duels between the dust and the throne.</p>') +
      btn(save ? 'New gladiator' : 'Make your challenger', 'new', { cls: (save ? '' : 'primary big ') + 'wide' }) +
      '<div class="pair">' + btn('Handbook', 'help', { icon: 'book' }) + btn('Settings', 'settings', { icon: 'gear' }) + '</div></div>');
  }

  /* ---------- creation ---------- */
  function create(d) {
    const stat = k => '<div class="stat"><div class="stat-text"><b>' + D.STATS[k].name + '</b><small>' + D.STATS[k].desc + '</small></div>' +
      iconBtn('minus', 'draft-minus:' + k, 'Less ' + D.STATS[k].name, d.stats[k] <= 4 ? 'off' : '', d.stats[k] <= 4) + '<strong>' + d.stats[k] + '</strong>' + iconBtn('plus', 'draft-plus:' + k, 'More ' + D.STATS[k].name, d.points < 1 ? 'off' : '', d.points < 1) + '</div>';
    const choice = (act, i, on, label, inner, style) => '<button type="button" class="swatch' + (on ? ' on' : '') + '" data-act="' + act + ':' + i + '" aria-label="' + label + '" aria-pressed="' + on + '"' + (style ? ' style="' + style + '"' : '') + '>' + inner + '</button>';
    U.mount('create', '<header class="bar">' + iconBtn('back', 'back', 'Back') + '<div class="bar-title"><p class="eyebrow">Every legend starts unremarkable</p><h2>Make your challenger</h2></div></header>' +
      '<div class="scroll"><div class="create-top">' + slot('preview') + '</div></div>' +
      '<div class="looks"><fieldset><legend>Colors</legend><div class="swatches">' + D.COLORS.map((c, i) => choice('color', i, d.color === i, c.name, d.color === i ? icon('check') : '', 'background:' + c.hex)).join('') + '</div></fieldset>' +
      '<fieldset><legend>Skin</legend><div class="swatches">' + D.SKINS.map((c, i) => choice('skin', i, d.skin === i, D.SKIN_NAMES[i], d.skin === i ? icon('check') : '', 'background:' + c + ';color:#2a2026')).join('') + '</div></fieldset>' +
      '<fieldset><legend>Hair</legend><div class="chips">' + D.HAIRS.map((h, i) => '<button type="button" class="chip' + (d.hair === i ? ' on' : '') + '" data-act="hair:' + i + '" aria-pressed="' + (d.hair === i) + '">' + h + '</button>').join('') + '</div></fieldset></div>' +
      '<label class="field"><span>What shall the crowd call you?</span><div class="name-row"><input id="name" type="text" maxlength="16" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="' + esc(d.name) + '">' + iconBtn('dice', 'dice', 'Suggest a name') + '</div></label>' +
      '<div class="points"><span>' + (d.points ? '<b>' + plural(d.points, 'point') + '</b> left to place' : 'All points placed') + '</span></div>' +
      '<div class="chips four">' + D.PRESETS.map(p => '<button type="button" class="chip' + (D.STAT_ORDER.every(k => p.stats[k] === d.stats[k]) ? ' on' : '') + '" data-act="preset:' + p.id + '">' + p.name + '</button>').join('') + '</div>' +
      '<div class="stats">' + D.STAT_ORDER.map(stat).join('') + '</div>' +
      '<p class="fine">Any build can take all twenty crowns. Might favors blades, Finesse arrows, Spirit ember and mending. Vigor favors breathing.</p></div>' +
      '<footer class="foot">' + btn(d.points ? 'Place ' + plural(d.points, 'more point') : 'Begin your story', 'begin', { cls: 'primary big wide', disabled: d.points > 0 }) + '</footer>');
  }

  /* ---------- shared header and tabs ---------- */
  function header(g) {
    return '<header class="bar purse"><div class="who"><b>' + esc(g.name) + '</b><small>Level ' + g.level + '</small>' + meter('xp', g.xp, L.nextXp(g)) + '</div>' +
      '<span class="coin" aria-label="' + g.gold + ' gold">' + icon('coin') + num(g.gold) + '</span><span class="coin tonic" aria-label="' + g.potions + ' of 5 tonics">' + icon('potion') + g.potions + '/5</span>' + iconBtn('gear', 'settings', 'Settings') + '</header>';
  }
  function tabs(on, g) {
    const t = (id, name, glyph, dot) => '<button type="button" class="tab' + (on === id ? ' on' : '') + '" data-act="go:' + id + '"' + (on === id ? ' aria-current="page"' : '') + '>' + icon(glyph) + '<span>' + name + '</span>' + (dot ? '<i class="dot"></i>' : '') + '</button>';
    const bargain = ['W', 'A'].some(k => { for (let i = (k === 'W' ? g.weapon : g.armor) + 1; i < 10; i++) if (L.gearOffer(g, k, i).state === 'buy') return true; return false; });
    return '<nav class="tabs">' + t('hub', 'Quarter', 'tent', g.points > 0) + t('shop', 'Smithy', 'anvil', bargain) + t('crowns', 'Crowns', 'crown') + t('records', 'Records', 'scroll') + '</nav>';
  }
  function statGrid(g, act) {
    return '<div class="stats' + (g.points ? ' spending' : '') + '">' + D.STAT_ORDER.map(k => '<div class="stat"><div class="stat-text"><b>' + D.STATS[k].name + '</b><small>' + D.STATS[k].desc + '</small></div><strong>' + g.stats[k] + '</strong>' +
      (g.points ? iconBtn('plus', act + ':' + k, 'Add a point to ' + D.STATS[k].name, 'gold') : '') + '</div>').join('') + '</div>';
  }
  function pips(n) { let s = ''; for (let i = 0; i < 4; i++) s += '<i class="' + (i < n ? 'won' : i === n ? 'now' : '') + (i === 3 ? ' champ' : '') + '"></i>'; return '<span class="pips" aria-label="' + n + ' of 4 bouts won">' + s + '</span>'; }

  /* ---------- the quarter ---------- */
  function hub(g) {
    const done = g.completed, o = L.opponent(g.progress), crown = D.CROWNS[o.stage];
    const card = done
      ? '<div class="next"><p class="eyebrow">A story worthy of the stones</p><h2>Twenty crowns. One name.</h2><p>The throne is yours and it is not very comfortable. Any champion will grant you a rematch from the Crowns page.</p>' + btn('Choose a rematch', 'go:crowns', { cls: 'primary big wide', icon: 'crown' }) + '</div>'
      : '<div class="next"><div class="next-head"><div><p class="eyebrow">' + (o.champ ? 'Champion bout' : 'Qualifying bout ' + (o.bout + 1) + ' of 3') + '</p><h2>' + o.name + '</h2></div>' + pips(o.bout) + '</div>' +
        '<p class="traits"><span class="tag-chip">' + icon(STYLE_ICON[o.style]) + D.STYLES[o.style].name + '</span><span>' + icon('heart') + o.hp + '</span><span>' + icon('strike') + 'hits for ' + Math.max(1, o.power - L.defense(g)) + '</span></p>' +
        '<p class="tell-line">' + D.STYLES[o.style].tell + (g.study ? ' <b>You have studied them: +' + Math.round(Math.min(L.TUNE.studyMax, g.study) * L.TUNE.studyStep * 100) + '% damage.</b>' : '') + '</p>' +
        btn(o.champ ? 'Face the champion' : 'Enter the arena', 'fight', { cls: 'primary big wide', icon: 'strike' }) + '</div>';
    U.mount('hub', header(g) + '<div class="scroll"><section class="card arena-card">' + slot('duel') + '<div class="plaque"><img alt="" src="' + A.emblemUrl(crown.emblem, '#f3dfae') + '"><span><b>' + crown.name + '</b><small>' + crown.place + '</small></span></div></div>' + card + '</section>' +
      '<section class="card"><div class="card-head"><h3>Your fighting chance</h3>' + (g.points ? '<span class="badge">' + plural(g.points, 'point') + ' to spend</span>' : '<span class="fine">' + g.xp + '/' + L.nextXp(g) + ' to level ' + (g.level + 1) + '</span>') + '</div>' + statGrid(g, 'spend') +
      '<div class="derived"><span>' + icon('heart') + '<b>' + L.maxHp(g) + '</b>health</span><span>' + icon('lung') + '<b>' + L.maxStamina(g) + '</b>stamina</span><span>' + icon('spirit') + '<b>' + L.maxSpirit(g) + '</b>spirit</span><span>' + icon('bow') + '<b>' + L.maxArrows(g) + '</b>arrows</span></div></section>' +
      '<section class="card loadout"><button type="button" class="gear-mini" data-act="shop-tab:W"><img alt="" src="' + A.weaponUrl(g.weapon) + '"><span><small>Weapon</small><b>' + D.WEAPONS[g.weapon].name + '</b><em>Power ' + L.weaponPower(g.weapon) + '</em></span></button>' +
      '<button type="button" class="gear-mini" data-act="shop-tab:A"><img alt="" src="' + F.armorUrl(g.armor, D.SKINS[g.skin], D.COLORS[g.color].hex) + '"><span><small>Armor</small><b>' + D.ARMOR[g.armor].name + '</b><em>Turns ' + L.defense(g) + ' damage</em></span></button></section>' +
      '<section class="pair">' + btn('Handbook', 'help', { icon: 'book' }) + btn('Save &amp; title', 'title', { icon: 'back' }) + '</section></div>' + tabs('hub', g));
  }

  /* ---------- the smithy ---------- */
  function shop(g, tab) {
    const kind = tab === 'A' ? 'A' : 'W', list = kind === 'W' ? D.WEAPONS : D.ARMOR, word = kind === 'W' ? 'Power' : 'Armor';
    const price = L.tonicPrice(g), full = g.potions >= L.MAX_TONICS;
    const rows = list.map((item, t) => {
      const o = L.gearOffer(g, kind, t), pic = kind === 'W' ? A.weaponUrl(t) : F.armorUrl(t, D.SKINS[g.skin], D.COLORS[g.color].hex);
      const delta = o.state === 'equipped' ? '' : '<em class="' + (o.delta > 0 ? 'up' : 'down') + '">' + (o.delta > 0 ? '+' : '−') + Math.abs(o.delta) + '</em>';
      const button = o.state === 'equipped' ? '<span class="worn">' + icon('check') + 'Equipped</span>'
        : o.state === 'owned' ? btn('Equip', 'gear:' + kind + t)
        : o.delta < 0 && (o.state === 'buy' || o.state === 'poor') ? '<span class="locked">Outclassed</span>'
        : o.state === 'locked' ? '<span class="locked">' + icon('lock') + 'After ' + plural(o.crowns, 'crown') + '</span>'
        : btn(num(o.price), 'gear:' + kind + t, { cls: o.state === 'buy' ? 'primary' : 'poor', icon: 'coin', label: 'Buy ' + item.name + ' for ' + o.price + ' gold' });
      return '<li class="item ' + o.state + '"><img alt="" src="' + pic + '"><div><h3>' + item.name + '</h3><p>' + item.note + '</p><span class="val">' + word + ' ' + o.value + delta + (o.state === 'poor' && o.delta > 0 ? '<i>' + num(o.price - g.gold) + ' gold short</i>' : '') + '</span></div>' + button + '</li>';
    }).join('');
    U.mount('shop', header(g) + '<div class="scroll">' + heading('Honest steel. Questionable warranties.', 'The Ashen Smithy') +
      '<section class="card tonic-card"><span class="disc big">' + icon('potion') + '</span><div><h3>Restorative tonic</h3><p>Heals ' + L.tonicAmount(g) + '. Two to a bout.</p><span class="flasks">' + [0, 1, 2, 3, 4].map(i => '<i class="' + (i < g.potions ? 'on' : '') + '"></i>').join('') + '</span></div>' +
      (full ? '<span class="worn">' + icon('check') + 'Full</span>' : btn(num(price), 'tonic', { cls: g.gold >= price ? 'primary' : 'poor', icon: 'coin', label: 'Buy a tonic for ' + price + ' gold' })) + '</section>' +
      '<div class="segment" role="tablist"><button type="button" role="tab" aria-selected="' + (kind === 'W') + '" data-act="shop-tab:W">Weapons</button><button type="button" role="tab" aria-selected="' + (kind === 'A') + '" data-act="shop-tab:A">Armor</button></div>' +
      '<ul class="items">' + rows + '</ul><p class="fine center">Purchases equip at once. New tiers open every two crowns.' + (kind === 'W' ? '<br>A better weapon also helps arrows and ember, a little.' : '') + '</p></div>' + tabs('shop', g));
  }

  /* ---------- the ladder ---------- */
  function crowns(g) {
    const stage = Math.floor(g.progress / 4);
    U.mount('crowns', header(g) + '<div class="scroll">' + heading(plural(stage, 'crown') + ' of twenty', 'The long road up') + '<ol class="ladder">' +
      D.CROWNS.map((c, i) => {
        const done = i < stage, now = i === stage && !g.completed;
        const turns = g.crownTurns[i];
        return '<li class="' + (done ? 'done' : now ? 'now' : 'ahead') + '"' + (now ? ' id="now"' : '') + '><span class="medal" style="--c:' + c.color + '"><img alt="" src="' + A.emblemUrl(c.emblem, done ? '#fff1cb' : now ? '#f3dfae' : '#8d8676') + '"></span>' +
          '<div><h3><small>' + (i + 1) + '</small>' + c.name + '</h3><p>' + (done ? c.champion + (turns ? ', beaten in ' + plural(turns, 'turn') : ', beaten') : now ? c.champion + ' is waiting' : c.champion) + '</p>' + (now ? pips(g.progress % 4) : '') + '</div>' +
          (done ? btn('Rematch', 'rematch:' + i, { cls: 'slim' }) : now ? btn('Fight', 'fight', { cls: 'slim primary' }) : '<span class="locked">' + icon('lock') + '</span>') + '</li>';
      }).join('') + '</ol><p class="fine center">Rematches pay part of the purse, cost nothing to lose and teach nothing new.</p></div>' + tabs('crowns', g));
  }

  /* ---------- records ---------- */
  function records(g) {
    const r = g.records, bouts = r.wins + r.losses, swings = r.hits + r.misses;
    const tile = (label, value, note) => '<div class="tile"><small>' + label + '</small><b>' + value + '</b>' + (note ? '<em>' + note + '</em>' : '') + '</div>';
    U.mount('records', header(g) + '<div class="scroll">' + heading('Kept by a clerk with opinions', 'Your records') +
      '<div class="tiles wide-first">' + tile('Bouts won', num(r.wins), bouts ? Math.round(100 * r.wins / bouts) + '% of ' + num(bouts) : 'The page is blank. For now.') + tile('Visits to the healer', num(r.losses), r.yields ? plural(r.yields, 'yield') + ' among them' : '') + tile('Best streak', num(r.bestStreak), r.streak ? 'Now at ' + r.streak : '') + '</div>' +
      '<h3 class="sub">In the arena</h3><div class="tiles">' + tile('Damage dealt', num(r.damageDealt)) + tile('Damage taken', num(r.damageTaken)) + tile('Biggest hit', num(r.biggestHit)) + tile('Accuracy', swings ? Math.round(100 * r.hits / swings) + '%' : '–') + tile('Critical hits', num(r.crits)) +
      tile('Fastest win', r.fastestWin ? plural(r.fastestWin, 'turn') : '–') + tile('Closest win', r.closestWin ? r.closestWin + ' health left' : '–') + tile('Untouched wins', num(r.flawless)) + '</div>' +
      '<h3 class="sub">Habits</h3><div class="tiles">' + tile('Turns taken', num(r.turns)) + tile('Arrows loosed', num(r.arrows)) + tile('Ember bolts', num(r.bolts)) + tile('Times braced', num(r.braces)) + tile('Health mended', num(r.healed)) + tile('Tonics drunk', num(r.tonics)) + tile('Gold earned', num(r.goldEarned)) + tile('Gold spent', num(r.goldSpent)) + '</div>' +
      '</div>' + tabs('records', g));
  }

  /* ---------- champion introduction ---------- */
  function champion(o, rematch) {
    const c = D.CROWNS[o.stage];
    U.mount('champion', slot('full') + '</div><div class="champ-top"><p class="eyebrow">' + (rematch ? 'A rematch' : 'The champion') + ' · ' + c.name + '</p></div>' +
      '<div class="champ-bottom"><h1>' + c.champion + '</h1><p class="epithet">' + c.epithet + '</p><blockquote>“' + c.quote + '”</blockquote><p class="traits"><span class="tag-chip">' + icon(STYLE_ICON[o.style]) + D.STYLES[o.style].name + '</span><span>' + icon('heart') + o.hp + '</span></p><p class="tell-line">' + D.STYLES[o.style].tell + '</p>' +
      btn('Face them', 'face', { cls: 'primary big wide', icon: 'strike' }) + btn('Not yet', 'back', { cls: 'wide ghost' }) + '</div>');
  }

  /* ---------- aftermath ---------- */
  function result(g, out, foe, line) {
    const won = out.won, crown = D.CROWNS[foe.stage];
    const reward = (glyph, label, value, cls) => '<li class="' + (cls || '') + '">' + icon(glyph) + '<span>' + label + '</span><b>' + value + '</b></li>';
    let list = '';
    if (won) {
      list += reward('coin', 'Purse', '+' + num(out.gold));
      if (out.xp) list += reward('spirit', 'Experience', '+' + out.xp);
      if (out.tonics) list += reward('potion', 'Tonics, courtesy of the marshals', '+' + out.tonics);
    } else {
      if (out.fee) list += reward('coin', 'Healer’s fee', '−' + out.fee, 'bad');
      if (out.xp) list += reward('spirit', 'Lessons learned', '+' + out.xp);
      if (out.tonics) list += reward('potion', 'Tonics from the healer', '+' + out.tonics);
      if (!out.exhibition && g.study) list += reward('eye', 'You have studied them', '+' + Math.round(Math.min(L.TUNE.studyMax, g.study) * L.TUNE.studyStep * 100) + '% damage');
    }
    list += reward('strike', 'Turns', out.turns + (out.record ? ', your fastest yet' : ''));
    U.mount('result ' + (won ? 'won' : 'lost'), slot('aftermath') + '</div><div class="scroll"><div class="result-head">' +
      (out.crown ? '<span class="medal large" style="--c:' + crown.color + '"><img alt="" src="' + A.emblemUrl(crown.emblem, '#fff1cb') + '"></span>' : '') +
      '<p class="eyebrow">' + (won ? (out.crown ? crown.name : out.exhibition ? 'For old times’ sake' : foe.name + ' yields') : (out.yielded ? 'You yield to ' + foe.name : foe.name + ' wins this time')) + '</p><h1>' + (won ? (out.crown ? 'Crown claimed.' : 'Victory.') : out.yielded ? 'Another day, then.' : 'Bloodied. Still standing.') + '</h1><p>' + line + '</p></div>' +
      '<ul class="rewards">' + list + '</ul>' +
      (g.points ? '<section class="card levelup"><div class="card-head"><h3>' + (out.levels ? 'Level ' + g.level : 'Points in hand') + '</h3><span class="badge">' + plural(g.points, 'point') + ' to spend</span></div>' + statGrid(g, 'spend') + '</section>' : '') +
      '</div><footer class="foot">' + (won
        ? (out.exhibition ? btn('Back to the crowns', 'go:crowns', { cls: 'primary big wide' }) : btn('Next bout', 'fight', { cls: 'big' }) + btn('To the quarter', 'go:hub', { cls: 'primary big' }))
        : btn('Try again', out.exhibition ? 'rematch:' + foe.stage : 'fight', { cls: 'primary big' }) + btn('To the quarter', 'go:hub', { cls: 'big' })) + '</footer>');
  }

  function ending(g) {
    const r = g.records;
    U.mount('ending', slot('full') + '</div><div class="ending-text"><p class="eyebrow">The twentieth crown</p><h1>The throne is yours, ' + esc(g.name) + '.</h1><p>The Regent of Embers bows, then hands you the broom. Twenty tournaments. Eighty victories. From dust to laurel, ' + (r.losses ? 'with ' + plural(r.losses, 'stop') + ' at the healer’s along the way' : 'and the healer never once got to meet you') + '.</p>' +
      '<ul class="rewards"><li>' + U.icon('strike') + '<span>Turns fought</span><b>' + num(r.turns) + '</b></li><li>' + U.icon('heavy') + '<span>Biggest hit</span><b>' + num(r.biggestHit) + '</b></li><li>' + U.icon('laurel') + '<span>Best streak</span><b>' + r.bestStreak + '</b></li></ul>' +
      btn('Return to the quarter', 'go:hub', { cls: 'primary big wide' }) + '</div>');
  }

  return { title, create, hub, shop, crowns, records, champion, result, ending, STYLE_ICON };
})(ALData, ALLogic, ALArt, ALFighter, ALUI);
