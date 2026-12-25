# Art and audio (the app's and the games')

- Make art and sound by hand, in Blender, drawn or synthesized in code, or from free resources on
  the web.
- **Splash art is drawn in code**: the 20:9 Sea chart backgrounds (each Game's `hub/key-art.png`
  and each Island's `apps/hub/src/island-art/<island>.png`, 2560×1152) come from
  `npm run splash -- [caro|tien-len|co-ty-phu|hai-chien|ca-ngua|co-vay|co-vua|co-tuong|co-dam|bai-cao|mau-binh|mat-chuoc|trung-thu|bom-nguyen-to|dat-bom|ban-trung|banh-mi|vua-lua|cup-dien|gach-bong|noi-thu|do-san-ho|phao-hoa|trau-ve-chuong|dan-kien|dao-xuyen-dao|bai-giu-xe|mua-roi-bong|vot-rac|tam-quoc-sat|o-an-quan|rao-lang|xuc-xac-noi-doi|thuong-hoi-ngoc|islands]`. A Game's splash uses its client's own colours
  and shapes, so it matches the game (Tiến Lên: a hand of its
  own cards on its lacquer table, by `scripts/lib/tien-len-paint.js`; Cờ Vua: its own pieces and
  board from a player's seat, by `scripts/lib/co-vua-paint.js`; Cờ Tướng and Cờ Vây likewise, by
  `scripts/lib/co-tuong-paint.js` and `co-vay-paint.js`). Cờ Tỷ Phú's is its Three.js board itself: the script renders its look prototype's
  `?splash` page in headless Chromium (needs `npx playwright-core install chromium`, or
  `--chrome=<path>` to a Chromium binary). Caro, Hải Chiến, Cá Ngựa, Mậu Binh, Mạt Chược, Đặt Bom, Bom Nguyên Tố, Xe Bánh Mì, Vựa Lúa, Cúp Điện, Gạch Bông, Nối Thú Chợ Nổi, Dò San Hô, Lò Pháo Hoa, Trâu Về Chuồng, Đàn Kiến Tha Mồi, Đào Xuyên Đảo, Bãi Giữ Xe, Múa Rối Bóng, Vớt Rác Biển, Tam Quốc Sát, Ô Ăn Quan, Rào Làng, Xúc Xắc Nói Dối, Thương Hội Ngọc and Câu Cá Trung
  Thu are rendered the same way from their clients' own `?splash` mode (a staged Match). An
  Island's splash is a wallpaper of objects of its genre (`MOTIFS` in the script: marks, stones and
  discs for Cờ; cards for Bài; dice and pawns for Xúc Xắc; bombs, stars and crates for Náo Nhiệt;
  paper boats, palm islets and bottles for Một Mình) on
  a tinted backdrop, fading out to the left. A Game whose look is not settled gets the same kind of
  placeholder. Keep the subject in the right 60% and the left 40% dark and empty. Do not use AI image
  generation for splash art. `tools/hub-assets` checks the Games' art in its build and the
  Islands' in its tests (`checkIslandArt`).
  - A scene seen at an angle uses a real perspective camera, not a rotate-and-squash (that is a
    parallel projection: the far edge is as long as the near one and the picture looks flat).
    Caro's `?splash` page (`games/caro/client/splash.ts`) tilts its flat canvas with a CSS `perspective`.
- **The Bến's painted backdrops** (`apps/hub/src/harbour-art/harbour-{hoang-hon,nang,mua,sao,xuan}.webp`, 2400×1080)
  are drawn in code: `node scripts/harbour-backdrops.mjs [id ...] [--scale=0.5] [--out=<dir>]` (a small `--scale`
  to try things out). A scene there is a list of layers: `lib/backdrop-paint.mjs` paints sky, clouds, rocks, mirroring
  water and the deck, `lib/backdrop-props.mjs` has the boats, houses and things on the quay. The Bến shows them
  from `position` in `arts.ts`; the panels cover the right half and the character stands about a quarter in.
