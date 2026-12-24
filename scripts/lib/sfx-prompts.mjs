// What `scripts/sfx-record.mjs` asks ElevenLabs for, and what the games make of the answers.

/** Each recording: the prompt and the seconds to ask for. Any game may cut its sounds from any of them. */
export const RECORDINGS = {
  firework: {
    say: 'A single aerial firework shell bursting in the night sky: one sharp crack and a round boom with a short echo, close, outdoors',
    seconds: 1.6,
  },
  'firework-big': {
    say: 'One huge firework shell exploding overhead: a massive deep chest-thumping boom rolling away over the city',
    seconds: 2.5,
  },
  crackle: {
    say: 'Firework crackle: dozens of tiny sparks popping and sizzling in the air after a burst, dying away',
    seconds: 1.8,
  },
  fizzle: {
    say: 'A dud firework spark fizzling out: a short weak hiss and sputter, no explosion',
    seconds: 0.8,
  },
  cheer: {
    say: 'A street crowd watching fireworks bursts into cheering, clapping and happy whoops, outdoors at night',
    seconds: 3,
  },
  pickaxe: {
    say: 'One pickaxe hit on solid rock: a short hard clink with a tiny chip of stone, dry and close',
    seconds: 0.5,
  },
  'pickaxe-big': {
    say: 'One mighty steel pickaxe blow on an anvil-hard rock, heavy ringing impact with stone splitting',
    seconds: 0.8,
  },
  crumble: {
    say: 'A clod of earth breaking apart and crumbling, short, dry and close',
    seconds: 0.6,
  },
  rubble: {
    say: 'A boulder cracking open and collapsing into a few falling stones and gravel, close, inside a tunnel',
    seconds: 1.2,
  },
  fuse: { say: 'A dynamite fuse burning quickly: sharp sizzling hiss', seconds: 0.8 },
  blast: {
    say: 'Dynamite exploding deep in a mine tunnel: a punchy blast, a low rumble and debris raining down',
    seconds: 2.2,
  },
  zap: {
    say: 'One short electric arc zap, a bright crackling discharge between crystals',
    seconds: 0.6,
  },
  sear: { say: 'Lava splashing and searing: a quick fiery sizzle and hiss', seconds: 0.9 },
  oil: {
    say: 'Pouring oil into a lantern: a few quick glugs, then the flame flares up softly',
    seconds: 1.3,
  },
  lava: {
    say: 'A heavy blow against a molten planet core: a deep metallic thud with a burst of lava bubbling',
    seconds: 0.9,
  },
  winch: {
    say: 'A wooden mine winch cranking fast: rope creaking and ratchet clicking, lowering a bucket down a shaft',
    seconds: 1.3,
  },
  coins: {
    say: 'A pouch of coins poured onto a wooden counter, bright jingling cascade, then settling',
    seconds: 1.6,
  },
  ratchet: {
    say: 'A small mining machine bolted together and started: wrench ratchet, metal clank, then the engine chugs to life',
    seconds: 1.8,
  },
  calf: { say: 'One short cute baby calf moo, high pitched, close', seconds: 1 },
  dig: {
    say: 'A shovel jabbing into soft damp earth, five separate short jabs with a pause between each, dry and close, no reverb',
    seconds: 3,
  },
  plop: {
    say: 'Small stones dropped into calm water one at a time, five separate round plops with a pause between each, close',
    seconds: 3,
  },
  splash: {
    say: 'A big animal falling into a muddy ditch of water, one full splash with drops falling after',
    seconds: 1.4,
  },
  pour: { say: 'A bucket of water sloshed out in one gentle swirling pour', seconds: 1.3 },
  moo: { say: 'One short friendly water buffalo moo, low pitched, close, outdoors', seconds: 1.5 },
  snort: {
    say: 'A cow snorting through its nose, two separate short breathy snorts, close',
    seconds: 1.2,
  },
  quack: {
    say: 'A duck quacking, four separate single quacks with a pause between each, close',
    seconds: 2,
  },
  munch: { say: 'A cow chewing dry hay with crunchy bites, close', seconds: 1.3 },
  crunch: {
    say: 'Biting into a crispy baguette, four separate big crunchy bites with a pause between each, close',
    seconds: 3,
  },
  egg: {
    say: 'Eggs cracked open one at a time, five separate crisp eggshell cracks with a pause between each, close',
    seconds: 3,
  },
  'egg-crash': {
    say: 'A tray of eggs dropped on the floor, many shells smashing and rolling',
    seconds: 2,
  },
  squish: {
    say: 'Ripe fruit squashed one at a time, five separate juicy wet splats with a pause between each, close',
    seconds: 3,
  },
  paper: {
    say: 'Wrapping a sandwich in thin paper, three separate crisp quick crinkles with a pause between each, close',
    seconds: 2.5,
  },
  straw: {
    say: 'A sickle slicing bundles of dry rice stalks, four separate crisp swishing cuts with a pause between each, close',
    seconds: 3,
  },
  wood: {
    say: 'Knocking on a hollow log with a mallet, five separate wooden knocks with a pause between each, dry and close',
    seconds: 2.5,
  },
  switch: {
    say: 'A heavy electrical rotary switch turned notch by notch, five separate solid metal clunks with a pause between each, close',
    seconds: 2.5,
  },
  sparks: {
    say: 'A short circuit: loud electric sparks crackling and buzzing, then a breaker snapping off',
    seconds: 1.5,
  },
  tile: {
    say: 'Ceramic tiles set down on a stack one at a time, six separate light clacks with a pause between each, dry and close',
    seconds: 3,
  },
  bell: { say: 'A small brass counter bell rung once, clear ding', seconds: 1.2 },
  'van-horn': {
    say: 'A small old delivery van honking twice, short and cheerful beep beep',
    seconds: 1,
  },
  'boat-horn': {
    say: 'An old wooden river boat sounding its horn once, a warm low toot across the water',
    seconds: 1.8,
  },
  crowd: {
    say: 'A happy street crowd cheering, clapping and whooping, no fireworks, no music',
    seconds: 2.6,
  },
  thunder: {
    say: 'A close thunder crack rolling away into the distance over open fields',
    seconds: 3,
  },
  rocket: {
    say: 'A firework rocket whooshing upward from the ground with a rising whistle, no explosion',
    seconds: 1.6,
  },
  aww: {
    say: 'A small group of people saying a disappointed awww together, falling in pitch',
    seconds: 1.8,
  },
  chitter: { say: 'A giant insect monster chittering and hissing, menacing, close', seconds: 1.5 },
  shell: {
    say: 'One raw egg cracked on the edge of a bowl, crisp wet shell crack, close up',
    seconds: 1,
  },
  bump: {
    say: 'A heavy body bumping into another once, one deep dull thump, close up',
    seconds: 1,
  },
  shovel: {
    say: 'A shovel stabbed once into damp soil, crunchy earthy chop, loud and close up',
    seconds: 1,
  },
  drop: {
    say: 'A pebble dropped into a pond, one round water plop, loud and close up',
    seconds: 1,
  },
  splat: { say: 'A ripe tomato squashed once, juicy wet splat, loud and close up', seconds: 1 },
  clack: {
    say: 'Two ceramic tiles tapped together once, clean hard clack, loud and close up',
    seconds: 0.8,
  },
  willow: {
    say: 'One golden willow firework: a deep round boom overhead, then thousands of soft glittering sparks sizzling as they drift slowly down',
    seconds: 3,
  },
  whistler: {
    say: 'One whistling firework: a shrill spiralling screech racing across the sky, ending in a sharp pop',
    seconds: 1.6,
  },
  crackler: {
    say: 'One crackling firework: a boom, then a second later a dense shower of loud crackling pops all over the sky, dying away',
    seconds: 2.4,
  },
  mortar: {
    say: 'A firework shell fired from a mortar tube on the ground: one deep hollow thoomp and a fast airy whoosh going up, no explosion',
    seconds: 1.2,
  },
  finale: {
    say: 'The grand finale of a New Year fireworks show: a rapid barrage of huge booms and crackles filling the whole sky, echoing over the city',
    seconds: 5,
  },
};

