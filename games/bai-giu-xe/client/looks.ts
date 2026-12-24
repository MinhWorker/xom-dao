/** The colours of the vehicles and of each place. */

/** By colour number: the paint and the sign that goes with it, for those who cannot tell the paints apart. */
export const PAINTS = [
  { paint: '#ee3b2f', dark: '#a81a16', sign: 'star', name: 'đỏ' },
  { paint: '#ffc81f', dark: '#c98a00', sign: 'triangle', name: 'vàng' },
  { paint: '#1f86ea', dark: '#0f4fa3', sign: 'square', name: 'xanh dương' },
  { paint: '#27b053', dark: '#12723a', sign: 'leaf', name: 'xanh lá' },
  { paint: '#9a4fe0', dark: '#5f2799', sign: 'moon', name: 'tím' },
  { paint: '#ff86bd', dark: '#cf4688', sign: 'heart', name: 'hồng' },
  { paint: '#f7f3e8', dark: '#4a4f5c', sign: 'ring', name: 'trắng' },
] as const;
export type Sign = (typeof PAINTS)[number]['sign'];

export interface Look {
  sky: string;
  haze: string;
  sun: string;
  /** Where the sun stands, seen from the lot. */
  from: [number, number, number];
  power: number;
  fill: string;
  fillPower: number;
  /** Shadowed side of everything. */
  under: string;
  lot: string;
  road: string;
  walk: [string, string];
  fence: [string, string];
  /** The walls of the houses behind. */
  walls: readonly string[];
  roofs: readonly string[];
  /** What stands in blocked cells. */
  block: 'pot' | 'tyres' | 'crates' | 'drums';
  tree: string | null;
  props: 'market' | 'school' | 'lantern' | 'cinema' | 'crates' | 'fair';
  /** Lamps are lit. */
  night?: boolean;
  /** For the page of levels. */
  page: [string, string];
}

export const LOOKS: readonly Look[] = [
  {
    sky: '#bfe6f5',
    haze: '#d8eef0',
    sun: '#fff2d2',
    from: [-7, 14, 6],
    power: 2.7,
    fill: '#d6e9ff',
    fillPower: 1.35,
    under: '#9c8a78',
    lot: '#c9c3b4',
    road: '#6d7078',
    walk: ['#d98b62', '#e8a57c'],
    fence: ['#2f9e8f', '#f4efe0'],
    walls: ['#ffd98a', '#8fd0c6', '#f7a58b', '#f4efe0', '#a9c8ee'],
    roofs: ['#b8452f', '#8b8f98', '#d06a3a'],
    block: 'pot',
    tree: '#4fa03c',
    props: 'market',
    page: ['#f2b84b', '#3a2204'],
  },
  {
    sky: '#c9ecff',
    haze: '#e2f2e4',
    sun: '#fff7e0',
    from: [6, 14, 6],
    power: 2.7,
    fill: '#dcecff',
    fillPower: 1.4,
    under: '#8f9a78',
    lot: '#d5cdb6',
    road: '#747a84',
    walk: ['#b9c9b0', '#cfdcc4'],
    fence: ['#2b6fc2', '#ffffff'],
    walls: ['#ffe9a8', '#ffdf8a', '#fff3cf', '#ffe49b'],
    roofs: ['#c0432e', '#b23b28'],
    block: 'pot',
    tree: '#e8432e',
    props: 'school',
    page: ['#7cc7ee', '#0b2c44'],
  },
  {
    sky: '#ffdca0',
    haze: '#ffd9a0',
    sun: '#ffcf87',
    from: [-9, 9, 5],
    power: 3,
    fill: '#ffe3c4',
    fillPower: 1.15,
    under: '#8a5a48',
    lot: '#c7ab8a',
    road: '#7f6d66',
    walk: ['#a9745a', '#bd8a6c'],
    fence: ['#7a4a2c', '#d9a441'],
    walls: ['#f5bf4f', '#eeb03c', '#f7cf74', '#e9a637'],
    roofs: ['#8e4a33', '#7c3f2d'],
    block: 'pot',
    tree: '#6d9a35',
    props: 'lantern',
    page: ['#f08a3c', '#3d1603'],
  },
  {
    sky: '#4c4a8c',
    haze: '#6b5fa8',
    sun: '#c9b8ff',
    from: [-6, 13, 5],
    power: 1.9,
    fill: '#a6a2f0',
    fillPower: 1.55,
    under: '#5b3f6e',
    lot: '#8b86a8',
    road: '#48476a',
    walk: ['#7d6d9c', '#9080ae'],
    fence: ['#d63f7a', '#ffe08a'],
    walls: ['#5a4b93', '#74539c', '#4a5a9e', '#8a4f8f'],
    roofs: ['#3d3568', '#463a73'],
    block: 'tyres',
    tree: null,
    props: 'cinema',
    night: true,
    page: ['#8d6fe0', '#ffffff'],
  },
  {
    sky: '#cfe3dd',
    haze: '#dfe9df',
    sun: '#fff0dc',
    from: [8, 11, 6],
    power: 2.3,
    fill: '#cfe6e6',
    fillPower: 1.6,
    under: '#7f8a7c',
    lot: '#b5b9b0',
    road: '#5f6b6c',
    walk: ['#9fb0a6', '#b2c1b6'],
    fence: ['#e87a2b', '#38424a'],
    walls: ['#8fb7b0', '#c9d3c4', '#7da3a8', '#d8c9a8'],
    roofs: ['#5c7f88', '#7f9aa0'],
    block: 'crates',
    tree: null,
    props: 'crates',
    page: ['#4fb39b', '#04241d'],
  },
  {
    sky: '#1d2a5e',
    haze: '#2c3c78',
    sun: '#ffe2b0',
    from: [-6, 13, 6],
    power: 2,
    fill: '#8fa4ee',
    fillPower: 1.35,
    under: '#4d3a55',
    lot: '#7d86a6',
    road: '#373f63',
    walk: ['#57618f', '#66709e'],
    fence: ['#ffc81f', '#ee3b2f'],
    walls: ['#33427f', '#2d3a73', '#3e4a8c'],
    roofs: ['#24305f', '#2a376c'],
    block: 'drums',
    tree: '#2f6b57',
    props: 'fair',
    night: true,
    page: ['#2f3f86', '#ffffff'],
  },
];