- **Harbour art** (`apps/hub/src/harbour-art/`: the Bến's standing characters, listed in `arts.ts`,
  and `harbour-night.webp`, its night backdrop) is the one place AI image generation is allowed. Each
  character is one of the owner's friends drawn as an Arknights-style operator: `harbour-master`
  is Long, `harbour-dang` is Đăng, `harbour-nam` is Nam.
  - Describe the person in words and never send their photo to the generator. Generate with
    `python3 scripts/harbour-character.py generate <prompt.txt> <raw.png> [reference.png]`: it runs
    `agy` with its default permissions (it only draws, then names the file). Pass
    `harbour-master-raw.png` as the reference so a new friend matches the style, or the person's own
    raw image for a later change so the face and costume stay the same.
  - The prompt asks for flat `#00FF00` around the figure with no green on it, and an ID badge with a
    flat `#FF00FF` square where the photo goes over a blank white strip.
    `python3 scripts/harbour-character.py cutout <raw.png> <out.png> <out.webp> <Name> [photo | #colour]`
    fills the square with the friend's photo (a solid colour until there is one), writes the name in
    the strip, keys the green out, trims, and writes the 640 px WebP for `harbour-art/`.
  - Originals are in `assets/shared/images/`: `harbour-<id>-raw.png` (generated; Long's is
    `harbour-master-raw.png`), `harbour-<id>.png` (the cut-out), `harbour-night-raw.png` (the
    backdrop); Long's photo is `Long-look-at-u.jpg`. Đăng's and Nam's badges still have the solid placeholder.
- Pick what looks and sounds best for a card/board game in the app's style.
- Keep a third-party license file next to assets whose license requires one.
- Use only free, clearly allowed assets, and never sell anything.

## Where files live

- **A game**:
  - `games/<id>/assets/` holds the app-ready files (full size, plus atlases and normals).
  - The optional `games/<id>/sources/` holds originals; `npm run assets -- <id>` makes
    `assets/<name>.webp` from them.
  - The game's picture on its hub card is `island`.
- **The app**:
  - Originals are in `assets/` (`shared/`, older game audio in `games/<id>/audio/`, and unsorted
    experiments in `audio/`).
  - App-ready files are in `assets/app/` (`images/`, `audio/`, unsorted sounds in
    `audio/unsorted/`).
- **Storage**: originals are Git LFS, and a new binary type needs a pattern in `.gitattributes`.
  App-ready files (`assets/app/`, `games/<id>/assets/`) are plain git.
- **Avatars and frames are separate images** of the same 256×256 canvas: `avatar-<id>.webp` is a
  round, frameless picture (a disc of radius 100), `frame-<id>.webp` the ring drawn over it. The ids
  are `AVATARS` and `FRAMES` in `packages/shared/src/account.ts`; `avatar-bot` keeps its own frame.
  - `avatar-harbour`, the default avatar, is the Bến character's face looking straight
    at the viewer (generated with `agy` like the Harbour art above, keyed from green, on a blue disc;
    original in `assets/shared/images/avatar-harbour-raw.png`). `avatar-long` is a real photo
    (`assets/shared/images/Long-look-at-u.jpg`), not generated art.
    `avatar-nam` is the Bến's Nam drawn the same way: generate a portrait
    with `harbour-nam-raw.png` and `avatar-harbour-raw.png` as references (original in
    `assets/shared/images/avatar-nam-raw.png`), then
    `python3 scripts/harbour-character.py avatar <portrait.png> assets/app/images/avatar-<id>.webp`.
  - The anime avatars (`scout` to `android`) are drawn in code: `node scripts/avatars.mjs anime` writes every
    entry of `ANIME` in `scripts/lib/anime-avatars.mjs` (hair is a list of locks; eyes, mouth, clothes and
    backdrop are picked by name).
  - To take an avatar out, move its id from `AVATARS` to `RETIRED_AVATARS` with the one that replaces it, and
    delete its picture: accounts keep the old id in the database and are shown the replacement.
  - `node scripts/avatars.mjs gold` draws `frame-gold` (a flat octagonal ring in the Hub's style: accent
    yellow, dark outline, a pointer on each side); then `node scripts/avatars.mjs frames` recolors it into the other frames;
    `node scripts/avatars.mjs emoji <dir>` makes the animal avatars from Microsoft's Fluent Emoji 3D
    (MIT, notice in `assets/app/images/LICENSE-FluentEmoji.txt`). Add avatar ids to `AVATARS`, `FIRST` in the Hub's `AvatarPicker` if it is a person, and the generation script;
    add frame ids to `FRAMES` in `account.ts` and the script's `FRAMES` map.