/**
 * Each game's recorded sounds. `takes` are files of .dev/sfx/, with their own cuts after them: the first is
 * <sound>.wav, the next <sound>-2.wav and so on, and the game plays one of them at random.
 *   long  seconds to keep          loud  dB of its loudest 100 ms
 *   from  seconds to skip          fade  seconds of fade-out
 */
export const SOUNDS = {
  'phao-hoa': {
    launch: { long: 1.05, loud: -15, takes: [['mortar-1'], ['rocket-1', { from: 0.15 }]] },
    burst: {
      long: 1.2,
      loud: -13.5,
      takes: [['firework-1'], ['firework-2'], ['firework-3'], ['firework-4']],
    },
    willow: { long: 2.4, loud: -12, fade: 1, takes: [['willow-1'], ['willow-2']] },
    whistle: { long: 1, loud: -15, takes: [['whistler-1'], ['whistler-2']] },
    crackler: { long: 1.7, loud: -19, takes: [['crackler-1'], ['crackler-2']] },
    boom: {
      long: 2,
      loud: -8,
      fade: 0.6,
      takes: [['firework-big-1'], ['firework-big-2'], ['firework-big-3']],
    },
    crackle: {
      long: 1.05,
      loud: -25,
      takes: [['crackle-1'], ['crackle-2', { from: 0.55 }], ['crackle-3', { from: 0.62 }]],
    },
    finale: { long: 4.4, loud: -9, fade: 1.5, takes: [['finale-1']] },
    dry: { long: 0.5, loud: -22, takes: [['fizzle-1'], ['fizzle-2']] },
    light: { long: 0.42, loud: -22, takes: [['fuse-1'], ['fuse-2']] },
    cheer: { long: 2.3, loud: -16, fade: 0.8, takes: [['crowd-1'], ['crowd-2'], ['cheer-1']] },
    sigh: { long: 1.5, loud: -20, fade: 0.4, takes: [['aww-1']] },
  },
  'dao-xuyen-dao': {
    soil: { long: 0.2, loud: -20, takes: [['dig-1', { from: 0.2 }], ['shovel-1'], ['shovel-3']] },
    stone: { long: 0.2, loud: -24, takes: [['pickaxe-2'], ['pickaxe-3'], ['pickaxe-4']] },
    open: { long: 0.35, loud: -16, takes: [['crumble-1'], ['crumble-2'], ['crumble-3']] },
    rubble: { long: 0.85, loud: -16, takes: [['rubble-1'], ['rubble-3'], ['rubble-4']] },
    crit: { long: 0.5, loud: -12, takes: [['pickaxe-big-2', { from: 0.1 }]] },
    fuse: { long: 0.55, loud: -23, takes: [['fuse-3'], ['fuse-1']] },
    boom: { long: 1.6, loud: -8, fade: 0.5, takes: [['blast-1'], ['blast-2']] },
    bolt: { long: 0.4, loud: -16, takes: [['zap-1']] },
    burn: { long: 0.7, loud: -17, takes: [['sear-1'], ['sear-2']] },
    oil: { long: 1, loud: -17, takes: [['oil-1']] },
    core: { long: 0.5, loud: -10, takes: [['lava-1'], ['lava-2']] },
    winch: { long: 0.95, loud: -21, takes: [['winch-2'], ['winch-3']] },
    sold: {
      long: 1.15,
      loud: -16,
      takes: [
        ['coins-2', { from: 0.4 }],
        ['coins-1', { from: 0.35 }],
      ],
    },
    rig: { long: 1.5, loud: -17, takes: [['ratchet-1']] },
  },
  'banh-mi': {
    coals: { long: 0.35, loud: -25, takes: [['sear-1'], ['sear-2']] },
    knife: { long: 0.25, loud: -23, takes: [['shell-2'], ['shell-3']] },
    wrap: {
      ...{ long: 0.35, loud: -22 },
      takes: [
        ['paper-1', { from: 0.1 }],
        ['paper-1', { from: 0.75 }],
        ['paper-1', { from: 1.45 }],
      ],
    },
    coin: {
      long: 0.4,
      loud: -22,
      takes: [
        ['coins-2', { from: 0.4 }],
        ['coins-3', { from: 0.36 }],
      ],
    },
    bite: { long: 0.5, loud: -21, takes: [['crunch-1', { from: 0.5 }]] },
    bell: { long: 0.95, loud: -17, fade: 0.4, takes: [['bell-1']] },
    horn: { long: 0.45, loud: -18, takes: [['van-horn-1']] },
    rush: { long: 1.6, loud: -19, fade: 0.6, takes: [['crowd-1']] },
    stamp: { long: 0.3, loud: -12, takes: [['bump-2', { from: 0.1 }]] },
  },
  'trau-ve-chuong': {
    slide: { long: 0.45, loud: -20, takes: [['straw-1', { from: 0.6 }]] },
    thud: { long: 0.3, loud: -11, takes: [['bump-2', { from: 0.1 }], ['bump-3']] },
    bonk: {
      ...{ long: 0.2, loud: -14 },
      takes: [
        ['wood-1', { from: 0.25 }],
        ['wood-1', { from: 0.55 }],
        ['wood-1', { from: 1.39 }],
      ],
    },
    moo: {
      long: 1,
      loud: -13,
      takes: [
        ['moo-1', { from: 0.45 }],
        ['moo-2', { from: 0.35 }],
      ],
    },
    calf: {
      ...{ long: 0.7, loud: -14 },
      takes: [
        ['calf-2', { from: 0.2 }],
        ['calf-3', { from: 0.18 }],
        ['calf-4', { from: 0.12 }],
      ],
    },
    quack: {
      ...{ long: 0.25, loud: -19 },
      takes: [
        ['quack-1', { from: 0.28 }],
        ['quack-1', { from: 0.8 }],
        ['quack-1', { from: 1.3 }],
      ],
    },
    splash: { long: 0.9, loud: -15, takes: [['splash-1'], ['splash-2']] },
    munch: { long: 0.85, loud: -21, takes: [['munch-1', { from: 0.3 }]] },
    stuck: { long: 0.45, loud: -17, takes: [['snort-1', { from: 0.5 }]] },
  },
  'dan-kien': {
    dig: { long: 0.35, loud: -17, takes: [['crumble-1'], ['crumble-3'], ['dig-1', { from: 0.2 }]] },
    stomp: { long: 1.1, loud: -7, fade: 0.4, takes: [['blast-3']] },
    foe: { long: 1.2, loud: -14, fade: 0.3, takes: [['chitter-1']] },
  },
  'vua-lua': {
    hoe: { long: 0.3, loud: -19, takes: [['shovel-1'], ['dig-1', { from: 0.2 }], ['shovel-3']] },
    water: { long: 0.6, loud: -19, takes: [['pour-1']] },
    cut: { long: 0.3, loud: -24, takes: [['straw-1', { from: 0.6 }]] },
    pound: {
      long: 0.2,
      loud: -18,
      takes: [
        ['wood-1', { from: 0.25 }],
        ['wood-1', { from: 1.39 }],
      ],
    },
    coin: {
      long: 0.45,
      loud: -20,
      takes: [
        ['coins-3', { from: 0.36 }],
        ['coins-2', { from: 0.4 }],
      ],
    },
    thunder: { long: 3, loud: -14, fade: 1, takes: [['thunder-1']] },
  },
  'ban-trung': {
    crack: {
      ...{ long: 0.25, loud: -21 },
      takes: [['egg-1', { from: 0.6 }], ['shell-1'], ['shell-2'], ['shell-3']],
    },
    squish: {
      long: 0.3,
      loud: -18,
      takes: [['splat-1'], ['squish-1', { from: 0.2 }], ['splat-2']],
    },
    blast: { long: 0.95, loud: -7, fade: 0.3, takes: [['blast-1'], ['firework-big-2']] },
    over: { long: 1.7, loud: -16, takes: [['egg-crash-1']] },
  },
  'noi-thu': {
    splash: { long: 0.4, loud: -20, takes: [['drop-1'], ['drop-2'], ['plop-1', { from: 0.28 }]] },
    horn: { long: 1.45, loud: -15, fade: 0.3, takes: [['boat-horn-1']] },
    leaves: { long: 0.3, loud: -26, takes: [['straw-1', { from: 0.6 }]] },
    turn: { long: 0.75, loud: -20, takes: [['pour-1']] },
  },
  'do-san-ho': {
    buoy: { long: 0.35, loud: -15, takes: [['drop-2'], ['plop-1', { from: 0.28 }]] },
    lift: { long: 0.2, loud: -18, takes: [['drop-1']] },
  },
  'cup-dien': {
    turn: {
      long: 0.25,
      loud: -22,
      takes: [
        ['switch-1', { from: 0.1 }],
        ['switch-1', { from: 2 }],
      ],
    },
    gear: {
      long: 0.35,
      loud: -21,
      takes: [
        ['ratchet-1', { from: 0.57 }],
        ['ratchet-1', { from: 1.12 }],
      ],
    },
    trip: { long: 1.1, loud: -16, takes: [['sparks-1']] },
  },
  'gach-bong': {
    put: {
      ...{ long: 0.25, loud: -17 },
      takes: [
        ['clack-1', { from: 0.5 }],
        ['clack-2', { from: 0.3 }],
        ['clack-3', { from: 0.54 }],
      ],
    },
    back: {
      long: 0.18,
      loud: -23,
      takes: [
        ['tile-1', { from: 2.28 }],
        ['tile-1', { from: 1.45 }],
      ],
    },
  },
};
