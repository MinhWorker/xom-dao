/** How each water looks, from the shore down: its light, its sand and what its corals wear. */
export interface Water {
  /** The far water, which also swallows what is far off. */
  deep: string;
  sand: string;
  /** The floor of an open cell. */
  floor: string;
  sun: string;
  sunlight: number;
  sky: string;
  ground: string;
  ambient: number;
  caustics: number;
  /** How much corals shine by themselves. */
  glow: number;
  corals: readonly string[];
  /** Metres below the surface: of the first level, and between one and the next. */
  depth: readonly [number, number];
}

export const WATERS: readonly Water[] = [
  {
    deep: '#1c9fb0',
    sand: '#e9d3a0',
    floor: '#0d6f7c',
    sun: '#fff4d8',
    sunlight: 2.5,
    sky: '#c4f3f5',
    ground: '#7d8f78',
    ambient: 1.5,
    caustics: 0.55,
    glow: 0,
    corals: ['#ff6f61', '#ffa63d', '#ff5fa2', '#ffd84d', '#f0433a'],
    depth: [2, 1],
  },
  {
    deep: '#177a94',
    sand: '#dba878',
    floor: '#125a70',
    sun: '#ffeccb',
    sunlight: 2.3,
    sky: '#ace6ee',
    ground: '#8a6f5c',
    ambient: 1.4,
    caustics: 0.5,
    glow: 0,
    corals: ['#ff8a3d', '#ffc53d', '#59d9a4', '#ff5d6c', '#ffe27a'],
    depth: [12, 1],
  },
  {
    deep: '#2b5fa8',
    sand: '#a9b7cf',
    floor: '#1f3f82',
    sun: '#e9f0ff',
    sunlight: 2.1,
    sky: '#aecbff',
    ground: '#5b6796',
    ambient: 1.4,
    caustics: 0.42,
    glow: 0.05,
    corals: ['#ff8fcf', '#7fe3ff', '#c39bff', '#ffd0e8', '#5fc4f5'],
    depth: [24, 2],
  },
  {
    deep: '#0f5f74',
    sand: '#87a58c',
    floor: '#0b4552',
    sun: '#dffcf0',
    sunlight: 2,
    sky: '#9be8dc',
    ground: '#46665c',
    ambient: 1.3,
    caustics: 0.38,
    glow: 0.06,
    corals: ['#ffcf3f', '#33dfc0', '#ff7a4d', '#a6ec5c', '#49b8ff'],
    depth: [46, 3],
  },
  {
    deep: '#2a2260',
    sand: '#766a9c',
    floor: '#271c5c',
    sun: '#e3d8ff',
    sunlight: 1.7,
    sky: '#a99af0',
    ground: '#4a3a70',
    ambient: 1.3,
    caustics: 0.2,
    glow: 0.16,
    corals: ['#c46bff', '#ff64b8', '#5ce1ff', '#ff9d5c', '#8d7bff'],
    depth: [80, 5],
  },
  {
    deep: '#071233',
    sand: '#3b5080',
    floor: '#10265c',
    sun: '#a9c4ff',
    sunlight: 1.35,
    sky: '#5e7fd0',
    ground: '#1c2748',
    ambient: 1.15,
    caustics: 0.08,
    glow: 0.5,
    corals: ['#2ff5d0', '#58a6ff', '#ff4fd0', '#b4ff5a', '#8f6bff'],
    depth: [140, 20],
  },
];

export const depthOf = (zone: number, index: number) => {
  const [first, step] = WATERS[zone]?.depth ?? [0, 1];
  return first + index * step;
};
