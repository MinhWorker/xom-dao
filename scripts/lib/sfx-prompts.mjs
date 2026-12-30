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
  dig: {
    say: 'A shovel jabbing into soft damp earth, five separate short jabs with a pause between each, dry and close, no reverb',
    seconds: 3,
  },
  plop: {
    say: 'Small stones dropped into calm water one at a time, five separate round plops with a pause between each, close',
    seconds: 3,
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
  peony: {
    say: 'A big aerial firework bursting right overhead: a sharp loud crack, a full round boom, then a faint sizzle of falling sparks',
    seconds: 2,
  },
  salute: {
    say: 'An enormous firework salute exploding over a city at night: a thunderous deep boom that shakes the chest, echoing off buildings',
    seconds: 3,
  },
  glitter: {
    say: 'Gold glitter firework: a soft boom, then a long shimmering sizzle of thousands of sparks raining down',
    seconds: 3,
  },
  strobe: {
    say: 'Dragon egg firework: a pop, then a loud dense burst of crackling explosions across the sky',
    seconds: 2.4,
  },
  barrage: {
    say: "New Year's Eve fireworks grand finale, dozens of overlapping loud booms, cracks and crackles without a pause",
    seconds: 5,
  },
  'lift-off': {
    say: 'A firework rocket launched from the ground: a punchy thump, then a loud whoosh climbing quickly into the sky, no explosion',
    seconds: 1.5,
  },
  roar: {
    say: "A big crowd on New Year's Eve roaring with joy, loud cheering, whistling and applause",
    seconds: 2.6,
  },
  awww: { say: 'A crowd of people groaning ohhh in disappointment', seconds: 1.6 },
  'bronze-drum': {
    say: 'One hard strike on a big ancient bronze drum, booming metallic hit with a long ring',
    seconds: 2.4,
  },
  rock: {
    say: 'A pickaxe striking hard stone once, sharp metallic clang with stone chips, loud and close up',
    seconds: 1,
  },
  'mine-blast': {
    say: 'Dynamite blast in a stone tunnel, one loud explosion followed by falling rocks',
    seconds: 2.2,
  },
  arc: { say: 'One loud electric arc discharge, a crackling zap', seconds: 1 },
  engine: {
    say: 'A small old diesel engine cranked up, coughing twice and starting to run',
    seconds: 2,
  },
  coin: {
    say: 'Two metal coins clinking into a tin cup, bright and clean, loud and close up',
    seconds: 1,
  },
  slice: {
    say: 'A bread knife sawing through a crusty baguette in one quick stroke, loud and close up',
    seconds: 1,
  },
  sizzle: { say: 'Meat dropped on a hot charcoal grill, one short loud sizzle', seconds: 1.2 },
  street: {
    say: 'A busy Vietnamese street food crowd, lively chatter, scooters passing and a bicycle bell',
    seconds: 2.5,
  },
  mud: {
    say: 'Something heavy sliding fast through wet mud, squelching, loud and close up',
    seconds: 1,
  },
  'big-splash': { say: 'A heavy animal plunging into a pond, one big deep splash', seconds: 1.5 },
  puppy: {
    say: 'A small puppy barking happily, four separate short high-pitched yips with a pause between each, close, dry',
    seconds: 2,
  },
  'baby-calf': { say: 'A newborn calf mooing once, high and sweet, on a farm', seconds: 1.2 },
  chew: { say: 'A horse chewing crunchy hay, loud and close up', seconds: 1.3 },
  cowbell: {
    say: 'A wooden buffalo bell knocked once, hollow clonk, loud and close up',
    seconds: 1.2,
  },
  looming: {
    say: 'A giant object falling from the sky towards the listener, a deep whoosh swelling from quiet to loud',
    seconds: 2.6,
  },
  stomp: {
    say: "A giant's footstep crashing down, one colossal thud with rumbling ground",
    seconds: 1.5,
  },
  grain: {
    say: 'A handful of rice grains thrown on a wooden floor, pattering, loud and close up',
    seconds: 1,
  },
  sickle: {
    say: 'A sickle cutting through a bunch of dry straw once, crisp rip, loud and close up',
    seconds: 1,
  },
  cork: { say: 'A cork popping out of a bottle, one loud hollow pop, close up', seconds: 1 },
  'egg-fall': {
    say: 'Several raw eggs falling and smashing on a hard floor one after another, wet cracks',
    seconds: 2,
  },
  'egg-tap': {
    say: 'Two eggs knocked together gently once, small hollow click, close up',
    seconds: 1,
  },
  hulls: {
    say: 'Wooden canoes bumping into each other on a river, hollow knocks and lapping water',
    seconds: 1.5,
  },
  swirl: { say: 'A strong river current swirling, one rolling rush of water', seconds: 1.3 },
  coral: {
    say: 'A dry coral branch snapped in two, one crisp crack, loud and close up',
    seconds: 1,
  },
  sting: { say: 'A burst of underwater bubbles with a heavy muffled thump', seconds: 1.2 },
  'bolt-stuck': {
    say: 'A wrench jerking against a rusted bolt, one harsh metal creak, loud and close up',
    seconds: 1,
  },
  'lamp-off': {
    say: 'An old light switch clicked off, one solid click, loud and close up',
    seconds: 1,
  },
  mallet: {
    say: 'A rubber mallet hitting a floor tile twice, dull knocks, loud and close up',
    seconds: 1.2,
  },
  'tile-slide': {
    say: 'A ceramic tile sliding off another one, short gritty scrape and clink, loud and close up',
    seconds: 1,
  },
  'mahjong-slap': {
    say: 'One thick mahjong tile slapped down on a wooden table, a solid bright clack, dry and close up',
    seconds: 1,
  },
  'mahjong-tap': {
    say: 'One mahjong tile tapped lightly against another, a small clean click, close up',
    seconds: 1,
  },
  'mahjong-push': {
    say: 'Three mahjong tiles pushed together on a table, one quick short clatter, close up',
    seconds: 1.2,
  },
  'mahjong-row': {
    say: 'A row of mahjong tiles tipped over face up all at once, one fast rippling clatter, close up',
    seconds: 1.4,
  },
  'mahjong-block': {
    say: 'A small stack of four mahjong tiles set down on a table, one short double clack, close up',
    seconds: 1,
  },
  chips: {
    say: 'A handful of plastic gambling chips dropped in a pile and pushed across a table, close up',
    seconds: 1.4,
  },
  'guzheng-win': {
    say: 'A fast rising guzheng glissando ending on a bright ringing chord with one Chinese gong hit, triumphant',
    seconds: 3,
  },
  'guzheng-lose': {
    say: 'A short slow falling phrase of four plucked guzheng notes, wistful, fading away',
    seconds: 2.6,
  },
  'guzheng-flower': {
    say: 'Two quick high plucked guzheng notes, bright and delicate',
    seconds: 1.4,
  },
  'guzheng-note': { say: 'One soft plucked guzheng note, warm and clear', seconds: 1.2 },
  'soft-gong': { say: 'One soft hit on a small Chinese gong, mellow, fading away', seconds: 2.2 },
  'go-stones': {
    say: 'Go stones placed one at a time on a solid thick wooden board, five separate short crisp clicks of polished stone on hard wood with a pause between each, dry and close, no reverb',
    seconds: 3,
  },
  'go-drop': {
    say: 'Two small polished stones dropped gently on other small stones, two light clear clicks, close up',
    seconds: 0.8,
  },
  'go-stir': {
    say: 'Fingers stirring through a bowl of small smooth polished stones, soft gentle clicking rustle, close up',
    seconds: 1.6,
  },
  'koto-win': {
    say: 'A calm solo koto phrase, five slow warm plucked notes rising and ringing out, peaceful',
    seconds: 3,
  },
  'mahjong-storm': {
    say: 'Hundreds of hard plastic dominoes swirled around on a table by many hands, dense bright continuous clacking and clattering, loud, close up',
    seconds: 2.5,
  },
};

