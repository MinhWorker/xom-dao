/** The pictures rendered in Blender (`art/`): where each is in the atlas, and drawing them in the page. */
import sheet from '../assets/atlas.json';
import atlasUrl from '../assets/atlas.webp';
import floor0 from '../assets/floor-0.webp';
import floor1 from '../assets/floor-1.webp';
import floor2 from '../assets/floor-2.webp';
import floor3 from '../assets/floor-3.webp';
import floor4 from '../assets/floor-4.webp';
import floor5 from '../assets/floor-5.webp';
import placesUrl from '../assets/places.webp';
import roomsUrl from '../assets/rooms.webp';
import { KINDS, type Kind, type RoomId } from '../server/game/content.js';
import { el } from './dom.js';
import type { Sprite } from './gl.js';

/** The part of the map that a floor's picture shows, around the map's middle. */
export const FRAME = { w: 1664, h: 1000 } as const;

/** Steps of an ant's gait; `STEPS` itself is an ant knocked down. */
export const STEPS = 8;

/** How many grains each picture of a heap shows. */
const STAGES = [1, 3, 6, 11, 18, 28, 42] as const;

/** Tall things of each place as x, y, radius and height, which hide what is carried past behind them. */
export const TALL: readonly (readonly [number, number, number, number])[][] = [
  [
    [520, 175, 58, 1.7],
    [520, 175, 30, 2.8],
    [930, 560, 57, 0.9],
  ],
  [
    [380, 130, 36, 3.1],
    [380, 510, 36, 3.1],
    [900, 130, 36, 3.1],
    [900, 510, 36, 3.1],
    [610, 260, 20, 2.5],
    [610, 400, 20, 2.5],
  ],
  [[460, 530, 50, 0.5]],
  [[480, 160, 83, 1.4]],
  [
    [640, 180, 84, 0.6],
    [390, 190, 51, 0.9],
  ],
  [
    [440, 110, 49, 0.4],
    [440, 530, 49, 0.4],
  ],
];

const things: Record<string, number[]> = sheet.things;
const [SIDE = 1, HIGH = 1] = sheet.side;

function sprite(name: string, scale = 1): Sprite {
  const [x = 0, y = 0, w = 0, h = 0, mw = 0, mh = 0] = things[name] ?? [];
  return {
    ...{ u0: x / SIDE, v0: y / HIGH, u1: (x + w) / SIDE, v1: (y + h) / HIGH },
    ...{ w: mw * scale, h: mh * scale },
  };
}

const walk = (name: string, steps: number, scale = 1) =>
  Array.from({ length: steps }, (_, i) => sprite(`${name}${i}`, scale));

const whole = (kind: Kind) => kind in things;

/** Half the length and half the breadth of a food's body on the map. */
export const LOOKS = Object.fromEntries(
  KINDS.map((kind) => {
    const [, , , , w = 0, h = 0, rx, ry] = things[whole(kind) ? kind : `${kind}-0`] ?? [];
    return [kind, { rx: rx ?? w / 2, ry: ry ?? h / 2 }];
  }),
) as Record<Kind, { rx: number; ry: number }>;

export const ATLAS = {
  /** A whole food, or one grain of what is carried in grains. */
  foods: Object.fromEntries(
    KINDS.map((kind) => [kind, sprite(whole(kind) ? kind : `${kind}-0`)]),
  ) as Record<Kind, Sprite>,
  heaps: Object.fromEntries(
    KINDS.filter((kind) => !whole(kind)).map((kind) => [
      kind,
      STAGES.map((_, i) => sprite(`${kind}-${i}`)),
    ]),
  ) as Partial<Record<Kind, Sprite[]>>,
  /** One long, whatever the place makes of it. */
  ants: {
    tho: walk('tho', STEPS + 1, 0.01),
    linh: walk('linh', STEPS + 1, 0.01),
    lua: walk('lua', STEPS + 1, 0.01),
  },
  spider: walk('nhen', 4),
  gecko: walk('thachsung', 4),
  /** Four steps, and one that pecks. */
  chick: walk('gacon', 5),
  web: sprite('web'),
  sandal: sprite('dep'),
  glass: sprite('coc'),
  honey: sprite('honey'),
  mound: sprite('mound'),
  /** White shapes, one wide, to be coloured. */
  dot: sprite('dot'),
  ball: sprite('ball'),
  ring: sprite('ring'),
  pixel: sprite('pixel'),
};

