'use strict';
/*
 * data.js: every name, number table and line of prose in the game.
 * No behaviour lives here. Loaded as a classic script in the WebView and
 * with require() in Node (tests and simulation).
 */
const ALData = (function () {
  /*
   * The twenty crowns. Each entry carries its champion, the look of its arena
   * and the words used to introduce it.
   *   sky      top, middle, horizon
   *   light    what hangs in the sky: kind, x and y (0..1), radius, colour
   *   sand     lit and shaded floor
   *   stone    lit and shaded masonry
   *   backdrop silhouette family behind the stands (see scenery.js)
   *   weather  particle family drifting through the air
   *   champ    the champion's costume (see fighter.js)
   */
  const CROWNS = [
    {
      name: 'The Clay Cup', champion: 'Pell the Potter', style: 'guard', color: '#b87953',
      sky: ['#5f7f93', '#c9a489', '#f1d3a0'], light: { kind: 'sun', x: .78, y: .3, r: 15, color: '#ffe9b8' },
      sand: ['#d9ac73', '#b98452'], stone: ['#b98f6c', '#8a644c'], backdrop: 'kilns', weather: 'dust', emblem: 'cup',
      place: 'Held in a brickyard. The trophy leaks.',
      epithet: 'Shaper of the first wall you will meet',
      quote: 'I have been kicked by better mules. Mind the shelves.',
      champ: { head: 'pot', weapon: 0, armor: 1, skin: 1, cape: null, build: 1.08 }
    },
    {
      name: 'Saltwater Circuit', champion: 'Captain Brine', style: 'ranged', color: '#6b9eab',
      sky: ['#3f7189', '#8fb9bd', '#e8dcc0'], light: { kind: 'sun', x: .24, y: .26, r: 13, color: '#fff3d0' },
      sand: ['#dcc79a', '#b39b70'], stone: ['#9aa39c', '#6c7a7b'], backdrop: 'sea', weather: 'spray', emblem: 'wave',
      place: 'The tide keeps score. It is not always honest.',
      epithet: 'Has shot at gulls, storms and creditors',
      quote: 'Stand still, would you? The wind is doing half my work.',
      champ: { head: 'fin', weapon: 2, armor: 2, skin: 2, cape: '#3d6675', build: 1 }
    },
    {
      name: 'Copper Wreath', champion: 'Mara Copperhand', style: 'heavy', color: '#bb784e',
      sky: ['#4f4452', '#a8654c', '#f0b273'], light: { kind: 'sun', x: .68, y: .42, r: 19, color: '#ffd08a' },
      sand: ['#cf9660', '#a36a42'], stone: ['#a2745a', '#6f4a3e'], backdrop: 'foundry', weather: 'sparks', emblem: 'wreath',
      place: 'The foundry stays open during bouts. Bring water.',
      epithet: 'One hand of flesh, one of opinion',
      quote: 'This one is copper. Guess which one I will use.',
      champ: { head: 'goggles', weapon: 3, armor: 2, skin: 1, cape: null, build: 1.12 }
    },
    {
      name: 'Orchard Games', champion: 'Nettle of the Bough', style: 'nimble', color: '#8f9d5f',
      sky: ['#6d95a0', '#b9cba4', '#f3e6b2'], light: { kind: 'sun', x: .3, y: .3, r: 14, color: '#fff2bd' },
      sand: ['#c9b577', '#988453'], stone: ['#a5a07b', '#717356'], backdrop: 'orchard', weather: 'petals', emblem: 'leaf',
      place: 'Prizes include glory and a reasonable quantity of plums.',
      epithet: 'Never been caught. Rarely been seen eating',
      quote: 'You look like someone who climbs down slowly.',
      champ: { head: 'leafhood', weapon: 1, armor: 1, skin: 0, cape: '#5f7340', build: .94 }
    },
    {
      name: 'Glass Tournament', champion: 'Vey the Prism', style: 'mage', color: '#8995b6',
      sky: ['#5b6490', '#a9a7cb', '#ecd9dc'], light: { kind: 'sun', x: .62, y: .24, r: 12, color: '#fdf6ff' },
      sand: ['#d5cbc4', '#a69da6'], stone: ['#a9a8bf', '#75769a'], backdrop: 'spires', weather: 'glints', emblem: 'prism',
      place: 'Please do not lean on the walls.',
      epithet: 'Seven colours and a short temper',
      quote: 'I can see four of you from here. None of them win.',
      champ: { head: 'shards', weapon: 8, armor: 5, skin: 0, cape: '#6d78a6', build: .95 }
    },
    {
      name: 'The Iron Bell', champion: 'Bellwarden Orr', style: 'guard', color: '#92938e',
      sky: ['#4c535b', '#8b9190', '#cfc8b4'], light: { kind: 'haze', x: .5, y: .3, r: 22, color: '#e9e4d2' },
      sand: ['#bdae92', '#8c7f69'], stone: ['#8e8f89', '#5e625f'], backdrop: 'belltower', weather: 'dust', emblem: 'bell',
      place: 'It rings once for victory and twice for lunch.',
      epithet: 'Deaf in one ear, unmoved in both',
      quote: 'You will have to speak up. Or fall down. Either is clear.',
      champ: { head: 'bell', weapon: 3, armor: 3, skin: 1, cape: null, build: 1.16 }
    },
    {
      name: 'Saffron Crown', champion: 'Lady Mallow', style: 'nimble', color: '#cfab59',
      sky: ['#7f8f8c', '#e0b768', '#fbe3a0'], light: { kind: 'sun', x: .5, y: .4, r: 20, color: '#fff0b0' },
      sand: ['#e0bb6c', '#b08a45'], stone: ['#c4a26a', '#8d6f48'], backdrop: 'fields', weather: 'saffron', emblem: 'flower',
      place: 'Worth its weight in saffron, which is the problem.',
      epithet: 'Impeccable manners, terrible footwork to follow',
      quote: 'Do forgive me in advance. I dislike doing it after.',
      champ: { head: 'widehat', weapon: 4, armor: 4, skin: 2, cape: '#b98a34', build: .95 }
    },
    {
      name: 'The Cinder Ring', champion: 'Sootjaw', style: 'heavy', color: '#ad6855',
      sky: ['#2f2630', '#7b3b36', '#e07f49'], light: { kind: 'glow', x: .5, y: .62, r: 40, color: '#ff9a54' },
      sand: ['#8f6a5c', '#5f443f'], stone: ['#74584f', '#4a383a'], backdrop: 'volcano', weather: 'embers', emblem: 'flame',
      place: 'The floor is warm. The welcome is less so.',
      epithet: 'Eats coals. Complains about the seasoning',
      quote: 'Hrrm. Small. Good. Less to sweep.',
      champ: { head: 'ironjaw', weapon: 3, armor: 3, skin: 2, cape: null, build: 1.2 }
    },
    {
      name: 'Moonlit Trials', champion: 'Solenne Pale', style: 'mage', color: '#9594b0',
      sky: ['#171c36', '#3a4268', '#8a86a5'], light: { kind: 'moon', x: .7, y: .24, r: 20, color: '#f2eedb' },
      sand: ['#8e8ca1', '#62627c'], stone: ['#72748f', '#494c69'], backdrop: 'ruins', weather: 'fireflies', emblem: 'moon',
      place: 'Fought by moonlight, judged by memory.',
      epithet: 'Has not slept since the last eclipse',
      quote: 'Hush. The moon is watching, and it gossips.',
      champ: { head: 'crescent', weapon: 5, armor: 5, skin: 0, cape: '#4a4f7a', build: .95 }
    },
    {
      name: 'The Ivory Gate', champion: 'The Tusk Marshal', style: 'guard', color: '#b9af96',
      sky: ['#6f9ab3', '#bcd0cf', '#f5ead0'], light: { kind: 'sun', x: .8, y: .2, r: 14, color: '#fffbe6' },
      sand: ['#e3d3ae', '#b8a680'], stone: ['#d3c7a8', '#9c9079'], backdrop: 'arches', weather: 'dust', emblem: 'gate',
      place: 'Halfway to the throne. The stairs were a choice.',
      epithet: 'Opens the gate for one in a hundred',
      quote: 'Ninety-nine so far today. Do the sum.',
      champ: { head: 'tusks', weapon: 4, armor: 4, skin: 1, cape: '#8d8166', build: 1.15 }
    },
    {
      name: 'Harbor of Knives', champion: 'Kestrel Nine', style: 'ranged', color: '#7c9a9f',
      sky: ['#2f4454', '#6f8d92', '#d9b493'], light: { kind: 'sun', x: .2, y: .5, r: 17, color: '#ffd9a6' },
      sand: ['#b7a88b', '#827660'], stone: ['#7f8b89', '#53605f'], backdrop: 'masts', weather: 'mist', emblem: 'feather',
      place: 'Everything here is for sale, including the exits.',
      epithet: 'There were eight others. Do not ask',
      quote: 'I let go of the string a moment ago. You should duck.',
      champ: { head: 'feathers', weapon: 6, armor: 6, skin: 1, cape: '#3f5a62', build: .98 }
    },
    {
      name: 'Violet Procession', champion: 'Duchess Thistle', style: 'mage', color: '#a57fa6',
      sky: ['#3d2c50', '#8a5c86', '#eba98f'], light: { kind: 'sun', x: .42, y: .5, r: 18, color: '#ffd2b0' },
      sand: ['#b591a0', '#836377'], stone: ['#93738f', '#624a68'], backdrop: 'hills', weather: 'violets', emblem: 'thistle',
      place: 'A parade with a fight in the middle. Or the reverse.',
      epithet: 'Beautiful from a distance, which is the advice',
      quote: 'Everyone reaches for the flower. Nobody reads the stem.',
      champ: { head: 'thistle', weapon: 7, armor: 7, skin: 2, cape: '#6b3f73', build: .97 }
    },
    {
      name: 'The Brass Engine', champion: 'Clockwork Corin', style: 'guard', color: '#be9d62',
      sky: ['#4d5450', '#a08f68', '#ecd094'], light: { kind: 'haze', x: .6, y: .34, r: 24, color: '#ffe8ab' },
      sand: ['#c4a26c', '#8e7146'], stone: ['#a08250', '#6a5538'], backdrop: 'gears', weather: 'steam', emblem: 'gear',
      place: 'The arena turns. Slowly. It is considered a feature.',
      epithet: 'Wound twice daily, never twice the same way',
      quote: 'Tick. Your turn. Tock. It was a short one.',
      champ: { head: 'gear', weapon: 5, armor: 4, skin: 1, cape: null, build: 1.14 }
    },
    {
      name: 'Sunken Laurels', champion: 'Mirelord Fen', style: 'heavy', color: '#809878',
      sky: ['#32453f', '#6f8a72', '#c3c08f'], light: { kind: 'haze', x: .36, y: .36, r: 18, color: '#dfe2b4' },
      sand: ['#8d8d64', '#5f6446'], stone: ['#6f7f68', '#465446'], backdrop: 'marsh', weather: 'rain', emblem: 'reed',
      place: 'Former champions are honoured below. Quite far below.',
      epithet: 'Rules nine islands, six of them on Tuesdays',
      quote: 'Step closer. The ground likes to meet people.',
      champ: { head: 'reeds', weapon: 6, armor: 6, skin: 1, cape: '#4c6348', build: 1.2 }
    },
    {
      name: 'Crimson Jubilee', champion: 'Lady Cinnabar', style: 'nimble', color: '#b26d65',
      sky: ['#3a2338', '#9c4550', '#f2a071'], light: { kind: 'sun', x: .74, y: .48, r: 20, color: '#ffcf92' },
      sand: ['#cf9877', '#9b6452'], stone: ['#a86d62', '#6f4448'], backdrop: 'pennants', weather: 'confetti', emblem: 'fan',
      place: 'A birthday. Nobody will say whose.',
      epithet: 'Danced through three wars without spilling',
      quote: 'Follow my lead. It ends with you lying down.',
      champ: { head: 'fancrest', weapon: 7, armor: 7, skin: 0, cape: '#8d2f3c', build: .94 }
    },
    {
      name: 'The Starless Cup', champion: 'Night Herald', style: 'ranged', color: '#8288a6',
      sky: ['#08090f', '#171a2a', '#33334a'], light: { kind: 'eclipse', x: .5, y: .26, r: 19, color: '#cfd3ee' },
      sand: ['#6d6a7c', '#45435a'], stone: ['#55566d', '#33344a'], backdrop: 'ruins', weather: 'torches', emblem: 'eclipse',
      place: 'Someone put the stars out. The torches were extra.',
      epithet: 'Announces endings, in person',
      quote: 'I have come to tell you something. You will not hear it land.',
      champ: { head: 'veil', weapon: 8, armor: 5, skin: 2, cape: '#1f2238', build: 1.02 }
    },
    {
      name: 'The Gilded Trial', champion: 'Aurum the Hollow', style: 'guard', color: '#c5a15e',
      sky: ['#8a6a3c', '#e2b765', '#fff0bd'], light: { kind: 'sun', x: .5, y: .22, r: 22, color: '#fffbe0' },
      sand: ['#ecc87d', '#b98f4a'], stone: ['#d9b568', '#98783f'], backdrop: 'columns', weather: 'motes', emblem: 'mask',
      place: 'Every surface is gold. The benches are regrettable.',
      epithet: 'Priceless outside. Do not knock',
      quote: 'There is nobody in here. We would both prefer that.',
      champ: { head: 'goldmask', weapon: 6, armor: 9, skin: 1, cape: '#a07628', build: 1.16 }
    },
    {
      name: 'Stormglass Crown', champion: 'Tempest Vale', style: 'mage', color: '#7dacc1',
      sky: ['#1c2835', '#40596b', '#92a9ad'], light: { kind: 'storm', x: .4, y: .2, r: 16, color: '#dff4ff' },
      sand: ['#8b9797', '#5c6a6e'], stone: ['#73858d', '#485962'], backdrop: 'spires', weather: 'storm', emblem: 'bolt',
      place: 'Seating is outdoors. So is everything else.',
      epithet: 'Weather, with ambitions',
      quote: 'Count the seconds after the flash. You will not need many.',
      champ: { head: 'stormcrown', weapon: 8, armor: 8, skin: 0, cape: '#33566b', build: 1 }
    },
    {
      name: 'The Last Republic', champion: 'Consul Flint', style: 'heavy', color: '#bd8865',
      sky: ['#4b4a5e', '#b98271', '#f7cf9a'], light: { kind: 'sun', x: .26, y: .46, r: 21, color: '#ffe0a8' },
      sand: ['#d6ad7f', '#a27a55'], stone: ['#c9b08f', '#8f765f'], backdrop: 'senate', weather: 'ashfall', emblem: 'pillar',
      place: 'All matters are settled by vote, then by this.',
      epithet: 'Elected nine times, opposed once',
      quote: 'The motion is that you leave. I second it.',
      champ: { head: 'consul', weapon: 6, armor: 8, skin: 1, cape: '#8c3b31', build: 1.18 }
    },
    {
      name: 'Throne of Ash', champion: 'Regent of Embers', style: 'mage', color: '#ce9567',
      sky: ['#140d14', '#4d1f24', '#d9682f'], light: { kind: 'glow', x: .5, y: .5, r: 60, color: '#ffb05e' },
      sand: ['#6f5a55', '#40333a'], stone: ['#57474a', '#322930'], backdrop: 'throne', weather: 'embers', emblem: 'ember',
      place: 'The end of the road. It is very well swept.',
      epithet: 'Kept the fire. Forgot what for',
      quote: 'Twenty crowns and still you came to ask. Good. Ask loudly.',
      champ: { head: 'embercrown', weapon: 9, armor: 9, skin: 2, cape: '#7c2418', build: 1.1 }
    }
  ];

  // Qualifiers are named after their crown: "Dust Hired Blade", "Salt Road Veteran".
  const PLACE_WORDS = ['Dust', 'Salt', 'Copper', 'Bough', 'Glass', 'Bell', 'Saffron', 'Cinder', 'Moon', 'Ivory',
    'Harbor', 'Violet', 'Brass', 'Mire', 'Crimson', 'Night', 'Gold', 'Storm', 'Republic', 'Ember'];
  const RANKS = ['Hired Blade', 'Road Veteran', 'Laurel Aspirant'];

  const STYLES = {
    guard: { name: 'Shieldbearer', short: 'Guard', tell: 'Raises a shield every third turn. Heavy strikes crack it; ember slips past it.' },
    nimble: { name: 'Quickfoot', short: 'Nimble', tell: 'Hard to hit and fond of striking twice. Armor blunts small blows.' },
    ranged: { name: 'Marksman', short: 'Ranged', tell: 'Shoots until you arrive. Close the distance behind your guard.' },
    heavy: { name: 'Breaker', short: 'Heavy', tell: 'Winds up a ruinous blow. Brace for it, then answer while they are off balance.' },
    mage: { name: 'Embermage', short: 'Mage', tell: 'Ember ignores most armor. Pressure them while they gather it.' }
  };
  const STYLE_ORDER = ['guard', 'nimble', 'ranged', 'heavy', 'mage'];

  const WEAPONS = [
    { name: 'Training blade', note: 'Ash wood. Splinters included.' },
    { name: 'Copper falchion', note: 'Wide, warm and easily offended.' },
    { name: 'Hooked saber', note: 'The hook is for the other shield.' },
    { name: 'Bellringer mace', note: 'Subtlety is sold separately.' },
    { name: 'Sun bronze spear', note: 'Keeps trouble at a polite distance.' },
    { name: 'Moonsteel cleaver', note: 'Cold to hold, colder to meet.' },
    { name: 'Harbor greatsword', note: 'Once an anchor. Still behaves like one.' },
    { name: 'Violet fang', note: 'Hums when it is bored.' },
    { name: 'Stormglass edge', note: 'Do not store near metal roofs.' },
    { name: 'Ashen sovereign', note: 'It chose the last nine owners, briefly.' }
  ];
  const ARMOR = [
    { name: 'Linen wraps', note: 'Breathable. Everything gets in.' },
    { name: 'Quilted leather', note: 'Smells of a previous optimist.' },
    { name: 'Copper scales', note: 'Turns green with pride.' },
    { name: 'Iron cuirass', note: 'Dented in all the lucky places.' },
    { name: 'Sun bronze mail', note: 'Blinds the front row at noon.' },
    { name: 'Moonsteel plate', note: 'Rings softly when you are brave.' },
    { name: 'Harbor ward', note: 'Rated for storms and most knives.' },
    { name: 'Violet mantle', note: 'Tailored. The tailor insists you know.' },
    { name: 'Stormglass shell', note: 'You can almost see the regret inside.' },
    { name: 'Laurel regalia', note: 'For people who intend to be remembered.' }
  ];

  const STAT_ORDER = ['str', 'agi', 'vit', 'wis'];
  const STATS = {
    str: { name: 'Might', desc: 'Melee damage' },
    agi: { name: 'Finesse', desc: 'Accuracy, dodging, arrows' },
    vit: { name: 'Vigor', desc: 'Health, stamina, toughness' },
    wis: { name: 'Spirit', desc: 'Ember bolts and mending' }
  };

  const COLORS = [
    { hex: '#b55743', name: 'Terracotta' }, { hex: '#528d9e', name: 'Tidewater' }, { hex: '#a49152', name: 'Wheat' },
    { hex: '#9777aa', name: 'Violet' }, { hex: '#659273', name: 'Laurel' }
  ];
  const SKINS = ['#e3b88f', '#ba805d', '#7f5445'];
  const SKIN_NAMES = ['Fair', 'Olive', 'Deep'];
  const HAIRS = ['Cropped', 'Crested', 'Long'];

  const PRESETS = [
    { id: 'blade', name: 'Blade', stats: { str: 9, agi: 5, vit: 6, wis: 4 } },
    { id: 'bow', name: 'Bow', stats: { str: 4, agi: 10, vit: 6, wis: 4 } },
    { id: 'ember', name: 'Ember', stats: { str: 4, agi: 4, vit: 6, wis: 10 } },
    { id: 'balanced', name: 'Balanced', stats: { str: 6, agi: 6, vit: 6, wis: 6 } }
  ];

  const NAMES = ['Rook', 'Tamsin', 'Oren', 'Wick', 'Marlow', 'Ysolde', 'Dace', 'Fennick', 'Hesper', 'Corvo', 'Linnet',
    'Bastian', 'Quill', 'Sable', 'Thorne', 'Isaura', 'Pike', 'Juniper', 'Aldous', 'Wren'];

  // Order is the original key order (1 to 9); the touch grid has its own layout in ui.js.
  const ACTIONS = [
    { id: 'quick', name: 'Quick strike', help: 'Reliable. Gives back 6 stamina.' },
    { id: 'heavy', name: 'Heavy strike', help: 'Costs 24 stamina. Hits hard, cracks raised shields. A miss leaves you off balance.' },
    { id: 'bow', name: 'Loose arrow', help: 'Works at any range while arrows last.' },
    { id: 'magic', name: 'Ember bolt', help: 'Never misses. Ignores most armor.' },
    { id: 'advance', name: 'Advance', help: 'Close in behind your guard.' },
    { id: 'retreat', name: 'Retreat', help: 'Open the range behind your guard.' },
    { id: 'guard', name: 'Brace', help: 'Recover stamina and spirit. Softens the next hit.' },
    { id: 'heal', name: 'Mending light', help: 'Turn spirit into health.' },
    { id: 'potion', name: 'Drink tonic', help: 'Restores just over half your health.' }
  ];

  const INTENTS = {
    advance: { name: 'Advance', advice: 'No blow this turn. Shoot, cast, or make ready.' },
    strike: { name: 'Strike', advice: 'An honest swing. Trade, or brace and breathe.' },
    heavy: { name: 'Heavy strike', advice: 'Brace! It halves twice over and leaves them open.' },
    twin: { name: 'Twin strike', advice: 'Two light cuts. Armor and bracing blunt both.' },
    arrow: { name: 'Loose an arrow', advice: 'Close in behind your guard, or shoot first.' },
    ember: { name: 'Cast ember', advice: 'Armor barely helps. Bracing does.' },
    shield: { name: 'Raise shield', advice: 'A free turn for you. Next turn, hit heavy or cast.' },
    stepback: { name: 'Step back', advice: 'No blow this turn. Hit them before they go.' },
    gather: { name: 'Gather embers', advice: 'Wide open. Hit as hard as you can.' }
  };

  const HANDBOOK = [
    { icon: 'advance', title: 'Mind the range', text: 'Blades need range 1. Advancing closes the gap behind your guard. Arrows and ember reach from anywhere.' },
    { icon: 'eye', title: 'Read the tell', text: 'Your opponent’s next move is always on show, with the damage it is likely to do. Nobody in this empire can keep a secret.' },
    { icon: 'guard', title: 'Brace is a weapon', text: 'It softens the next hit by 62%, and returns 24 stamina and 5 spirit. Brace against a heavy strike and they stumble: your next blow lands harder.' },
    { icon: 'heavy', title: 'Spend stamina well', text: 'Quick strikes return 6 stamina. Heavy strikes cost 24 and crack a raised shield, but a heavy miss drags you off balance and the reply lands a third harder. Openings are what heavy strikes are for.' },
    { icon: 'magic', title: 'Ember and mending', text: 'A bolt costs 10 spirit, never misses and slips past armor. Mending costs 14 and is worth more the more Spirit you have.' },
    { icon: 'bow', title: 'Arrows are counted', text: 'You carry five, and more as your Finesse grows. They are gathered up between bouts by someone patient.' },
    { icon: 'potion', title: 'Tonics', text: 'Each restores 55% of your health. Carry five, drink at most two in a bout; the marshals do count.' },
    { icon: 'crowd', title: 'Do not dawdle', text: 'After thirty turns the crowd grows restless and your opponent hits harder every turn. Entertain them.' },
    { icon: 'laurel', title: 'Four bouts to a crown', text: 'Three qualifiers, then the champion, who finds a second wind at half health. You enter every bout fully rested.' },
    { icon: 'heart', title: 'Losing is allowed', text: 'Defeat costs a small healer’s fee and nothing else. You keep your crowns, your gear and a little of the experience.' }
  ];

  const VICTORY_LINES = ['The crowd rises.', 'They know your name now.', 'Someone threw a flower. Someone threw a shoe.',
    'The dust settles in your favour.', 'A clean finish. The sand disagrees.', 'The bookmakers look unwell.'];
  const DEFEAT_LINES = ['The healer keeps a light on.', 'The sand is softer than it looks.', 'A lesson, delivered in person.',
    'You have seen the sky. It was fine.', 'The crowd has already forgiven you.'];

  return {
    CROWNS, PLACE_WORDS, RANKS, STYLES, STYLE_ORDER, WEAPONS, ARMOR, STAT_ORDER, STATS, COLORS, SKINS, SKIN_NAMES,
    HAIRS, PRESETS, NAMES, ACTIONS, INTENTS, HANDBOOK, VICTORY_LINES, DEFEAT_LINES
  };
})();
if (typeof module !== 'undefined') module.exports = ALData;