/**
 * Each game's recorded sounds. `takes` are files of .dev/sfx/, with their own cuts after them: the first is
 * <sound>.wav, the next <sound>-2.wav and so on, and the game plays one of them at random.
 *   long   seconds to keep                    loud     dB of its loudest 100 ms
 *   from   seconds to skip                    fade     seconds of fade-out
 *   above  Hz: takes out what is lower        reverse  plays it backwards, so that it swells
 *   over   another take, laid over it from its own first sound
 */
export const SOUNDS = {
  'phao-hoa': {
    launch: {
      long: 1.05,
      loud: -14,
      above: 120,
      takes: [['lift-off-1'], ['lift-off-2'], ['lift-off-4']],
    },
    burst: {
      long: 1.3,
      loud: -13.5,
      takes: [['firework-2'], ['firework-3'], ['firework-4'], ['peony-1'], ['peony-2']],
    },
    willow: { long: 2.6, loud: -14, fade: 1, takes: [['glitter-1'], ['willow-1'], ['willow-2']] },
    whistle: { long: 1, loud: -15, takes: [['whistler-1'], ['whistler-2']] },
    crackler: { long: 1.8, loud: -18, takes: [['crackler-1'], ['crackler-2'], ['strobe-2']] },
    boom: {
      long: 2.4,
      loud: -8,
      fade: 0.8,
      takes: [['firework-big-1'], ['firework-big-2'], ['salute-1'], ['salute-2']],
    },
    crackle: {
      long: 1.05,
      loud: -25,
      takes: [['crackle-1'], ['crackle-2', { from: 0.55 }], ['crackle-3', { from: 0.62 }]],
    },
    finale: { long: 4.6, loud: -9, fade: 1.2, takes: [['barrage-2']] },
    dry: { long: 0.5, loud: -22, takes: [['fizzle-1'], ['fizzle-2']] },
    light: { long: 0.42, loud: -22, takes: [['fuse-1'], ['fuse-2']] },
    cheer: { long: 2.4, loud: -16, fade: 0.8, takes: [['roar-1'], ['roar-3'], ['crowd-1']] },
    sigh: { long: 1.5, loud: -20, fade: 0.4, takes: [['awww-1'], ['awww-3']] },
  },
  'dao-xuyen-dao': {
    soil: { long: 0.2, loud: -20, takes: [['dig-1', { from: 0.2 }], ['shovel-1'], ['shovel-3']] },
    stone: {
      long: 0.2,
      loud: -24,
      takes: [
        ['pickaxe-2'],
        ['pickaxe-3'],
        ['rock-2'],
        ['rock-3', { from: 0.08 }],
        ['rock-4', { from: 0.15 }],
      ],
    },
    open: { long: 0.35, loud: -16, takes: [['crumble-1'], ['crumble-2'], ['crumble-3']] },
    rubble: { long: 0.85, loud: -16, takes: [['rubble-1'], ['rubble-3'], ['rubble-4']] },
    crit: {
      long: 0.5,
      loud: -12,
      takes: [
        ['pickaxe-big-2', { from: 0.1 }],
        ['rock-1', { from: 0.15 }],
      ],
    },
    fuse: { long: 0.55, loud: -23, takes: [['fuse-3'], ['fuse-1']] },
    boom: {
      long: 1.6,
      loud: -8,
      fade: 0.5,
      takes: [['mine-blast-1'], ['mine-blast-3'], ['blast-1']],
    },
    bolt: { long: 0.4, loud: -16, takes: [['zap-1'], ['arc-2']] },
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
    rig: { long: 1.9, loud: -16, fade: 0.4, takes: [['engine-2']] },
    drum: {
      long: 2,
      loud: -11,
      fade: 0.8,
      above: 90,
      takes: [['bronze-drum-1'], ['bronze-drum-2']],
    },
  },
  'banh-mi': {
    coals: { long: 0.45, loud: -25, takes: [['sizzle-1'], ['sizzle-2']] },
    knife: {
      long: 0.35,
      loud: -23,
      takes: [
        ['slice-1', { from: 0.45 }],
        ['slice-3', { from: 0.4 }],
      ],
    },
    wrap: {
      ...{ long: 0.35, loud: -22 },
      takes: [
        ['paper-1', { from: 0.1 }],
        ['paper-1', { from: 0.75 }],
        ['paper-1', { from: 1.45 }],
      ],
    },
    coin: {
      long: 0.35,
      loud: -22,
      takes: [
        ['coin-2', { from: 0.15 }],
        ['coins-2', { from: 0.4 }],
      ],
    },
    bite: { long: 0.5, loud: -21, takes: [['crunch-1', { from: 0.5 }]] },
    bell: { long: 0.95, loud: -17, fade: 0.4, takes: [['bell-1']] },
    horn: { long: 0.45, loud: -18, takes: [['van-horn-1']] },
    rush: { long: 1.8, loud: -19, fade: 0.6, takes: [['street-1']] },
    stamp: { long: 0.3, loud: -12, takes: [['bump-2', { from: 0.1 }]] },
  },
  'pha-dam': {
    knock: {
      ...{ long: 0.2, loud: -16 },
      takes: [
        ['wood-1', { from: 0.25 }],
        ['wood-1', { from: 0.55 }],
        ['wood-1', { from: 1.39 }],
      ],
    },
    clink: { long: 0.2, loud: -19, takes: [['clack-1'], ['clack-3']] },
    thud: { long: 0.3, loud: -12, takes: [['bump-2', { from: 0.1 }], ['bump-3']] },
    crumble: { long: 0.8, loud: -15, takes: [['rubble-1'], ['rubble-3']] },
    boom: { long: 1, loud: -9, fade: 0.35, takes: [['blast-1'], ['firework-big-2']] },
    crackers: { long: 1.2, loud: -16, fade: 0.5, takes: [['crackler-1', { from: 1 }]] },
    splash: { long: 0.9, loud: -16, takes: [['big-splash-2'], ['big-splash-3']] },
    dash: { long: 0.5, loud: -17, takes: [['rocket-1']] },
    split: { long: 0.22, loud: -15, takes: [['cork-1', { from: 0.28 }]] },
    gold: { long: 0.9, loud: -16, fade: 0.4, takes: [['coins-1', { from: 0.35 }]] },
    page: { long: 0.35, loud: -21, takes: [['paper-1', { from: 0.75 }]] },
    stamp: { long: 0.3, loud: -12, takes: [['bump-2', { from: 0.1 }]] },
  },
  'tim-cun': {
    bark: {
      ...{ long: 0.26, loud: -15 },
      takes: [['puppy-1'], ['puppy-1', { from: 0.4 }], ['puppy-1', { from: 1.45 }]],
    },
    splash: { long: 0.9, loud: -16, takes: [['big-splash-2'], ['big-splash-3']] },
  },
  'trau-ve-chuong': {
    slide: {
      long: 0.4,
      loud: -20,
      takes: [
        ['mud-1', { from: 0.12 }],
        ['mud-2', { from: 0.1 }],
        ['straw-1', { from: 0.6 }],
      ],
    },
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
      long: 0.9,
      loud: -14,
      takes: [['baby-calf-1'], ['baby-calf-2', { from: 0.1 }], ['baby-calf-3', { from: 0.2 }]],
    },
    quack: {
      ...{ long: 0.25, loud: -19 },
      takes: [
        ['quack-1', { from: 0.28 }],
        ['quack-1', { from: 0.8 }],
        ['quack-1', { from: 1.3 }],
      ],
    },
    splash: { long: 1, loud: -15, takes: [['big-splash-1'], ['big-splash-2'], ['big-splash-3']] },
    munch: { long: 0.9, loud: -21, takes: [['chew-1', { from: 0.15 }], ['chew-2']] },
    stuck: { long: 0.45, loud: -17, takes: [['snort-1', { from: 0.5 }]] },
    bell: { long: 0.45, loud: -17, takes: [['cowbell-2']] },
  },
  'mua-roi-bong': {
    quack: {
      ...{ long: 0.25, loud: -19 },
      takes: [
        ['quack-1', { from: 0.28 }],
        ['quack-1', { from: 0.8 }],
      ],
    },
    moo: { long: 1, loud: -13, takes: [['moo-1', { from: 0.45 }]] },
    splash: { long: 1, loud: -15, takes: [['big-splash-1']] },
    horn: { long: 0.45, loud: -18, takes: [['van-horn-1']] },
    gong: { long: 2, loud: -11, fade: 0.8, above: 90, takes: [['bronze-drum-1']] },
  },
  'dan-kien': {
    dig: { long: 0.35, loud: -17, takes: [['crumble-1'], ['crumble-3'], ['dig-1', { from: 0.2 }]] },
    stomp: { long: 1.1, loud: -8, fade: 0.4, above: 100, takes: [['stomp-1'], ['stomp-2']] },
    foe: { long: 1.2, loud: -14, fade: 0.3, takes: [['chitter-1']] },
    warn: {
      long: 2.2,
      loud: -11,
      fade: 0.2,
      above: 120,
      reverse: true,
      takes: [['looming-1'], ['looming-3']],
    },
  },
  'vua-lua': {
    hoe: { long: 0.3, loud: -19, takes: [['shovel-1'], ['dig-1', { from: 0.2 }], ['shovel-3']] },
    water: { long: 0.6, loud: -19, takes: [['pour-1'], ['swirl-1']] },
    cut: {
      long: 0.3,
      loud: -24,
      takes: [
        ['sickle-1', { from: 0.1 }],
        ['sickle-2', { from: 0.15 }],
      ],
    },
    pound: {
      long: 0.2,
      loud: -18,
      takes: [
        ['wood-1', { from: 0.25 }],
        ['wood-1', { from: 1.39 }],
      ],
    },
    coin: {
      long: 0.4,
      loud: -20,
      takes: [
        ['coin-2', { from: 0.15 }],
        ['coins-3', { from: 0.36 }],
      ],
    },
    thunder: { long: 3, loud: -14, fade: 1, takes: [['thunder-1']] },
    sow: { long: 0.35, loud: -26, takes: [['grain-1'], ['grain-2']] },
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
    fire: {
      long: 0.22,
      loud: -16,
      takes: [
        ['cork-1', { from: 0.28 }],
        ['cork-3', { from: 0.32 }],
      ],
    },
    land: {
      long: 0.12,
      loud: -25,
      takes: [
        ['egg-tap-1', { from: 0.58 }],
        ['egg-tap-2', { from: 0.27 }],
        ['egg-tap-3', { from: 0.4 }],
      ],
    },
    fall: {
      long: 0.8,
      loud: -18,
      takes: [
        ['egg-fall-1', { from: 0.28 }],
        ['egg-fall-2', { from: 0.17 }],
      ],
    },
  },
  'noi-thu': {
    splash: { long: 0.4, loud: -20, takes: [['drop-1'], ['drop-2'], ['plop-1', { from: 0.28 }]] },
    horn: { long: 1.45, loud: -15, fade: 0.3, takes: [['boat-horn-1']] },
    leaves: { long: 0.3, loud: -26, takes: [['straw-1', { from: 0.6 }]] },
    turn: { long: 0.9, loud: -20, fade: 0.4, takes: [['swirl-1'], ['swirl-2']] },
    mix: { long: 0.9, loud: -19, takes: [['hulls-1', { from: 0.27 }], ['hulls-2']] },
  },
  'do-san-ho': {
    buoy: { long: 0.35, loud: -15, takes: [['drop-2'], ['plop-1', { from: 0.28 }]] },
    lift: { long: 0.2, loud: -18, takes: [['drop-1']] },
    crack: {
      long: 0.2,
      loud: -21,
      takes: [
        ['coral-1', { from: 0.28 }],
        ['coral-2', { from: 0.38 }],
      ],
    },
    hurt: { long: 0.75, loud: -12, takes: [['sting-1'], ['sting-2']] },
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
    trip: { long: 1, loud: -16, takes: [['sparks-1'], ['arc-1']] },
    stuck: {
      long: 0.3,
      loud: -22,
      takes: [
        ['bolt-stuck-1', { from: 0.15 }],
        ['bolt-stuck-2', { from: 0.62 }],
      ],
    },
    dark: {
      long: 0.25,
      loud: -19,
      takes: [
        ['lamp-off-1', { from: 0.09 }],
        ['lamp-off-2', { from: 0.12 }],
      ],
    },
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
    turn: {
      long: 0.5,
      loud: -24,
      takes: [
        ['tile-slide-2', { from: 0.22 }],
        ['tile-slide-3', { from: 0.27 }],
      ],
    },
    knock: { long: 0.45, loud: -16, takes: [['mallet-1', { from: 0.34 }]] },
  },
  'tam-quoc-sat': {
    turn: { long: 0.9, loud: -21, fade: 0.4, takes: [['guzheng-note-1']] },
    heal: { long: 1.1, loud: -19, fade: 0.4, takes: [['guzheng-flower-2'], ['guzheng-flower-3']] },
    open: { long: 2, loud: -16, fade: 0.9, takes: [['soft-gong-2']] },
    scene: {
      long: 1.5,
      loud: -13,
      fade: 0.8,
      above: 45,
      takes: [
        ['bronze-drum-1', { over: 'looming-2' }],
        ['bronze-drum-3', { over: 'looming-1' }],
      ],
    },
    duel: { long: 1.4, loud: -14, fade: 0.8, above: 45, takes: [['bronze-drum-2']] },
    fall: {
      long: 2.2,
      loud: -13,
      fade: 1.2,
      above: 45,
      takes: [['bronze-drum-2', { over: 'blast-2' }]],
    },
    stamp: { long: 0.7, loud: -13, above: 45, takes: [['stomp-2']] },
    stomp: { long: 0.8, loud: -13, above: 45, takes: [['stomp-1']] },
    thunder: { long: 2.4, loud: -11, fade: 1.2, above: 45, takes: [['thunder-1']] },
    fire: { long: 0.9, loud: -16, takes: [['sear-1'], ['sear-3']] },
    grain: { long: 1, loud: -18, takes: [['grain-1', { over: 'grain-2' }]] },
    garden: { long: 1.9, loud: -17, fade: 0.8, takes: [['guzheng-flower-1']] },
    win: { long: 2.9, loud: -13, fade: 1, takes: [['guzheng-win-2'], ['guzheng-win-3']] },
    lose: { long: 2.4, loud: -15, fade: 1, takes: [['guzheng-lose-1'], ['guzheng-lose-2']] },
  },
  'co-vay': {
    stone: {
      long: 0.3,
      loud: -21,
      above: 150,
      takes: [
        ['go-stones-1', { from: 0.2 }],
        ['go-stones-1', { from: 1.9 }],
        ['go-stones-2', { from: 1.78 }],
      ],
    },
    lid: {
      long: 0.2,
      loud: -29,
      above: 150,
      takes: [
        ['go-drop-1', { from: 0.4 }],
        ['go-drop-3', { from: 0.22 }],
        ['mahjong-tap-2', { from: 0.23 }],
      ],
    },
    stir: { long: 1.2, loud: -33, fade: 0.5, above: 200, takes: [['go-stir-1', { from: 0.28 }]] },
    win: { long: 2.9, loud: -20, fade: 1.2, takes: [['koto-win-1']] },
    lose: { long: 2.4, loud: -23, fade: 1.2, takes: [['guzheng-lose-1']] },
  },
  'o-an-quan': {
    drop: {
      long: 0.22,
      loud: -21,
      above: 150,
      takes: [
        ['go-stones-1', { from: 0.2 }],
        ['go-stones-1', { from: 1.9 }],
        ['go-stones-2', { from: 1.78 }],
        ['go-drop-3', { from: 0.22 }],
      ],
    },
    lift: { long: 0.45, loud: -26, fade: 0.2, above: 200, takes: [['go-stir-1', { from: 0.28 }]] },
    take: { long: 0.7, loud: -19, fade: 0.3, above: 200, takes: [['go-stir-1', { from: 0.9 }]] },
    pick: { long: 0.15, loud: -29, above: 150, takes: [['go-drop-1', { from: 0.4 }]] },
    quan: { long: 1.7, loud: -15, fade: 0.9, above: 60, takes: [['bronze-drum-3']] },
    win: { long: 2.6, loud: -15, fade: 1, takes: [['guzheng-win-1']] },
    lose: { long: 2.4, loud: -17, fade: 1, takes: [['guzheng-lose-2']] },
  },
  'mat-chuoc': {
    draw: {
      long: 0.12,
      loud: -26,
      takes: [
        ['mahjong-tap-1', { from: 0.52 }],
        ['mahjong-tap-3', { from: 0.46 }],
      ],
    },
    throw: {
      long: 0.28,
      loud: -15,
      takes: [
        ['mahjong-slap-1', { from: 0.35 }],
        ['mahjong-slap-2', { from: 0.28 }],
        ['mahjong-slap-3', { from: 0.31 }],
        ['mahjong-slap-4', { from: 0.33 }],
      ],
    },
    take: {
      long: 0.3,
      loud: -17,
      takes: [
        ['mahjong-push-1', { from: 0.64 }],
        ['mahjong-push-2', { from: 0.32 }],
        ['mahjong-push-3', { from: 0.48 }],
      ],
    },
    shuffle: {
      long: 1.8,
      loud: -18,
      fade: 0.5,
      takes: [
        ['mahjong-storm-3', { from: 0.3, over: 'mahjong-storm-4' }],
        ['mahjong-storm-4', { from: 0.6, over: 'mahjong-storm-2' }],
      ],
    },
    deal: {
      long: 0.32,
      loud: -20,
      takes: [
        ['mahjong-block-1', { from: 0.22 }],
        ['mahjong-block-2', { from: 0.22 }],
        ['mahjong-block-3', { from: 0.31 }],
      ],
    },
    reveal: {
      long: 0.7,
      loud: -18,
      takes: [
        ['mahjong-row-2', { from: 0.48, over: 'mahjong-row-3' }],
        ['mahjong-row-3', { from: 0.44, over: 'mahjong-row-1' }],
      ],
    },
    flower: {
      long: 1.2,
      loud: -18,
      fade: 0.4,
      takes: [['guzheng-flower-1'], ['guzheng-flower-2'], ['guzheng-flower-3']],
    },
    select: {
      long: 0.1,
      loud: -28,
      takes: [
        ['mahjong-tap-2', { from: 0.23 }],
        ['mahjong-tap-4', { from: 0.41 }],
      ],
    },
    call: { long: 0.42, loud: -15, takes: [['wood-1', { from: 0.25 }]] },
    ready: { long: 1, loud: -18, fade: 0.4, takes: [['guzheng-note-2']] },
    win: {
      long: 2.9,
      loud: -12.5,
      fade: 1,
      takes: [['guzheng-win-1'], ['guzheng-win-2'], ['guzheng-win-3']],
    },
    lose: { long: 2.4, loud: -14, fade: 1, takes: [['guzheng-lose-1'], ['guzheng-lose-2']] },
    drawn: { long: 2, loud: -16, fade: 0.8, takes: [['soft-gong-1']] },
    pay: { long: 0.75, loud: -22, takes: [['chips-1'], ['chips-2', { from: 0.52 }]] },
  },
  'no-than': {
    rock: {
      long: 0.8,
      loud: -15,
      above: 60,
      takes: [['rockfall-1'], ['rockfall-2'], ['rockfall-3']],
    },
    roar: { long: 1.9, loud: -14, fade: 0.6, takes: [['roar-1'], ['roar-2']] },
    gong: { long: 1.3, loud: -20, fade: 0.8, takes: [['soft-gong-1'], ['soft-gong-2']] },
    gnaw: { long: 0.22, loud: -20, takes: [['crunch-1'], ['crunch-1', { from: 1.1 }]] },
    hammer: { long: 0.3, loud: -19, takes: [['mallet-1'], ['mallet-2']] },
    spark: { long: 0.9, loud: -16, fade: 0.6, above: 70, takes: [['thunder-1']] },
  },
  'lo-ren': {
    hammer: {
      long: 0.42,
      loud: -14,
      above: 220,
      takes: [
        ['pickaxe-big-1', { over: 'pickaxe-3' }],
        ['pickaxe-big-2', { from: 0.1, over: 'pickaxe-2' }],
        ['pickaxe-big-3', { over: 'pickaxe-4' }],
        ['rock-1', { from: 0.15, over: 'pickaxe-1' }],
      ],
    },
    cold: { long: 0.3, loud: -17, above: 500, takes: [['pickaxe-1'], ['pickaxe-4']] },
    bellows: {
      long: 0.5,
      loud: -21,
      fade: 0.3,
      takes: [
        ['gas-1', { above: 150 }],
        ['gas-2', { above: 150 }],
      ],
    },
    coals: { long: 1.1, loud: -21, fade: 0.5, takes: [['oil-2', { from: 0.7 }], ['sear-2']] },
    burn: { long: 0.7, loud: -17, takes: [['sear-1'], ['sear-3']] },
    quench: { long: 1.9, loud: -14, fade: 0.9, takes: [['sizzle-1', { over: 'sear-1' }]] },
    out: { long: 0.7, loud: -19, takes: [['splash-1']] },
    grind: {
      long: 0.36,
      loud: -21,
      above: 1200,
      fade: 0.1,
      takes: [
        ['sparks-1', { from: 0.1 }],
        ['sizzle-2', { from: 0.3 }],
      ],
    },
    strike: { long: 0.4, loud: -14, takes: [['slice-1'], ['slice-2'], ['slice-3']] },
    soak: { long: 0.4, loud: -16, takes: [['rock-2'], ['rock-3', { from: 0.08 }]] },
    hurt: { long: 0.35, loud: -14, takes: [['bump-1'], ['bump-2'], ['bump-3']] },
    growl: { long: 1.1, loud: -17, fade: 0.4, takes: [['chitter-1']] },
    fall: { long: 0.8, loud: -13, takes: [['rockfall-1']] },
    snap: { long: 0.9, loud: -12, takes: [['pickaxe-big-1', { over: 'crumble-1' }]] },
    pour: { long: 0.4, loud: -20, takes: [['pickaxe-3'], ['clack-2']] },
    buy: { long: 0.8, loud: -20, takes: [['coins-2']] },
    cheer: { long: 1.9, loud: -17, fade: 0.8, takes: [['cheer-1']] },
    ready: { long: 1.6, loud: -18, fade: 0.8, takes: [['temple-bell-1']] },
  },
};