/** The picture of a heap of `left` grains. */
export function heapOf(kind: Kind, left: number): Sprite {
  const pictures = ATLAS.heaps[kind] ?? [];
  let stage = 0;
  while (stage < STAGES.length - 1 && (STAGES[stage + 1] as number) <= left) stage++;
  return pictures[stage] ?? ATLAS.foods[kind];
}

async function load(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

let sheetImage: HTMLImageElement | null = null;
export const atlasImage = load(atlasUrl).then((image) => {
  sheetImage = image;
  return image;
});

const FLOORS = [floor0, floor1, floor2, floor3, floor4, floor5];
const floors: (Promise<HTMLImageElement> | undefined)[] = [];

/** One place's floor, fetched the first time it is asked for. */
export function floorImage(zone: number) {
  floors[zone] ??= load(FLOORS[zone] ?? floor0);
  return floors[zone];
}

/** A thing from the atlas as a picture `w` by `h`; a dark shape while it is not `known`. */
export function draw(name: string, w: number, h = w, known = true): HTMLCanvasElement {
  const dots = Math.min(3, Math.max(2, devicePixelRatio || 1));
  const canvas = el('canvas');
  canvas.width = Math.round(w * dots);
  canvas.height = Math.round(h * dots);
  const paint = (image: HTMLImageElement) => {
    const [x = 0, y = 0, sw = 1, sh = 1] = things[name] ?? [];
    const c = canvas.getContext('2d');
    if (!c) return;
    const fit = Math.min(canvas.width / sw, canvas.height / sh);
    c.imageSmoothingQuality = 'high';
    const [dw, dh] = [sw * fit, sh * fit];
    c.drawImage(image, x, y, sw, sh, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
    if (known) return;
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#4a2c18';
    c.fillRect(0, 0, canvas.width, canvas.height);
  };
  if (sheetImage) paint(sheetImage);
  else void atlasImage.then(paint);
  return canvas;
}

export type SignId = 'moi' | 'to' | 'tho' | 'linh' | 'chua' | 'sua' | 'nha' | 'so';

/** A rendered sign, as large as the text it stands in unless the style says otherwise. */
export const sign = (id: SignId, size = 48) =>
  el('i', { class: 'sign' }, draw(`sign-${id}`, size));

const ROOM_ROWS: readonly RoomId[] = [
  ...(['tho', 'ham', 'chan', 'cua'] as const),
  ...(['mui', 'chua', 'linh', 'trinhsat'] as const),
];
/** The levels at which a room is seen to have grown. */
const GROWTH: Record<RoomId, readonly [number, number, number]> = {
  ...{ tho: [3, 10, 22], ham: [2, 7, 15], chan: [2, 5, 10], cua: [2, 5, 9] },
  ...{ mui: [1, 2, 4], chua: [1, 4, 8], linh: [1, 6, 14], trinhsat: [1, 2, 4] },
};

function cut(url: string, columns: number, rows: number, x: number, y: number) {
  const node = el('div', { class: 'art' });
  node.style.backgroundImage = `url("${url}")`;
  node.style.backgroundSize = `${columns * 100}% ${rows * 100}%`;
  node.style.backgroundPosition = `${(x / (columns - 1)) * 100}% ${(y / (rows - 1)) * 100}%`;
  return node;
}

/** A room of the nest, fuller the higher its level. */
export const drawRoom = (id: RoomId, level: number) =>
  cut(roomsUrl, 4, 8, GROWTH[id].filter((from) => level >= from).length, ROOM_ROWS.indexOf(id));

/** A small picture of a place. */
export const drawPlace = (zone: number) => cut(placesUrl, 2, 3, zone % 2, zone >> 1);