- **Emotes** (`assets/app/images/emotes/`): `<id>.webp` is animated, `<id>-still.webp` its first frame, both from
  Microsoft's animated Fluent Emoji (MIT, same notice) by `node scripts/emotes.mjs <dir>`.

- **The link preview** (`apps/hub/public/link-preview.jpg`, 1200×630), which chat apps show under a link to the Hub, is
  `harbour-night.webp` with the Hub's Emblem and name: `node scripts/link-preview.mjs` (`--chrome=<path>` as above).
- **The hand cursor** (`cursor-hand.png`, `cursor-hand@2x.png`) wears a black fingerless glove and is drawn as SVG in
  `scripts/cursor.mjs`; `node scripts/cursor.mjs` writes both. Its hotspot is (7, 2).

- **Tam Quốc Sát's paintings** (12 generals, their faces, 24 card pictures, the brush marks of its
  overlays and the tabletop) are drawn by `node scripts/tam-quoc-sat-art.mjs [<general id>|cards|fx|table]`
  from `scripts/lib/tam-quoc-sat-*.mjs`, written to `games/tam-quoc-sat/assets/`.

## Sounds

- **The app-ready files are the real ones**, with no build step:
  - `assets/app/audio/`;
  - `games/<id>/assets/`;
  - unsorted ones in `assets/app/audio/unsorted/`.
- Originals (Veo clips in `assets/**/sfx-selected/`, `xomdao-*` files, downloads in
  `assets/**/sfx/`) are kept as an archive.
- **Synthesized sounds**: Caro's paper and pens, Hải Chiến's, Cờ Vua's, Cờ Tướng's, Cờ Đam's, Bài Cào's, Mậu Binh's, Mạt Chược's, Đặt Bom's, Bom Nguyên Tố's, Bắn Trứng's, Xe Bánh Mì's, Vựa Lúa's, Cúp Điện's, Gạch Bông's, Nối Thú Chợ Nổi's, Dò San Hô's, Lò Pháo Hoa's, Trâu Về Chuồng's, Đàn Kiến Tha Mồi's, Đào Xuyên Đảo's, Bãi Giữ Xe's, Múa Rối Bóng's, Vớt Rác Biển's, Tam Quốc Sát's, Rào Làng's, Xúc Xắc Nói Dối's, Thương Hội Ngọc's and
  Câu Cá Trung Thu's are made in code by `scripts/sfx.mjs` (`node scripts/sfx.mjs [game]`); change a recipe there and run it again.
- **To change a sound**, edit the app-ready file in place with ffmpeg, then measure it with
  ffprobe. A sound may also be made once from an original.
  - Cut: `-ss`/`-t` plus a short `afade`.
  - Faster at the same pitch: `atempo`.
  - Louder: `volume`.
- **Formats**:
  - Short effects are mono 16-bit WAV, because MP3 starts with about 25 ms of padding.
  - Music is 128 kbps MP3.
- **Music**: the app's own tracks (`music-hub-*`, `music-sky-*`) are in `assets/app/audio/`. A Game's
  background music is supplied by the owner.
- **Recorded sounds**: what synthesis does badly in the solo Games, Mạt Chược, Cờ Vây, Ô Ăn Quan and Tam Quốc Sát (fireworks, blasts,
  crowds, beasts, water, tools, tiles, stones on wood, a zither) is generated with ElevenLabs by
  `scripts/sfx-record.mjs`; keep other musical and pitched sounds in `scripts/sfx.mjs`.
  `scripts/lib/sfx-prompts.mjs` holds the prompts (`RECORDINGS`, shared: any Game cuts from any of
  them) and each Game's cuts (`SOUNDS`). The owner has few credits (20 a second), so reuse a recording
  before asking for one. A sound may have several takes (`<name>.wav`, `<name>-2.wav`...), of which the
  client plays one at random (`Sounds` in `packages/solo`). The whole takes are not in the repo (the
  license forbids sharing them on their own); the owner has them. The free plan asks for a visible
  credit (the Hub's settings, Giới thiệu, and `LICENSE-ElevenLabs.txt`) and no commercial use.
