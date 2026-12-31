# Games and the SDK

Where to look:
- **Examples**: `games/caro` (Caro) is the new platform's test Game: `manifest.ts`,
  `server/` (rules with room options and a computer player) and `client/` (TypeScript + canvas,
  no engine). `scene.ts` draws a sheet of squared paper on a school desk and a pen for each side:
  the desk, the sheet and all dry ink are one picture, and each frame repaints only the rectangles whose
  items (a key and a hash of their look) changed, so nothing is drawn while nothing moves; a new thing
  on the sheet is a `Show` with a box that holds all of its pixels. All ink is a `Writing` of strokes in
  cells (`strokes.ts`, tested), which the pen's path (`tipAt`) and the drawn part (`inkAt`) share, and a
  pen is a `Hand` with timed steps (`motion.ts`, tested). When the board grows the sheet unfolds
  (`paper.ts`). The player's mark is written at the tap and taken back if the server refuses it; a finger
  marks where it is lifted, with a loupe over small cells. The desk and the pens are painted by
  `node scripts/caro-art.mjs`. `?demo[=seed]&as=<x|o>&skip=<n>&play&low` plays with no server (`play`:
  you hold that side), `&moves=4.4,4.3,...` plays given marks, `&tie` shows a draw, and
  `window.caro.at(x, y)` tells browser tests where a cell is.
  `games/dat-bom` (Đặt Bom) is the Realtime example: a `RealtimeGame` with a `bot` hook, its
  arena physics in `server/game/arena.ts`, and a Three.js client in `client/` (`scene.ts` moves
  models built in `pieces.ts` and textures painted in `art.ts`, by the tested curves of `motion.ts`;
  marks, fire, debris and particles are one instanced draw call each, in `fx.ts` and `particles.ts`,
  and only what stands still casts into the shadow map, drawn again when a crate goes; what the view
  sees happen it tells `onEvent`, which plays the sounds; `?demo[=seed]` plays a Match of four
  computers with no server; `sync.ts` interpolates snapshots 150 ms behind the server and
  `predict.ts` replays `walk` on the player's own character so keys answer at once). A Game made
  for the new platform needs only `server/index.ts`; the legacy registry skips it.
  `games/tien-len` (Tiến Lên) is the Turn-based example with hidden hands: rounds, a turn clock,
  `bot` that also plays the seat of anyone who leaves (so it has no `onLeave`), and `finish`
  with places and scores. Its computer plays rounds out ahead on guessed hands (`server/game/search.ts`)
  with quick rules (`bot.ts`); `npm run simulate -w @xomdao/game-tien-len -- [--games 200]
  [--seats 2,3,4]` measures it against the old one (`sim/baseline.ts`). Run it after changing
  either. Its client is a Godot project in `godot/` (the reference Godot Game):
  `main.gd` presents each `match:state` push paced one after another, and shows the player's own play
  at the tap, taking it back if the server refuses it. `table_view.gd` bakes the table into one
  picture per window size, `card_view.gd` draws a card from one sheet (so all cards batch), and
  `fx.gd` draws every passing effect in one item. `low_processor_mode` draws nothing while nothing
  moves: animate with tweens that end, never with an endless `_process` redraw, and keep its sleep at
  1 µs (the web build waits it out in a busy loop). `godot/art`, `godot/fonts` and `godot/sounds` link
  into `assets/`; `cards`, `table`, `inlay` and `effects` there are painted by
  `node scripts/tien-len-art.mjs` (`scripts/lib/tien-len-paint.js`, whose sheet layouts `card_view.gd`
  and `style.gd` mirror). The other `assets/*.webp` and `sources/` are the legacy AI-made art, which the
  client does not use.
  `games/co-ty-phu` (Cờ Tỷ Phú) is the Turn-based Three.js example (`client/`: a queue of
  pushes played one after another, and the decision panel from pure, tested code). It has a balance simulator: `npm run simulate -w
  @xomdao/game-co-ty-phu -- [--games 500] [--seats 2,3,4] [--tuning '<json>']` plays computer
  Matches with no server and prints their length, first Bankruptcy and Takeovers. Its numbers
  are in `server/game/tuning.ts`; run it after changing one. Its own notes are in
  `games/co-ty-phu/AGENTS.md`.
  `games/hai-chien` (Hải Chiến) is the hidden-information Three.js Game: the view hides the other
  fleet until sunk (and which ship a hit was on, from everyone but its owner), and the computer aims
  by probability density (`server/game/bot.ts`). Its client draws the whole battle in about eight
  calls: one mesh for everything solid (ships of both paints, the rock, the shell, the gulls; sculpted
  in code in `ships.ts`, where a sinking hull breaks in the vertex shader), one for both seas' grid,
  fog and aim (`chart.ts`, fed by a small data texture), instanced flat marks under and over the ships
  (`marks.ts`), and the particles. The water (`water.ts`) is the dear part: it is painted into a small
  picture and stretched behind the rest. The ships' material is `transparent` only so that they are
  drawn after the charts. A shell leaves at the tap and lands with the server's answer; `PACE` in
  `server/game/model.ts` times the client's animations and the computer's wait for them, so change
  both there. `?demo[=seed]&level=<level>&skip=<n>&play&low` plays with no server (`play`: you hold the
  first seat), and `window.haiChien.at('home'|'enemy', x, y)` says where a cell is on screen.
  `games/ca-ngua` (Cá Ngựa) is the Turn-based Three.js Game built for its effects and drawn in about ten
  calls: what stands still (board, table, drum) is baked into one picture on each resize (`bake` in
  `client/scene.ts`), and over it go one instanced mesh each for the horses, the marks on the board
  (`marks.ts`) and the particles, plus the die and the shadows, only while something moves. A horse is
  sculpted once in code (`horse.ts`) and its joints turn in the vertex shader from a `Pose`; every
  gait is a tested curve in `motion.ts`, and the die's throw a tested simulation in `throw.ts`, turned so
  that the rolled face ends up. `PACE` in `server/game/model.ts` times the client's animations and the
  server's wait for them, so change both there. The player's move plays at the tap (`foreseen` in the
  tested `present.ts` tells whether the server agreed). `?demo[=seed]&seats=<n>&skip=<n>&play&low` plays
  computers with no server (`play`: you hold the first seat), and
  `?stage=<kick|leave|roll|gate|finish|win>` plays one thing from a set position; the
  computer seats anyone who leaves (no `onLeave`).
  `games/co-vay`, `games/co-vua` and `games/co-tuong` (Cờ Vây, Cờ Vua, Cờ Tướng) are board
  Games on a canvas, each with its rules engine in `server/game/` shared by the referee, the
  client's hints and the computer (Monte Carlo tree search for Cờ Vây, alpha-beta for the other
  two; work counted in playouts or nodes, never time). Each has `npm run simulate -w
  @xomdao/game-<id> -- [--games 10] [--levels hard,normal]`, which plays computer Matches with no
  server and prints wins and the slowest move; keep that move well under the server's hook limit.
  Cờ Vua's client looks across the table in a parallel view, with no Three.js: its board, pieces,
  shadows, the turns of a knocked piece and the falling kings are sprites rendered once by
  `node scripts/co-vua-art.mjs` (`scripts/lib/co-vua-paint.js`; the sheet sizes and view are mirrored
  in `client/sprites.ts` and `scene.ts`). `scene.ts` keeps what stands still in one picture, lists what
  is on top each frame with a key and a hash, and repaints only the rectangles whose items changed
  (`merge` in the tested `layout.ts`), so nothing is drawn while nothing moves: a new thing that is
  drawn needs its look in its hash and all of its pixels in its box. Movement is timed tracks over the
  tested curves of `motion.ts`. `?demo[=seed]&as=<w|b>&low` plays two computers with no server, and
  `?stage=<fen>&moves=e2e4,...` plays given moves from a position.
  Cờ Tướng's client is drawn the same way (`node scripts/co-tuong-art.mjs`, `scripts/lib/co-tuong-paint.js`;
  both painters use `scripts/lib/paint-studio.js`, so check Cờ Vua's images too after changing that). Its pieces
  come with Chinese and with Vietnamese names (`pieces-*`, `faces-*`), and a piece turning in the air is
  no sheet of frames: `disc` in `scene.ts` draws the flat face through the axes that `axes` in `motion.ts`
  gives. Each kind has its `Gait` there (a cannon that takes is fired over its screen). `?demo` and
  `?stage=<fen>&moves=h2e2,...` work as Cờ Vua's do, and `&labels=viet` shows the Vietnamese names.
  Cờ Vây's client is made the same way (`node scripts/co-vay-art.mjs`, `scripts/lib/co-vay-paint.js`, also on
  `paint-studio.js`), with one more layer: with up to 361 stones, those at rest are kept in a picture of
  their own (`base` in `scene.ts`), mended only around the points whose code in `rest` changes, so what a
  point shows at rest must be in its code. Things on their way are `Track`s that stand in for the stone on
  their `point`. The board is seen from straight above, so that it is square and its stones are round (the owner
  found a tilted, squashed one ugly); a lifted stone grows and its shadow slides off. The table, with a window's light through
  bamboo, is painted per window size (`table.ts`), taken stones lie in the lids (`lidSpot` in `layout.ts`), and the final count goes over the board by `sweepAt` in the tested
  `present.ts`, whose `tryPlay` also places the player's stone before the server answers. A finger aims with
  a loupe and confirms with a second tap or "Đặt quân"; a mouse click places at once. `?demo[=seed]&as=<b|w>&low`
  plays two computers with no server; `&skip=<n>` starts `n` moves in, `&end=<n>` ends it there by counting
  (`&resign`: by resigning), and `window.coVay.at(x, y)` tells browser tests where a point is.
  `games/co-dam` (Cờ Đam) is the board Game in Three.js: draughts with optional captures and
  flying kings (`server/game/rules.ts`), an alpha-beta computer on its own compact board
  (`bot.ts`, nodes counted) and the same `simulate`; a tap picks a piece and a second tap ends its
  move, asking for the next landing only when two captures end on the same square. Its client lays
  the board on a park's stone table: `scene.ts` keeps each piece as a pose and draws them all as
  instances, moved by the tested curves of `motion.ts`; the marks (`marks.ts`) and the particles are
  one draw call each, the shadow map is redrawn only when a piece moves, and the leaves' shade is a
  texture that sways in the materials (`underLeaves`). A board seen from White's side is laid out
  the other way round (`spot`), never turned. `?demo[=seed]&as=<b|w>&low` plays two computers with
  no server.
  `games/o-an-quan` (Ô Ăn Quan) is the mancala of the village yard on a 2D canvas. The board is a ring of 12
  squares (`server/game/model.ts`); `sow` in `rules.ts` tells a move as `Step`s, which the client plays one by
  one, and `PACE` in `pace.ts` times them for both sides (the computer waits `last.ms`). `scene.ts` keeps one
  `Stone` per stone for the whole Match, moved on tracks of keys (`motion.ts`), and `settle` puts them where a
  State says; `layout.ts` (tested) places squares, heaps and the banana leaves of taken stones; `art.ts` paints
  the yard once per window size. Points below zero are stones owed. `npm run simulate -w
  @xomdao/game-o-an-quan -- [--games 20] [--levels hard,normal] [--young taken]` plays computers.
  `?demo[=seed]&play&skip=<n>&as=b&low&foresee` plays with no server, `&board=5,...,0q,...&taken=24q,15&moves=2+,7-&once`
  plays given moves, and `window.oAnQuan.at(square)` tells browser tests where a square is.
  `games/bai-cao` (Bài Cào) is the card table in Three.js: rounds of bet, deal and reveal ended
  by timers (`server/game/BaiCaoGame.ts`), hands hidden in `view` until turned over, the computer
  seating anyone who leaves. Its client's view never moves, so `scene.ts` draws the table, floor and
  props once into a picture (`bake`) and each frame lays it behind one instanced draw call each of
  cards, chips and soft shadows (`shaders.ts`); nothing is drawn while nothing moves. A new thing that
  stands still goes into `still`, one that moves into the instances. The player peels a card by its corner
  (`PEEL_*` in the tested `motion.ts`, folded in the card's vertex shader) or taps it; `layout.ts`
  (tested) lays the table out for the window's shape. All 52 faces are painted from paths in `art.ts`.
  `?demo[=seed]&seats=<n>&play&low` plays a Match with no server: `play` leaves you your own seat.
  `games/mau-binh` (Mậu Binh) arranges in secret: `submit` is a secret event and `view` shows
  only who is done until the round's `RoundResult` is out; the computer arranges with
  `server/game/arrange.ts` (also the client's "Tự xếp"), and the client times its reveal to
  `REVEAL` in `model.ts`, which the server waits for. The client draws like Bài Cào's: `scene.ts`
  bakes what stands still and draws the cards, shadows and glows in one instanced call each, only
  while something moves. `layout.ts`, `motion.ts` and `present.ts` (what a reveal says and scores)
  are pure and tested; a new thing on the table gets its room in `layout.ts`, whose test checks every
  window shape and seat count for overlaps. `window.mauBinh.slotScreen(row, i)` tells browser tests
  where a card is. `?demo[=seed]&seats=<n>&play&low` plays a Match with no server.
  `games/mat-chuoc` (Mạt Chược) is played by exactly four: after a discard the State goes to `claim`,
  where each seat that can take it answers in secret (`claims.options`, `answers`; the strongest claim
  wins once nobody still thinking could beat it). `server/game/hand.ts` measures how far a hand is
  from winning (also the client's "Chờ" and hint), `scoring.ts` counts phán, `bot.ts` plays;
  `npm run simulate -w @xomdao/game-mat-chuoc -- [--games 50] [--min-fan 0]` prints how hands end.
  Its Three.js client draws all tiles as instances of one block; `TableView.sync` compares any view with
  what is on the table and sends each tile (known by its number, or an anonymous back) to its place, so a
  new kind of move needs no animation of its own. The player's tiles are placed in px (`rackSpots` in the
  tested `layout.ts`) and stand in front of the camera in a second mesh that casts no shadow. The faces
  are painted by `art.ts`; their characters come from a subset of Noto Serif TC, so a new character needs
  a new subset (`pyftsubset`). `?demo[=seed]&play&low&fast&skip=<n>` plays a Match with no server,
  starting `n` moves in; `window.matChuoc.hand()` tells browser tests where to tap.
  `games/tam-quoc-sat` (Tam Quốc Sát) is a card game for exactly four, with hidden roles or 2 against 2.
  What is still to be settled lies on a stack of `Frame`s, worked through by `server/game/table.ts` until
  someone has to answer (`ask`); a new card or skill is a frame or a branch there, its aim in `rules.ts`
  (shared with the computer, `bot.ts`, and the client). Everything that happens is a `Happening` in `log`,
  and `PACE` in `model.ts` says how long each is shown; the server waits for it. The client replays them
  one by one over its last view (`apply` in the tested `present.ts`, which must end equal to the server's
  view), each with its overlay: `moves.ts` for blows, blocks and small effects, `scenes.ts` for the whole
  window (opening, a skill's first use, duels, armies, a fall, the end). Two WebGL2 canvases draw them, the
  living paintings under the table (`stage.ts`) and the effects over it (`fx.ts`), with sprites from one
  sheet of brush marks (`marks.ts`) and paintings that breathe, blink, burn and glow in a shader
  (`shaders.ts`, `heroes.ts`). `npm run simulate -w @xomdao/game-tam-quoc-sat` prints how often each role and
  general wins. `?demo[=seed]&play&low&fast&skip=<n>&mode=doi&offers=<n>` plays a Match with no server, and
  `window.tamQuocSat` (`board`, `moves`, `scenes`) lets a browser test show one overlay.
  `games/rao-lang` (Rào Làng) is a race over a yard of 9 × 9 plots for 2 to 4, where a turn is a step or a
  fence. A fence is one number (`slot`, header of `server/game/model.ts`); `rules.ts` says where one can
  stand and how far home is, for the referee, the computer (`bot.ts`, a paranoid alpha-beta with positions
  counted) and the client's step counts. `npm run simulate -w @xomdao/game-rao-lang -- [--games 10] [--levels
  hard,normal]` plays computer Matches (one level per seat). Its Three.js client lays everything out from
  the viewer's edge (`client/aim.ts`, tested, which also tells what a tap means) round a village that never turns
  (`models.ts`), and draws only while something moves. A mouse click builds at once; a finger places the fence and
  confirms. `?demo[=seed]&seats=<n>&skip=<n>&level=<level>&play&low` plays with no server (`play`: you hold the first
  seat); `window.raoLang.cellAt(cell)` and `.slotAt(slot)` tell browser tests where to tap.
  `games/xuc-xac-noi-doi` (Xúc Xắc Nói Dối) is Liar's Dice for 2 to 6: `view` holds only the viewer's dice until a
  claim is called, and the computer (`server/game/bot.ts`) is given no more than a player sees (`Seen`). `PACE` in
  `server/game/model.ts` times the reveal, which the server waits for (`revealMs`). In the client `layout.ts` (tested on
  every window shape and seat count) places everything in px, and `scene.ts` (Three.js) finds the point of the table under each
  place, so a new thing on the table gets its room in `layout.ts`. `npm run simulate -w @xomdao/game-xuc-xac-noi-doi --
  [--games 200] [--seats 2,4,6] [--dice 5]` prints how long Matches last and how often calls are right.
  `?demo[=seed]&seats=<n>&dice=<n>&plain&play&skip=<n|call>` plays with no server (`skip=call` starts as a claim is about to
  be called).
  `games/thuong-hoi-ngoc` (Thương Hội Ngọc) is a race of gems and jewels for two to four, with nothing hidden
  but the order of the decks. A kind of jewel (`KINDS` in `server/game/cards.ts`) has one price, turned around the
  wheel of gems, so change prices there; `rules.ts` (`problem`, `play`) is shared by the referee, the computer and the
  client. `npm run simulate -w @xomdao/game-thuong-hoi-ngoc -- [--games 100] [--levels hard,normal] [--seats 2,3,4]`
  prints how long Matches last and what gets bought: run it after changing a price, and tune `WEIGHTS` in `bot.ts`
  again, since a good player must still need cheap jewels to afford the dear ones. The client is HTML and SVG:
  `art.ts` draws gems and jewels as symbols in the tones of a `.g0`-`.g5` class, `layout.ts` (tested) lays out any
  window, and `main.ts` shows each view at once and flies what its `deed` moved over it.
  `?demo[=seed]&seats=<n>&skip=<n>&target=<n>&pace=<ms>&play&watch&low` plays a Match with no server.
  `games/trung-thu` (Câu Cá Trung Thu) is a small Realtime Game: fish swim, take floats and bite
  in `server/game/pond.ts`; an input is one action (`cast` to a point, or `pull`). Its client
  (Three.js) turns each line into a `LineShow` (`client/present.ts`, tested): a phase that runs on
  the picture's own clock between snapshots, shows the player's cast or strike at the tap and takes
  it back if the server refuses, and says what happened (`LineEvent`) for the splashes and sounds.
  The player's own line goes by the newest snapshot, so a bite shows as early as possible. What
  never moves is one mesh with its light baked in (`bake` in `pieces.ts`); `?demo[=seed]&seconds=<n>`
  plays a Match of four computers with no server.
  `games/bom-nguyen-to` (Bom Nguyên Tố) builds on Đặt Bom's arena: the State opens in a `pick`
  phase (an element per player, `ready`) before the countdown, and `server/game/arena.ts` adds
  element bombs, skills, dash, pickups, rings of stone and teams (`side`); the client predicts
  the dash too. The client is laid out like Đặt Bom's; its buddies (`buddies.ts`) are one skinned
  mesh each, built from coloured shapes on named joints that `scene.ts` turns, and also paint the
  portraits of the pick and the HUD. What never turns drops the triangles neither the camera nor the
  sun sees (`Model.shed`). `?demo[=seed]&pick=<s>&skip=<s>&teams&low` plays a Match of four computers
  with no server: `pick` keeps the pick open, `skip=110` starts just before the stones fall.
- **Bắn Trứng** (`games/ban-trung`) is the solo example (see "Solo Games"): an egg shooter whose
  rules (`server/game/rules.ts`, numbers in `tuning.ts`) are one deterministic `step`. Its client
  (Three.js) paints the cardboard box once per window size on canvases under and over the scene
  (`cardboard.ts`), and draws every egg as an instance of one mesh wearing a skin from one sheet
  (`eggs.ts`, `skins.ts`: a new kind is a painter there, a `BURST` and an entry in `KINDS`), flat
  pictures in two more calls (`sprites.ts`) and the gun from planks of board (`gun.ts`).
  `npm run simulate -w @xomdao/game-ban-trung` prints how long runs last at several speeds of
  hand; run it after changing `tuning.ts`. `?demo[=seed]&auto` lets the computer play with no server.
- **Vựa Lúa** (`games/vua-lua`) is the solo Game that never ends: a rice farm. Its rules
  tick 10 times a second in `server/game/`: `content.ts` lists every good, crop, workshop, recipe,
  upgrade, customer and goal, `tuning.ts` the numbers, `farm.ts`, `works.ts` and `trade.ts` a tick of each
  part, `rules.ts` the inputs, and `goneFor` what the family earned while the player was away (one
  sum, never a replay). Money is in thousands of đồng. `player.ts` is a computer player: `npm run simulate -w
  @xomdao/game-vua-lua -- [--runs 3] [--hours 4] [--taps 2] [--heirs 1]` prints when it reaches each
  level; run it after changing `content.ts` or `tuning.ts`. A change to `State` needs `saveVersion` and
  `upgrade`: players keep a farm for weeks. What money (or golden grains) buys is a node of the tree of trades:
  `TREE` in `content.ts` gives its bough and what it needs, `tree.ts` its rank, price and standing, for the rules
  and the client alike; a node a farm already owns needs nothing more. Drones (`droneStep` in `farm.ts`) tap plots as the
  player does, on the jobs whose nodes are owned and the crew's duties allow. Crops, recipes and customers come with
  the family's level. The events of a tick tell every change of goods, money and fame (tested): the client
  shows them from there.
  The client is a 2D canvas that fills the window. Over it lie the purse, the weather, a face per order, the goal, four
  buttons (`hud.ts`) and every good the farm knows (`goods.ts`: three shelves that only grow, so a good
  never moves). `parts.ts` (tested) works out from the State which of these a farm has come to need; a new thing on
  the scene needs an entry there, a `data-part`, and room kept in `layout()` of `main.ts`, never over the field.
  A tap on a workshop, a good or a customer puts up a small card (`card.ts`), lists are pages of a book (`panels.ts`), and the tree is
  a page of its own (`tree-page.ts`, drawn by `tree-art.ts`, whose `SPOTS` say where each node hangs; a
  second tap on a node buys it). `beside.ts` (tested) finds a card's place next to what was tapped. Sounds that come often have
  no notes: the owner found chimes tiring. A new level sounds alone, without the coins of what brought it. `ledger.ts` turns
  events into flights and numbers on one canvas over the window (`fx.ts`); `tally.ts` holds back what is still in the
  air and pools many small changes into few. In the scene, `scene.ts` keeps
  the land of a season in one picture and every building, crop row and person as a sprite drawn once per
  scale by the painters (`land.ts`, `buildings.ts`, `crops.ts`, `people.ts`), `places.ts` (tested) says where
  all stands and what a tap means (the field is seen straight on, the village at an angle), and `icons.ts` draws the SVG
  icons. Pages and HUD are
  built once and `Live` writes only the texts that changed; a page is built again when its `key` changes.
  The Alegreya fonts have their digits remapped to lining tabular figures. `?demo[=seed]&auto&low` plays
  with no server; there `window.vuaLua.skip(seconds)` plays on at once, `state()` is the farm, and
  `window.vuaLua.at({ plot: 0 })` tells browser tests where a plot or `{ building: 'bep' }` is.
- **Xe Bánh Mì** (`games/banh-mi`) is a solo incremental Game: from a sidewalk cart to shops everywhere. A
  sandwich is a bit mask over `FILL_IDS` (`sandwich.ts`), so the order of `FILLINGS`, `COMBOS` and `PLACES` in
  `content.ts` is part of every save: add at the end only. `shops.ts` has the economy, `guests.ts` the regulars
  (a wish is only asked if a sandwich grants it), `rules.ts` the inputs, the van, franchising and `goneFor`.
  `npm run simulate -w @xomdao/game-banh-mi -- [--runs 3] [--hours 3] [--taps 1.5] [--find 90]` prints when a
  player gets where; run it after changing `content.ts` or `tuning.ts`. The client is a 2D canvas
  (`scene.ts`: the street, or the board where fillings go in) beside a panel of pages (`panels.ts`, built like Vựa
  Lúa's); `foods.ts`, `people.ts`, `places.ts` and `stall.ts` paint. `?demo[=seed]&auto&low` plays with no
  server; there `window.banhMi.skip(seconds)` plays on at once, and `.at('stall')` tells browser tests where to tap.
- **Cúp Điện** (`games/cup-dien`) is the solo puzzle with levels: turn junction boxes on hexagons until
  every house has power and nothing shorts. One run is the way through all levels (`over` is never true; the
  score is the bulbs earned). `server/game/circuit.ts` (`flow`) says where the current goes and is shared by the
  rules, the client and the level maker; `rules.ts` holds the inputs. Levels are one line of text each
  in `data.ts` (`readLevel` in `levels.ts` says how), written by `npm run levels -w @xomdao/game-cup-dien`
  (about a minute): `sim/levels.ts` grows and scrambles a circuit by each level's `Plan`, and `sim/solve.ts` finds
  all of its answers, the cheapest of which gives the par and the hints. Bulbs are saved by a level's place in the
  list, so never make released levels again: add new ones with a new `saveVersion`. Its Three.js
  client draws in about 15 calls, only while something turns, lights up or sparks: `scene.ts` keeps
  what stands still (`pieces.ts`, the town around the board included) in one mesh, and pots, arms of wires and
  their light are instances; `layout.ts` (tested) turns the board a quarter on a tall window.
  `?demo&level=<1-48>&low` plays a level with no server and every level open, and `window.cupDien.at(cell)` tells
  browser tests where a cell is.
- **Gạch Bông** (`games/gach-bong`) is the solo Game of levels: a puzzle where pieces of tiles go on a
  floor so that each row and column has as many cells of each colour as its number says. The run never
  ends: its State holds the flowers (1 to 3) of every level and the floor being laid, and the score is
  their sum. `server/game/level.ts` reads a level and checks it, `rules.ts` has the inputs, hints and which
  levels are open. `levels.ts` is made by `npm run levels -w @xomdao/game-gach-bong` (about 30 s):
  `sim/levels.ts` says what each level is drawn from and how hard it should be, `sim/solver.ts` keeps only
  boards with one solution and rates them. Making them again changes the levels players know, whose
  flowers go by a level's place in `ALL`; new houses go at the end. The client is a 2D canvas: `scene.ts`
  bakes what stands still and draws numbers and pieces only while something moves, `art.ts` paints the tiles
  (`PATTERNS`, `DYES`), `houses.ts` gives each house its tiles and front, `layout.ts` (tested on every level
  and window shape) places all, and `street.ts` is the page of levels. `?demo&level=<n>&solved=<n>&low` plays
  with no server; `window.gachBong.piece(i)` and `.cell(x, y)` tell browser tests where to press and drop.
- **Tiệm Thuốc Bắc** (`games/thuoc-bac`) is the solo Game of trying things out: up to four ingredients, a base, a fire
  and a time either make a recipe or tell the player what is off (`judge` in `server/game/rules.ts`: one thing at a time,
  and only of recipes whose ingredients are at hand). The run ends when all recipes are found. `RECIPES` and `RAWS` are in
  `content.ts`; a run keeps recipes by `id`. Something `che` is used by another recipe and gets a drawer, anything else must not be
  (tested, as is that a new recipe can always be made in the worst order). A new recipe or ingredient needs its picture in `client/art.ts` (SVG text
  on 64 units, `TINT` for the pot's colour) and a clue a guest would say. What a drawer's thing is like and how it likes to be used is in `client/lore.ts` (tested: one for each):
  it must hint at the recipes that use it. The client is HTML and SVG: `scene.ts` has the room, the
  pot and ông lang, `hearth.ts` draws the flames, the embers and the soup on two canvases every frame, `fx.ts` the
  steam and sparks, `layout.ts` (tested) places all, `book.ts` is the notebook. `drag.ts` carries things to the pot (a tap
  puts them in too; the drawers scroll down in a wide window and sideways in a tall one, so that a pull to the pot is never a scroll), `heat.ts` is the fire's scale. The pot cooks on the client's clock and the brew is one input, sent as it is lifted. `?demo&found=<n>&low`
  plays with no server, `n` recipes in; `window.thuocBac.set(base, fire, items)` fills the pot.
- **Nối Thú Chợ Nổi** (`games/noi-thu`) is the solo Game of pairs against the clock: a rope with at most two
  bends joins two boats with the same animal (`server/game/path.ts`), and then the rest drift with the
  level's current (`current.ts`: every current is a list of lanes, head first, which poles and water
  hyacinth cut). The run never ends: the score is the sum of each level's best coins. Animals are dealt anew
  each time, so a level in `levels.ts` is only a map and numbers, known by its place in `LEVELS`: new ones go at the
  end. After each pair `rules.ts` mixes the animals if no pair is left, which the test proves on every
  level. `npm run simulate -w @xomdao/game-noi-thu -- [--runs 30]` plays every level with a quick and a slow
  player and prints pairs to choose from, stars and lost runs; run it after changing a level or `model.ts`.
  The client is a 2D canvas: `animals.ts` draws the 24 animals as SVG (awake and happy), `sprites.ts` paints all
  that floats once per size, `river.ts` the water and what lies around the board, `looks.ts` has the colours of
  each market, and `scene.ts` moves boats by glides from the rules' state, which is always ahead of the picture.
  On a tall window the board is turned over its diagonal (`spotOf` in the tested `layout.ts`).
  `?demo[=seed]&level=<1-48>&low` plays with no server; `window.noiThu.at(cell)` and `.pair()` tell browser tests
  where to tap.
- **Lò Pháo Hoa** (`games/phao-hoa`) is the solo incremental of chain reactions: one shot a night, then a
  workshop. A burst's sparks follow from its numbers alone (`server/game/fire.ts`), so `reachOut` in `rules.ts`
  works out once, as it bursts, which shells it lights and when (`fuse`), and the state holds shells but no sparks;
  the shader in `client/shaders.ts` draws the same curves, so change both. `content.ts` has the kinds of shell, their
  mixes, upgrades (two benches: money, and with `drone` the dragon's parts), secrets and places, `tuning.ts` the
  numbers, `sky.ts` how a night's shells hang, `drones.ts` the player's drones. `dragon.ts` lays the boss's path
  `AHEAD` ticks before its head, so a burst knows at once which joints it will hit; the client draws the dragon from
  that path (`client/dragon.ts` has its pictures). `npm run simulate -w
  @xomdao/game-phao-hoa -- [--runs 2] [--years 8] [--tries 8] [--nights]` prints each year of a computer player: the
  start of a place should leave most shells unlit and its end clear the sky. Run it after changing a
  number; `!` marks a dragon brought down. The client (`show.ts`, plain WebGL 2) keeps fires as instances and draws in about ten calls; `land.ts`
  paints each place twice, dark and lit, and the shader adds the second by the light in the sky. It lowers its own
  sharpness when frames are slow. `?demo[=seed]&place=<0-5>&night=<0-7>&rich=<purchases>&cash=<k>&slain=<dragons>&parts=<n>&shop&auto&fast&low`
  plays with no server; `window.phaoHoa.best()` tells browser tests where to shoot.
- **Dò San Hô** (`games/do-san-ho`) is the solo Game of finding sea urchins on hexagons, where creatures count
  differently (crab: its row, fish: ahead, jellyfish: two rings) and no level ever needs a guess. The run never
  ends; the score is the pearls (1 to 3) of every level. `server/game/level.ts` reads a level and says what each
  creature counts, `logic.ts` finds what is certain from what is open (`find`: by one creature, by two, by trying),
  which gives the hints and proves the levels, and `rules.ts` has the inputs. `levels.ts` is made by
  `npm run levels -w @xomdao/game-do-san-ho` (some minutes; `KEEP=3` is a quick try): `sim/levels.ts` has a `Plan`
  for each. Pearls go by a level's place in `ALL`, so never make released levels again; new waters go at the end. The
  client (Three.js) draws everything as instances of shapes from `models.ts` in about 20 calls; `scene.ts` writes
  their places only while something moves (`motion.ts`), but the water sways 30 times a second unless graphics are
  low. `wet` in `water.ts` puts the light of the waves on any material, `waters.ts` has each water's colours.
  `?demo&level=<0-59>&solved=<n>&low` plays with no server, `window.sanHo.at(cell)` tells browser tests where to tap.
- **Trâu Về Chuồng** (`games/trau-ve-chuong`) is the solo Game of sliding: a swipe sends the whole herd one way
  through the mud until each beast is stopped, and every one must end in its own pen. The run never ends; the score
  is the bells (1 to 3) of every level, fewer for more swipes than the par and for hints. `server/game/herd.ts` has
  the swipe (calf, hay, ditch, stubborn buffalo, duck) and the search over all positions (`solve`, used for the hints
  too), `levels.ts` reads a level's line of text. `data.ts` is made by `npm run levels -w
  @xomdao/game-trau-ve-chuong` (about 8 minutes): `sim/levels.ts` has a `Plan` for each. Bells go by a level's place
  in `ALL`, so never make released levels again; new places go at the end. The client (Three.js) draws in 11 to 25
  calls, only while something moves: `scene.ts` plays the slides of a swipe (`motion.ts`), `beasts.ts` and `actors.ts`
  are the animals and their faces, `land.ts` the field. On a tall window the field is turned over its diagonal
  (tested `layout.ts`). `?demo&level=<1-72>&low` plays with no server; `window.trauVeChuong.way()` tells browser
  tests the swipes left.
- **Tìm Cún Con** (`games/tim-cun`) is the solo Game of boxes: push them out of the way until the kid gets to every
  puppy. The run never ends; the score is the bones of every level, and only pushes count, not steps. `server/game/yard.ts`
  has what a step does (`move`: crates, barrels that roll, water that boxes fill, plates and gates) and the search over
  pushes (`search`; hints, level making), `levels.ts` reads a level's line of text. `data.ts` was made by `npm run levels -w
  @xomdao/game-tim-cun` (`sim/levels.ts` has a `Plan` for each place; `SECONDS` is how long it takes); bones go by a level's place in `ALL`, so never make released levels again: new places go at the end.
  The client (Three.js) draws only while something moves. The rules' state is always ahead of the picture: `scene.ts` plays
  each `Step` in a queue, `actors.ts` moves the kid and the puppies (found ones walk in the kid's `trail`), `figures.ts`,
  `props.ts` and `land.ts` build the models and `looks.ts` the colours of each place. A tap's meaning is `tapOn` in the
  tested `present.ts`; on a tall window the yard is turned over its diagonal (`layout.ts`). `?demo&level=<1-60>&low` plays
  with no server; `window.timCun.way()` and `.at(cell)` tell browser tests the steps left and where to tap.
- **Phá Đám Cưới Chuột** (`games/pha-dam`) is the solo Game of physics: a cat's sling throws fruit at the castles of a
  rats' wedding. The run never ends; the score is the seals of every level (rats out, few fruit, gold jar broken), kept as bits
  (`SEALS`) that several tries gather. `server/game/physics.ts` is a small rigid body engine (circles and convex polygons,
  stacks that sleep) in exact arithmetic; the impulses that hold a stack up are part of the state (`touch`), so a copy goes on to
  the same bits. `pieces.ts` has what everything weighs, takes and breaks (`BITE`: each fruit's force on each stuff), `rules.ts`
  the shots, tricks, harm and blasts, `levels.ts` reads a level's line of text, which sets things down on top of each other.
  Levels are thought up in `sim/designs.ts`; `npm run levels -w @xomdao/game-pha-dam` (about a minute) finds a way to win each
  (`sim/solve.ts`), prints how often a rough player does, and writes `data.ts` with the way, which gives the hints and proves the
  level in the tests. Run it after changing a design, a number in `pieces.ts` or anything in the physics: the ways are exact. Seals go
  by a level's place in `ALL`: new places go at the end. The client is a 2D canvas in the manner of a Đông Hồ print: `ink.ts` has the dyes,
  the line and the paper, `rats.ts`, `wares.ts` and `cat.ts` paint who and what, `places.ts` the backdrops, `land.ts` the ground;
  `view.ts` puts them together under `camera.ts` (tested) and draws at full pace only while something moves. `?demo&level=<1-40>&solved=<n>&low`
  plays with no server; `window.phaDam.way()`, `.shoot(x, y)` and `.at(x, y)` serve browser tests.
- **Bãi Giữ Xe** (`games/bai-giu-xe`) is the solo Game of a jammed parking lot: vehicles run until something is in
  their way, and leave for the customers, who want theirs in the order they stand in; others wait at the kerb. The
  run never ends; the score is the helmets of every level (emptied, within the par, a chain), kept as bits
  (`GOALS`) that several tries gather. `server/game/lot.ts` has what each kind does (`drive`), `solve.ts` the search
  (hints, level making), `levels.ts` reads a level's line of text, whose last word is a way with the fewest moves
  that has the chain. `data.ts` was made by `npm run levels -w @xomdao/game-bai-giu-xe` (`sim/levels.ts` has a `Plan`
  for each); helmets go by a level's place in `ALL`, so never make released levels again: new places go at the end.
  The client (Three.js) draws only while something moves. The rules' state is always ahead of the picture:
  `scene.ts` plays each `Drive` as tracks in time (`motion.ts`). `layout.ts` (tested) lays the site out for a wide
  window; a tall one shows it turned a quarter. `vehicles.ts`, `people.ts`, `town.ts` and `ground.ts` build the
  models, `looks.ts` the colours of each place. `?demo&level=<1-72>&low` plays with no server;
  `window.baiGiuXe.way()` and `.at(vehicle)` tell browser tests what to move next and where to tap.
- **Lò Rèn Cuối Xóm** (`games/lo-ren`) is the solo Game of a blacksmith: a customer orders a weapon against a beast, the
  player mixes metals, works them in four steps by hand and the customer fights with the result. The run never ends; the
  score is the seals (three a level). `server/game/content.ts` has every number (metals, alloys, beasts, the 30 `ROWS`;
  deeper levels grow from the last twelve), `craft.ts` what a mix makes, `steps.ts` the four steps, `fight.ts` works a whole
  fight out at once and `player.ts` is a steady hand (`work`) for tests and pictures. `npm run simulate -w
  @xomdao/game-lo-ren -- [--hand 0.8] [--tune]` plays the levels with a hand of that skill; run it after changing a number,
  and `rules.test.ts` proves that each level can be won with its wish met. The client is a 2D canvas (`smithy.ts` the shop
  and bench, `arena.ts` the fight, `steel.ts` the metal's outline and glow; `beasts.ts`, `folk.ts` and `wares.ts` are SVG)
  under HTML pages (`pages.ts`). Only a step of work pauses; the rest is against no clock. `?demo&level=<0->&coins=&scales=&stock=<id>:<n>,...&tools=<id>:<n>,...&alloys=<id>,...&low`
  sets a run up; `window.loRen` has `state()`, `work(ticks?)`, `mix(...)` and `spot(x)` for browser tests.
- **Đàn Kiến Tha Mồi** (`games/dan-kien`) is the solo incremental of an ant colony: the player draws scent trails
  on the floor of six places of a house, ants fetch what lies near them, and moving house starts over stronger. The
  score is what whole foods brought (`points`). In `server/game`, `content.ts` has the foods, enemies, places, rooms
  and gifts, `tuning.ts` the other numbers, `path.ts` the way around things, `colony.ts` the ants, `house.ts` all
  that falls, bites or comes down. A squad in the state stands for one or many ants (`headcount`), so the state
  stays under 20 KB. Saves hold a carried bit as its place in `KINDS`: append to `FOODS`, never reorder. `npm run
  simulate -w @xomdao/game-dan-kien -- [--runs 1] [--hours 3]` prints when a computer player opens each place and
  has the feast (first house: about an hour); run it after changing a number. The client is one WebGL 2 call of
  sprites (`gl.ts`) from one atlas over the place's floor, all rendered in Blender by `art/render.sh` (what stands on a
  floor is in `art/floors.py` where `ZONES` has its blocks: change both; `client/art.ts` knows the files, `TALL` and the
  size of each food); `swarm.ts` gives every ant its place and `book.ts` holds the pages. A tall window turns the floor
  a quarter (`layout.ts`). `?demo[=seed]&zone=<0-5>&food=<n>&auto&low` plays with no server;
  `window.danKien.skip(seconds)` plays on at once, `state()` is the colony, and `at(x, y)` tells browser tests where
  a spot of the floor is.
- **Đào Xuyên Đảo** (`games/dao-xuyen-dao`) is the solo incremental Game played in dives of about a minute: steer
  a digger down through eight layers until the lamp is out, sell, buy, go down again; past the core the player picks an
  artifact and starts over on the next island. `content.ts` lists layers, tools, upgrades, relics, artifacts and islands
  (saves know them by place or id: add at the end only), `tuning.ts` has the numbers, `economy.ts` what things cost
  and give (shared with the client), `ground.ts` lays a layer when the digger nears it, `dive.ts` is a tick of a dive,
  `beasts.ts` what lives in the ground (one kind a layer in `BEASTS`, saved by its place: burrows to ore, eats it, bites
  the bag, leaves when full, gives all back when slain; `BEAST` in `tuning.ts`), `bag.ts` what the digger carries and
  `rules.ts` the inputs, the camp and `goneFor`. An input is only a way to dig (`go`, 1 to 8), sent when it
  changes. `npm run simulate -w @xomdao/game-dao-xuyen-dao -- [--islands 3] [--slow 12] [--shop 8] [--all]` plays with
  the computer of `player.ts` and prints when each layer comes; run it after changing a number. The client is a
  2D canvas: `strips.ts` keeps each row of ground as a picture that is painted again only when its key (the kinds in and around it)
  changes, `things.ts` paints what lies in a cell, `figures.ts` who digs, `beasts.ts` the beasts, `surface.ts` the island, `fx.ts` what flies, and
  `scene.ts` puts them together with the camera and the dark. `camp.ts` has the pages, `column.ts` the depth
  column where a station is picked, `steer.ts` (tested) turns a drag, the mouse or keys into a way (the preference `control` can turn the mouse off).
  `?demo[=seed]&auto&layer=<0-7>&tools=<n>&islands=<n>&cash=<n>` plays with no server from further on;
  `window.daoXuyenDao.at(x, y)` and `.state()` serve browser tests.
- **Vớt Rác Biển** (`games/vot-rac`) is the solo incremental of cleaning the sea: steer a basket boat that sucks in the
  trash near it, sell at the raft, and between two trips buy upgrades and larger boats, and see creatures come back as a bay gets clean; past six bays the
  open sea goes on for ever. The score is the kilos taken (`kg`). In `server/game`, `content.ts` lists trash, hulls,
  upgrades, creatures, finds, letters and bays (saves know them by place: add at the end only), `tuning.ts` has the
  numbers and `economy.ts` what things cost and give (shared with the client). `bays.ts` lays a bay from its number alone,
  the same for everyone, so the state keeps one bit for each piece; a change to how it lays them needs a new `saveVersion`.
  A run is a chain of trips (`phase`): on the `sea` a clock and the petrol run down (`burn` in `sea.ts`; `going` is false until the
  first push and while something is read, so nothing moves), cans give petrol back, and either end opens the `yard`, the only place to
  buy or change bays; `out` starts the next. `fromEndless` brings saves from before trips along.
  `sea.ts` is a tick on the water, `rules.ts` the inputs and `goneFor`. Pieces never move in the rules; the client only
  shows them bob and fly. `npm run simulate -w @xomdao/game-vot-rac` plays with the computer of `player.ts` and prints when
  each bay opens (six in about 45 minutes and 27 trips, a person takes longer; `--trips 1` prints each trip); run it after changing a number. The client is WebGL 2 (`gl.ts`): the bed, what is under the water, the
  water and what floats are drawn in that order, sprites from one atlas painted at the start (`atlas.ts`, with
  `trash.ts`, `boats.ts`, `life.ts`, `finds.ts`), the sea in `shaders.ts` over `murk.ts`, the picture of how foul each
  place is. `helm.ts` steers, `pages.ts` has the yard, the chart and the book, `layout.ts` (tested) the camera and the arrows.
  `?demo[=seed]&bay=<n>&hull=<n>&clean=<share>&levels=<n>&fleet=<n>&cash=<k>&fuel=<share>&left=<s>&yard&auto&low` plays with no server from further on
  (`staging.ts`), `&guide=<n>` with the guide of a new player from step n; there `window.votRac.skip(seconds)` plays on at once, `state()` is the run, and `at(x, y)` and `spot('raft')`
  tell browser tests where things are.
- **Nỏ Thần** (`games/no-than`) is the solo incremental of holding a city wall: by day (no clock) the player shapes the
  field and buys, by night aims the main weapon while the lesser ones shoot by themselves. The score is 100 for each night
  held and the share of the next. In `server/game`, `content.ts` lists weapons, what can be built, foes, places, the tree
  (`NODES`; `room` is how many of a build may stand) and the turtle's perks (saves know foes, places and buildings by place or id: add at the end only), `tuning.ts` has the numbers, `power.ts` what
  things do and cost (shared with the client), `nights.ts` who comes in a night (the same for everyone), `field.ts` the ways to
  the wall over what was built (`waysTo`, one map for each `gait`), `foes.ts`, `arms.ts` and `harm.ts` a tick of a night, `rules.ts` the inputs and
  `goneFor`. `npm run simulate -w @xomdao/game-no-than -- [--runs 1] [--hours 3] [--every 0.6]` plays with the computer of
  `player.ts` and prints when each night is held (night 35 in about an hour, 50 in the fourth life); run it after changing a number. The Three.js client looks from above: `ground.ts`
  is one sheet of clay that ramparts and ditches are pressed into, `beasts.ts` and `works.ts` sculpt the models, `crowd.ts` draws
  each kind as instances whose joints turn in the vertex shader, `fx.ts` all that flashes in one call, and `scene.ts` puts the rules' state on screen.
  `builder.ts` (tested) has the day's tools, `drum.ts` and `shell.ts` draw the two pages as SVG (`SPOTS` says where a node hangs), and `pictures.ts` takes
  portraits from the models. A tall window looks along the field instead of across (tested `layout.ts`).
  `?demo[=seed]&night=<n>&spend=<bronze to build with>&cash=<n>&claws=<n>&arm=<no|da|lua|set>&play=<seconds>&auto&low` plays with no
  server from further on (`staging.ts`); there `window.noThan.skip(seconds)` plays on at once, and `at(x, y)` tells browser tests where a spot is.
- **Múa Rối Bóng** (`games/mua-roi-bong`) is the solo puzzle of shadows: things from the house are dragged and
  turned before an oil lamp until their shadows fill a chalk picture. One run is the way through all levels, as in
  Cúp Điện, and lanterns are saved by a level's place in `data.ts`: add levels at the end only. `things.ts` makes
  each thing of solids (`mesh.ts`), and `shadow.ts` casts them on a grid of the screen, shared by the rules, the tests
  and the client. A thing slips into its goal when it is near and its shadow there is alike (`slotFor` in `rules.ts`), so any
  pose that casts the same shadow is right. The tests check of every level that no thing is hidden, that the start is not
  the answer and that hints solve it. The Three.js client draws each shadow with the thing's own mesh into a
  texture, one colour channel a lamp, and `SCREEN_FRAGMENT` (`shaders.ts`) makes cloth, blur, chalk and gold of it;
  `acts.ts` has the scene of each finished picture (things move as puppets, `Show` draws ink and light), `words.ts`
  its riddle and lines, and `layout.ts` (tested) where screen, room and wheels go. `?demo&level=<1-40>&solved=<n>&low`
  plays a level with no server; `window.muaRoiBong` (`spot(item)`, `wall(x, y)`, `hint()`) serves browser tests.
- **2048 Sơn Mài** (`games/son-mai`) is the solo Game of 2048 on a lacquer tray. A tile is its power of two (`n` is 2^n) and
  `swipe` in `server/game/rules.ts` tells where each tile went, for the rules and the client's slide alike. An undo brings
  back the luck too (`rng` in `Past`), so it never draws another new tile for the same swipe. The client is a 2D canvas that
  draws only while something moves: `art.ts` paints each tile (`LOOKS`, `MOTIFS`), the tray and the pond once per window
  size, `scene.ts` plays one `Show` at a time and a new swipe cuts the last one short, `layout.ts` (tested) lays out any window.
  `?demo[=seed]&board=<16 powers>&score=<n>&undos=<n>&low` plays with no server from that board; `window.sonMai.ways()` tells
  browser tests which swipes move something.
- **Sudoku** (`games/sudoku`) is the solo Game of 150 levels in five grades, all open from the start. The run never
  ends; the score is the stars (1 to 3, one less for each hint) of every level times its grade's `worth`. In
  `server/game`, `board.ts` has the units and candidates, `logic.ts` solves as a person does (`TIER`: singles, locked
  digits, pairs, triples, fish and wings), which proves the levels, grades them and gives the hints, and `rules.ts` has the
  inputs; levels left unfinished stay in `drafts`. `levels.ts` is made by `npm run levels -w @xomdao/game-sudoku`
  (about 10 s) by the `PLANS` in `sim/levels.ts`. Stars go by a level's place in `ALL`, so never make released levels again;
  new grades go at the end. The client is HTML and SVG, a page of a newspaper: `grid.ts` changes only the cells whose look
  changed, `glyphs.ts` has the pen strokes of the written digits, `pile.ts` the page of levels, and `style.css` lays out a
  wide, a tall and a large window (which also shows the table and `ads.ts`). `?demo&level=<0-149>&solved=<n of each
  grade>&left=<empty cells>&ticks=<n>&low` plays with no server; `window.sudoku.answer()` serves browser tests.
- **Soon Games**: none now; a new one is added as described below.
- **Skills** in `.claude/skills/`: `anti-slop-game-ui` (when designing, implementing or reviewing a
  game's board, HUD, menus or overlays).
- **The source of truth for the API** is the header of `packages/sdk/src/game.ts` (the
  Turn-based `Game` class, `ctx.finish(places)`), of `packages/sdk/src/manifest.ts` (the
  Game manifest, `games/<id>/manifest.ts`) and of `packages/sdk/src/realtime.ts` (the Realtime
  `RealtimeGame`: `init`/`input`/`tick`/`view`/`result`/`bot`, a fixed tick and 10-20 Hz
  snapshots).

- `games/giu-ai` (Giữ Ải) uses 20 ticks per second. Mine crews, wave order and combat live in `server/game/PassGame.ts`. `?demo&level=1` opens a pass and `&battle` stages an attack.

## Two SDKs, for now

- `@xomdao/sdk` is the SDK of the new platform: `Game`, `turnRules`, `testGame`,
  `defineManifest`, `optionsSchema` and `GameServer` for Turn-based games; `RealtimeGame`,
  `realtimeRules`, `testRealtimeGame` and `RealtimeGameServer` for Realtime ones. New Game servers
  use it.
- `@xomdao/sdk/legacy` is the old one (`definePlugin`, `meta`, `ctx.reward`, dev commands). No
  Game uses it any more; the legacy registry in `@xomdao/shared` still imports it, and the rest of
  this file describes it. Delete both.

## Solo Games

`@xomdao/solo` (`packages/solo`) is the engine for Games for one player. A Game with `maxPlayers: 1`
in its manifest is a solo Game to the whole platform (`isSolo` in `@xomdao/sdk`).

- **Rules**: extend `SoloGame` (`packages/solo/src/game.ts` is the source of truth) and export
  `soloServer(manifest, new MyGame())` from `server/index.ts`. `step` changes the state in place, 60
  times a second, and must give the same bits in every browser and on the server: use `random(state)`,
  `sin` and `cos` from `@xomdao/solo`, never `Math.random`, `Math.sin`, `Math.pow` or the clock. The
  state is plain JSON.
- **How it runs**: the browser runs `step` itself, so input has no lag, and sends batches of timed
  inputs; the server replays them on its own copy and reads the score off that, so a client never
  says what it scored. Should the copies differ, the client takes the server's and replays on top.
- **Client**: `createSoloApp` (`@xomdao/solo/client`) wires the Bridge, frame loop, pause, quitting,
  the account's best and `?demo`. `Sounds` plays short effects at the Hub's volume.
- **Saves**: every run is saved by the platform; a Game writes no code for it. The server keeps the
  whole state 15 s after a move and when the player leaves, drops or the server stops. The next
  Match goes on from it unless the player picks "Chơi mới"; the run's end drops it. A change to the
  state's shape raises `saveVersion` and turns old states into new ones in `upgrade` (without it
  they are dropped). `resume(state, awaySeconds)` gives what grew while the player was away.
- **Challenge of the day**: adding the Game to `DAILY_GAMES` (`packages/shared/src/daily.ts`) gives everyone one run a day on the same seed, with its
  own save and board (Bắn Trứng). Its rules must draw from `part(seed, n)` (`games/ban-trung/server/game/part.ts`) what should not depend on how the
  player plays (the nth row, the nth egg); one shared sequence drifts apart after the first move.
- **Games that never pause**: `background: true` for `createSoloApp` plays on in a hidden tab.
- **The Hub's menu**: while the corner menu, settings, rules or "Rời ván?" is open, `createSoloApp` stops the ticks, `onFrame`
  and CSS animations (`runner.held`), `background` or not, and goes on when it closes. A Game does nothing for it, but time its
  play by ticks and `dt`, and let go of held keys on the window's `blur`.
- **Platform**: quitting settles the run; leaving saves it. The backend keeps each account's best,
  saved runs included (`best` in `player_stats`) and `ranking:get` ranks a solo Game by it. The Hub shows that board in
  the waiting room and Results, and passes the best to the Game as `init.best`.
- A client that lies about its score is caught; a program that plays the game well is not.

## The Bridge

A Game's client talks to the Hub only through `@xomdao/bridge` (`packages/bridge`): it calls
`createGameBridge({ onInit, onMessage, ... })`, then `ready()`, sends moves with `send` and
calls `done()` after its end-of-match animation. Every `init` (reconnect, replay) must redraw
the whole screen from its `match` snapshot; after the Match is over that is its last view, so
draw how it ended at once (Caro: `games/caro/client/main.ts`). The message list and
`BRIDGE_VERSION` are in the header of `packages/bridge/src/protocol.ts`; the Hub's side is
`createGameHost`. `settings` (in `init` and `onSettings`) also carries the Hub's Đồ họa level,
`graphics`: on `low` a Game drops costly or busy visuals (Cờ Tỷ Phú: `BoardView.setGraphics`); a
missing one means `high`. It also carries `preferences`: each player's own choices for the Game's
client, declared as `preferences` in its manifest (same shapes as Room options; see the header of
`packages/sdk/src/manifest.ts`). The Hub shows them under "Tuỳ chọn của bạn" in the waiting room
and in a tab of its settings during the Match.

### The guide of a new player

Every Game teaches its first moves on the screen itself: all goes dark but for the thing to touch, with one short line
beside it. A client lists its steps at the end of `main.ts` with `createGuide` (`packages/bridge/src/guide.ts`, whose
header has the rules of a step). Two to six steps, each a sentence of what to do or what wins; a step ends when the player
has done it, so read that from the Game's own state. A solo Game passes `hold: app.wait`, which stops the run's time while
a step is read; a Match does not wait, so a step on a clock is `open` (nothing dark, nothing blocked).

It shows once per device (`localStorage`, `xomdao:guide:<id>`), and never with `?demo` or `?harness` unless `?guide=<n>`
asks for it, from step n: look at every step that way, on a phone both ways up. A browser script that goes through the Hub
marks the guides as seen first (`scripts/lib/guides.mjs`). Tiến Lên has its own in Godot (`godot/guide.gd`), under the
same key. `createSpotlight` is the layer below, for a Game with a lesson of its own.

### The Hub's corner

The Hub's buttons (fullscreen or emotes, sound, menu) lie over the Game's top right: 156×52 px at the usual size, more with
the player's HUD scale and margin. Nothing that is read or tapped goes there, on any page of the Game: not
a header's sum, a tab, a close button or a player's plate. `settings.corner` says what they cover now and
`createGameBridge` keeps it: CSS reads `var(--hub-w, 156px)` and `var(--hub-h, 52px)`, a layout in code calls
`hubCorner()` and is made again on the window's `resize` event, which a change also sends. Never write the size as a number.

## The Harness: running a Game without the Hub

`tools/harness` (`@xomdao/harness`) plays the Hub for one Game against a real server, so a Game
is developed and tested without the Hub or a database. A Game client reaches it through the same
Bridge messages, one JSON text frame each, over `ws://<harness>/bridge?player=<n>`.
`createGameBridge` uses that WebSocket instead of `postMessage` when the page URL has
`?harness=<that url>`; an engine outside the browser opens the WebSocket itself (Godot: the
addon below).

To play a Game yourself, `npm run play -- <id>` does all of the below on free ports: builds,
starts a server with no DB, the Game's Vite dev server (client edits reload the page; Games
without `vite.config.ts` use the built client), the Harness, makes a Room with `--bots <n>`
computer seats (default: enough to start; headless seats for a Game without bots), opens the
browser as player 0 and starts the Match. It prints the Harness' URL for its CLI
(`--harness <url>`). Rule edits need a restart; Ctrl+C stops everything.

By hand:

1. Build the Game: `npx turbo run build --filter=@xomdao/game-<id>`.
2. Start a server with no DB, on its own port: `PORT=8133 DATABASE_URL= npm run dev -w @xomdao/server`.
3. `npm run harness -- serve --game <id> --server http://localhost:8133` (Harness on :8040;
   `--port`, `--host`). It serves the built client at `/game/` and the account pictures at `/avatars/<id>.webp`, as the Hub does; `--client <url>` points the debug
   page at a dev server instead (Caro: `npx vite --port 5173` in the Game's folder).

The debug page at `http://localhost:8040/` has the Room buttons, one landscape phone frame
(844×390, with the 156×52 corner of the Hub's buttons marked) per player, the Bridge and server log, each
player's `view`, and a slow-network setting (`latency`, `drop`: applied to both ways of every
Game client).

For agents, the same commands run from the CLI (`npm run harness -- help`); each prints JSON and
a refusal exits with 1:

- `create [--headless] [--options <json>]`, `join [--headless]`, `bot`, `options <json>`, `start`
  (also plays again), `reset`. A headless player has no Game client; the others wait for one
  (`?player=<n>`, or the first that connects).
- `move <player> <event> [json]` sends a Game input as that player; `state` shows the Room, the
  Match and each player's `view`; `wait --match playing|over`; `log [--since n --player n
  --source bridge|server|harness]`.
- `init`, `reconnect`, `disconnect`, `leave`, `visibility <player> hidden|visible`,
  `menu <player> open|closed`, `settings`,
  `net --latency <ms> --drop <0-1>` replay what the Hub does around the Game.

`npm run smoke:web` runs the web smoke test: a real server, the Harness and headless Chromium
(`npx playwright-core install chromium` once, or an installed Chrome), where Đặt Bom's client must draw the arena, walk
and place a bomb on key presses, Cờ Tỷ Phú's must roll on its dice, answer its next decision and show a
Tile on a tap, Cá Ngựa's must roll with its button and move a horse, Hải Chiến's must place its fleet and fire,
Bắn Trứng's must fire, stand still under the Hub's menu, pause and end its run, Xe Bánh Mì's must sell and taste a sandwich, Vựa Lúa's must reap rice, open its screen up part by part and buy a branch of its tree, Cúp Điện's
must solve its first level and open the next, Gạch Bông's must lay its first floor and go on to the next,
Nối Thú Chợ Nổi's must pair its first river empty, Dò San Hô's must open its first reef and the dive chart, Lò Pháo Hoa's must set off its first night, buy from a card beside its label (checked on every label and window shape) and open the next,
Trâu Về Chuồng's must bring its first herd home and open the village, Đàn Kiến Tha Mồi's must fetch rice by a drawn trail and dig a room, Đào Xuyên Đảo's must dig, turn, sell its haul and obey keys alone, Bãi Giữ Xe's must empty its first lot by taps, Múa Rối Bóng's must make its first picture and open the next, Vớt Rác Biển's must sell trash, run out of petrol, buy a larger hold and go out again, Tam Quốc Sát's must pick a general and play a card, Rào Làng's must step and build a fence, Xúc Xắc Nói Dối's must claim, see a claim called and lose a die, Thương Hội Ngọc's must put a jewel aside, take gems and buy, 2048 Sơn Mài's must swipe by keys and finger and undo, Sudoku's must solve its first level with one hint, Tiệm Thuốc Bắc's must drag its ingredients in, brew a tea and ask for a hint, Tìm Cún Con's must find its first puppy and walk by a tap, Phá Đám Cưới Chuột's must win its first level by a drag, Nỏ Thần's must buy an upgrade on its drum and shoot three foes, and Lò Rèn Cuối Xóm's must forge its first knife and win with it
(`npm run smoke:web -- co-ty-phu` runs one). It saves `smoke-web/<game>.png`, and
CI runs it and uploads those screenshots. Each Game is a scenario in `scripts/smoke-web.mjs`. Look at a client yourself the same way: `playwright-core` on the Harness'
`/game/?harness=ws://<harness>/bridge?player=0`, with `--use-angle=swiftshader` for WebGL.

Caro without a client: `create --headless`, `join --headless`, `start`, then
`move 0 place '{"x":4,"y":4}'` and `move 1 place '{"x":3,"y":4}'` in turn.

## Godot Games

`tools/godot` is the shared Godot 4 support (Godot 4.7, GDScript, Compatibility renderer):

- **The addon** `tools/godot/addons/xomdao_bridge`: the autoload `XomdaoBridge` is the Game's side
  of the Bridge (the API is documented in the header of `bridge.gd`). Inside the Hub's iframe it
  uses `postMessage`; from the editor, headless or a browser tab with `?harness=<ws url>` it uses a
  WebSocket to the Harness (`--harness=<url>` after `--`, or `XOMDAO_HARNESS`; default
  `ws://127.0.0.1:8040/bridge?player=0`). The Game code is the same in both.
- **A sample scene** `tools/godot/sample`: a Godot client of Caro (the `caro` server), the
  reference for how a Godot Game uses the addon.
- **The web export**: `export.mjs`, with the single-threaded ("nothreads") template and no
  COOP/COEP, as the iframe research (#202) decided.
- **The toolchain**: `npm run setup:godot` installs the pinned editor and templates into `.tools/`
  (`version.json`); `$GODOT` or `godot` on the PATH also work, `$GODOT_TEMPLATES` points at the
  templates folder.

Make a Godot Game:

1. `games/<id>/godot/` is the Godot project, beside the usual `manifest.ts`, `server/`, `RULES.md`
   and `hub/key-art.png`. Link the addon, never copy it:
   `ln -s ../../../../tools/godot/addons/xomdao_bridge games/<id>/godot/addons/xomdao_bridge`.
   Copy `tools/godot/sample/project.godot` as a start: it has the `XomdaoBridge` autoload, the
   plugin, the Compatibility renderer, `textures/vram_compression/import_etc2_astc=true` (the
   export refuses without it) and `gdscript/warnings/untyped_declaration=2`. Commit the `.uid`
   files Godot writes next to scripts; `.godot/` is ignored.
2. `scripts.build` starts with `node ../../tools/godot/export.mjs godot --out dist` (before the
   server build and `hub-assets`; nothing there empties `dist/`). It exports to `dist/index.html`
   plus `godot.<hash>.js`, `.wasm`, `.pck` and the audio worklets: the Godot files are named
   `godot.*`, so they never overwrite a `dist/index.js` the Game's own build writes. Add
   `--optional` when the Game server must still build where Godot is missing (Render builds every
   Game server and has no Godot): the export is then skipped with a warning and `dist/` has no
   client. The Hub's build on Vercel sets `XOMDAO_SHIP=1`, which installs Godot instead. Add
   `"@xomdao/godot": "*"` and a `turbo.json` whose `build` inputs list `$TURBO_ROOT$/tools/godot/...`
   and whose `env` has `XOMDAO_SHIP` (`games/tien-len/turbo.json`), so a change to the addon rebuilds
   the Game. The preset
   and the page shell (`web_shell.html`, which also reports loading `progress` to the Hub) come
   from `tools/godot`; the export runs on a copy under `.tools/export/` that follows symlinks.
   `--debug` makes a debug build.
3. In the main scene: connect `XomdaoBridge.inited` and `message_received`, then call
   `XomdaoBridge.announce_ready()` (`ready` is a Node signal, so the method has another name).
   Redraw everything from each `inited` (`init.match` is the Game's own `view`, or null); each
   `match:state` push arrives as `message_received("match:state", {matchId, status, view})`.
   `var result: Dictionary = await XomdaoBridge.send("place", {...})` gives `{ok, error}`; call
   `XomdaoBridge.done()` after the end-of-match animation. JSON numbers are floats: `int()` them.
   Leave the top-right 156×52 px to the Hub ("The Hub's corner"). Volume and mute from `settings` are already applied
   to the Master bus; `music` and `effects` (0 to 1, may be missing) are not applied, for a Game
   with a channel of each. The move that ends a Match arrives as a last `playing` push with its
   `view`; then a push whose `status` is `over` carries the `result` (`seats[].player`, `place`,
   `score`) and no `view` (Tiến Lên shows its standings from it). Unless the Game declares
   `botDelay`, the server applies the computer's moves with no pause: queue the pushes and pace
   them on screen (`main.gd`).
4. Run it against a Game server: start the server and the Harness as above and `create` a Room
   first (the Harness refuses a Game client until a Room exists; the addon retries every second),
   then run the scene from the editor or `godot --path games/<id>/godot -- --harness=ws://127.0.0.1:8040/bridge?player=0`.
   `join --headless`, `bot` and `move` fill the other seats.

`npm run godot:verify` plays the sample against a real server and the Harness in headless Godot:
`ready`, `init` (also replayed mid-Match), moves, `done`, `settings`, `visibility`.
`npm run godot:verify -- --web` also exports the sample, loads it in headless Chromium with
`?harness=` and taps the board (saves `smoke-godot/sample.png`). Needs Godot, a built server,
Harness and `caro` (`npm run build`). Neither runs in CI; `npm run check` only tests that
the addon's Bridge version and message types match `packages/bridge`. CI does install Godot
(`npm run setup:godot`, cached) so that Tiến Lên's build exports its client, and `npm run e2e`
plays it through the Hub: `npm run e2e -- tien-len` taps the Godot canvas (its layout is
mirrored in `scripts/e2e.mjs`, so change `_hand_slot` and `_layout_buttons` in
`games/tien-len/godot/main.gd` together with it).
Tiến Lên also runs headless against the Harness: `create`, `bot`, then
`godot --headless --path games/tien-len/godot -- --harness=ws://localhost:8040/bridge?player=0 --autoplay`
and `start` (`--autoplay`, or `?autoplay` in the web page, leads the lowest card and passes).

## A game's folder

```
games/<id>/          src/index.ts is required, unless server/index.ts exists (new platform)
  RULES.md             Current Vietnamese gameplay rules; the Hub's rules pager (below)
  src/index.ts         export default definePlugin({ meta, game: new MyGame(), room? }); server
  src/game/            Pure rules, no DOM: <Name>Game.ts (+ test), model.ts, options.ts, bot.ts
  manifest.ts          New platform: the Game's static Hub declaration
  server/index.ts      New platform: default export { manifest, game } as a GameServer
  server/game/         New platform: pure server rules and model (+ tests)
  client/              New platform: the client bundle's source (Caro: Vite, index.html at its root)
  godot/               New platform, Godot client instead of client/: the Godot project (above)
  hub/key-art.png      New platform: the Hub's art for the Game (below); optional hub/loop.mp4
  hub/emblem.svg       The Game's Emblem: one colour, currentColor (below)
  hub/rules/<name>.webp  The picture of one rules page (below)
  assets/              Full-size images/sounds, atlases and normals
  sources/             Optional originals (Git LFS) + prompts.json (see assets/AGENTS.md)
```

Each new platform Game exports `./server` from its package, pointing to `dist/server/`
(`tsconfig.server.build.json` also writes `dist/manifest.js`, which `server/` imports). Its
client bundle is `dist/index.html` with relative paths: the Hub (`apps/hub`) ships every Game
that has `manifest.ts` and that file, at `/games/<id>/`, and forwards each `match:state` push
to it as a Bridge `message`. Its `tsconfig.server.build.json` extends `games/tsconfig.server.build.json`; `scripts.build` builds that
config and ends with `node ../../scripts/game-version.mjs`, which writes `dist/version.json`:
the hash of `manifest.ts`, `server/**` and the shared packages it imports. The Hub sends it with
`room:create` and `match:start`. `scripts/libs.mjs` adds every `server/index.ts` to the generated registry in
`@xomdao/shared`; `GameHostModule` loads that list.

**Hub art.** `scripts.build` ends with `node ../../tools/hub-assets/dist/cli.js` (and the Game lists
`@xomdao/hub-assets` in `devDependencies`; `scripts/libs.mjs` checks both). It reads
`dist/manifest.js` and `hub/key-art.png` and writes `dist/hub/`: `lobby` (2560×1280), `card`
(480×270) and `thumb` (256×256) WebPs, cropped around the manifest's `focus` and named by content
hash, and `hub.json` with their `/games/<id>/hub/…` URLs for the Hub to import. The build fails,
naming the Game, when the manifest breaks the schema or its `id` is not the folder name, when
`RULES.md` or `hub/key-art.png` is missing, when the art is not a 20:9 PNG of at least
2560×1152, or when the optional `hub/loop.mp4` (copied to `dist/hub/`) is over 2 MB or 8 s.
**Island and Emblem.** The manifest's `island` is the Game's Island, one of `ISLANDS` in
`packages/sdk/src/manifest.ts` (`co`, `bai`, `xuc-xac`, `nao-nhiet`, and `mot-minh` for every Game with `maxPlayers: 1`); the Hub's names and order
for them are in `apps/hub/src/islands.ts`. `hub/emblem.svg` is a hand-written SVG with a `viewBox`
that paints only with `currentColor` (or `none`): the Hub inlines and tints it. Draw it like the
Islands' (`apps/hub/src/emblems/`, `/dev/kit#emblems`): a 64-unit grid, a hexagon frame of radius 29
and stroke 2, solid shapes with cut-outs, and any shape that overlaps the frame breaks it, the
break following the shape's edge at a 2-unit gap. Prefix every id with the Game's folder name, as
the Hub inlines all Emblems on one page. `hub-assets` fails
the build when it is missing, over 16 KB, has another colour or a `<script>`, `<style>`, `<image>`
or `<foreignObject>`; `tools/hub-assets/src/emblem.ts` is the check.
**Soon Games.** A Game not made yet has only `manifest.ts`, with `status: 'soon'`, `id`, `name`,
`tagline` and `island` (a `SoonManifest`), and `hub/emblem.svg`: no `package.json`, so it is no
workspace and the build, the server and the Hub's game list skip it. `npm run test -w
@xomdao/hub-assets` checks every Game's manifest and Emblem, and that a soon Game has nothing
else. Making it a real Game means adding the rest of this folder and dropping `soon`.
**Rules pager.** The Hub draws `RULES.md` as pages, each a picture beside its title and text: the
text under `#` is the first page and each `##` another, named by its heading. A page holds
paragraphs, `-` lists and tables, with `**bold**`, `*italic*` and `` `code` ``. It must fit a
640×360 phone with little scrolling, so `hub-assets` holds it to these limits or fails the build, naming the page:
at most 10 pages; 24 characters in a title; 260 characters on a page (marks not counted, table cells
counted); 5 items in a list; 5 rows (without the head) and 3 columns in a table. Split a long page or cut words.
Every page has exactly one line `![alt](hub/rules/<name>.webp)` under its heading: a 16:9 WebP of
at least 1280×720 and at most 200 KB that shows what the page explains and that no other page of the Game uses.
Take it from the real client with `node scripts/game-shots.mjs <id>`, whose scenes are in
`scripts/shots/<id>.mjs` (the runner's header has their format), and look at the pages at
`/dev/kit#rules/<id>` of a dev Hub after building the Game. The pages go into `hub.json` (`rules`);
`tools/hub-assets/src/rules.ts` is the parser.

The art is splash art drawn in code to match the Game's client (`scripts/splash.mjs`, `assets/AGENTS.md`), with the subject in the right 60%: the Hub darkens the left for the Game's name. It checks nothing about looks.

A Realtime client sends each input as `send('input', { seq, input })` (`seq` counts up per
player, also across reconnects: continue from the snapshot's `ack`), reads `tick`, `view` and
`ack` from every `match:state` message and draws other players a snapshot behind. Keys held
before the first tick are ignored by the server, so it sends the held direction again then.

A Vite client (Caro, Đặt Bom, Cờ Tỷ Phú): `vite.config.ts` sets `root: 'client'`, `base: './'`, `outDir: '../dist'`
and the `xomdao-source` condition; `vite build` runs first in `scripts.build` because it empties
`dist/`. A `vitest.config.ts` keeps Vitest from inheriting `root: 'client'`. The client may import
the pure rules in `server/game/` to draw the board. After rebuilding a Game, restart the Hub's
dev server: it does not see a recreated `dist/version.json`.

## The build contract

Whatever engine a game uses, its folder is an npm workspace that Turborepo drives:

- `package.json` is named `@xomdao/game-<id>`, `<id>` being the folder name (kebab-case).
- `scripts.build` is required and writes everything the game ships to `dist/` (Turborepo
  caches that folder). `scripts.test` and `scripts.typecheck` are optional; use them when the
  game has tests or types.
- Tasks run from the game's folder and depend on the builds of the workspaces it lists in
  `dependencies` (`^build`), so declare `@xomdao/sdk` and the like there.
- Run one game: `npx turbo run build test --filter=@xomdao/game-<id>`. CI runs `--affected`, so
  a change to one game builds and tests only that game, what depends on it and `shared`.
- Add `"@xomdao/game-<id>": "*"` to `devDependencies` in `packages/shared/package.json`: `shared`
  imports every game, so this makes Turborepo build games first and re-test `shared` and the
  server when a game changes.
- `scripts/libs.mjs` checks the name, the `build` script and that dependency on `npm install`.

## Rules

- **The server is authoritative.** A game's table calls `client.send(event, payload)`,
  which goes out as `game:move`. The server then:
  1. checks the payload against `events`;
  2. runs `on<Event>`;
  3. sends each member a `room:state` built by `view(ctx, viewer)`.
- **Never send raw state.** Hide other players' cards and the deck in `view`. Spectators get
  `viewer = null`, and events listed in `secretEvents` stay hidden from others.
- **Letting people watch.** A Game in `SPECTATOR_GAMES` (`apps/server/src/game-host/games.ts`) sends a Room's watchers the
  `null` viewer's view, and the Hub opens the Match for them. Before adding one, check that this view holds no secret (hands, deck, `rng`) and that
  the client draws an `init` whose player is in no seat: no input, no "Bạn", and an end told by who won.
- Hooks are pure and return a new state. Randomness goes only through `ctx.rng`.
- Optional `override readonly commands` declares `z.object` schemas; each needs a `cmd<Name>`
  hook (`move-token` → `cmdMoveToken`). `CommandContext<State, Options, Args>` adds validated
  `args` and `reject` to the normal game context. Positional arguments follow object key order.
- Optional `override readonly catalogs` lists `{ id, value, label }` entries. IDs are unique
  kebab-case; labels are Vietnamese. `catalog(name)` defaults to numeric values; pass a zod
  schema as the second argument for other types. Console `@catalog:id` resolves to `value`.
- `gameRules` and registry tests reject reserved command names, missing command hooks,
  invalid/duplicate catalog IDs and references to unknown catalogs. Existing games need no
  commands or catalogs.
- Synchronous `console.log/info/warn/error` in hooks reaches the room log with `XOMDAO_DEV=1`
  and still prints in the terminal. SDK declares these methods for pure game builds.
- A game's TypeScript imports only these; Biome enforces it, and core never imports a game:
  - `@xomdao/sdk` and `zod` (and `vitest` in tests);
  - `@xomdao/solo` and, from its client only, `@xomdao/solo/client`, for a solo Game;
  - `@xomdao/bridge`, from its client only (Biome allows it anywhere in the game);
  - `three`, for a client that draws in 3D;
  - its own files, one folder deep (`../game/x.js`), plus `../../manifest.js`.

  `vite.config.ts` and `vitest.config.ts` are build tooling and may import anything.
- Every `Game` has tests with `testGame` (`server/game/<Name>Game.test.ts`; legacy:
  `src/game/`).
- When a mechanic or piece of data would help other games too, add it to the SDK instead of the
  game. Examples: a system event, a `ctx` property, a view helper, a test helper.
- Changing an SDK API means, in the same change:
  - updating every game that uses it;
  - documenting it in the header of `game.ts` or `manifest.ts`.
- `meta` is also the game's hub card: `genre` (an id from `genres` in
  `packages/shared/src/catalog.ts`; none = not in the hub yet), `tagline`, `duration` in minutes,
  optional `kind` (`table`/`event` + `event`), `card` art and `rewardCap`. The registry test
  checks it with `metaProblems`.
- `meta.status: 'wip'` marks an unfinished game; `'ready'` releases it.
- The server runs the games' compiled `dist/`, while typechecks and tests use their TypeScript
  source (export condition `xomdao-source`). `turbo run` builds them first.

## Mechanics worth knowing

- **Seats never change during a game.** A leaver stays in `ctx.players` with `left: true`. Without
  `onLeave`, one player leaving stops the game for everyone, unless `bot` plays their seat;
  `onLeave` comes first when a game has both (Caro ends the Match there).
- **Rewards**: `ctx.reward(playerId, 'core:coin', amount)` when the game ends (Caro, Tiến Lên
  pay `WIN_COINS` from `model.ts`). Declare the most one player can win in `meta.rewardCap`; the
  server refuses more, pays once per game and skips bots. `testGame` shows them in
  `result.rewards`.
- **Events** (`kind: 'event'`, genre `su-kien`, `meta.event`): points go through
  `ctx.reward(player, EVENT_POINTS, n)` within `meta.rewardCap`. The server neither keeps nor pays
  them for now.
- **Stats**: `ctx.stat(playerId, 'chop', n = 1)` counts something a player did (lowercase-dash
  names; `played` and `won` are counted by the server). `testGame` shows counts in
  `result.stats`. The server ignores `meta.achievements` for now.
- **Timers**: `ctx.setTimer(ms, 'name')` calls `onName(ctx)`. There is one timer per game, and
  the gateway runs it. Use it for a turn clock or a pause between rounds. The table shows
  countdowns from the snapshot's `timer`.
- **Room options and bots**:
  - `room.options` is a zod schema, and `optionsSchema.parse({})` must work.
  - The `Game` reads them as `ctx.options`; the table gets them in the snapshot's `options`.
  - `room.bots` seats computer players, whose moves come from `bot(ctx)`.
  - New platform: the optional `botDelay(ctx)` (same context as `bot`) returns the ms the computer
    thinks before each move, e.g. `600 + Math.floor(ctx.rng() * 600)`. The server waits that long,
    then plays it, and drops the wait when the Match ends or its state changes. Without it the
    move is played at once. `testGame(...).botDelay(player)` returns it.
  - `room.withBots(options, count)` gives the options with the computer in `count` empty seats:
    quick match (CHƠI) fills a room with it when nobody else comes (`QUICK_WAIT_MS`).
  - The host may replace them between games with `room:options` (the hub has no board for it
    yet).
- **Snapshots** carry `round` and `last` (the last event). `ctx.lastResult` is how the room's
  previous game ended.
- **Tables**: the game draws only its board, from the room snapshot.
- **`testGame`** takes a plugin or a `Game`. It offers:
  - `send`, `error`, `view` and `assertHidden`;
  - `command(line)` for optional game dev commands, catalog references and semicolon chains;
  - `bot`, `newGame`, `timer`, `fireTimer` and `leave`;
  - the option `bots`.

Before finishing a game change, also play it in the sandbox.
