/** How each market looks at its time of the day. */
export interface Look {
  /** The river from its far to its near side, and the light and the shade on it. */
  water: readonly [string, string];
  glint: string;
  deep: string;
  /** The paint of the boats: hull, its shade, and the stripe. */
  hull: readonly [string, string, string];
  /** The light over what stands on the banks. */
  dusk: string;
  /** Lamps are lit. */
  lamps: boolean;
}

export const LOOKS: readonly Look[] = [
  {
    water: ['#d98a7c', '#7c5a86'],
    glint: '#ffdcae',
    deep: '#4b3563',
    hull: ['#cf3b2a', '#8f2018', '#ffd257'],
    dusk: 'rgb(255 170 120 / 0.16)',
    lamps: false,
  },
  {
    water: ['#3fae9f', '#1f7480'],
    glint: '#d6fff0',
    deep: '#0f4753',
    hull: ['#d6452b', '#8f2616', '#fff0c2'],
    dusk: 'rgb(255 245 190 / 0.08)',
    lamps: false,
  },
  {
    water: ['#3ba7d8', '#1d73ad'],
    glint: '#f2fdff',
    deep: '#0d4676',
    hull: ['#e0502a', '#97290f', '#ffe066'],
    dusk: 'rgb(255 255 255 / 0)',
    lamps: false,
  },
  {
    water: ['#c9974f', '#8d5f34'],
    glint: '#ffedb0',
    deep: '#55351b',
    hull: ['#1f7d74', '#0f4c4a', '#ffd257'],
    dusk: 'rgb(255 190 80 / 0.16)',
    lamps: false,
  },
  {
    water: ['#d9683f', '#66346f'],
    glint: '#ffc27a',
    deep: '#371c47',
    hull: ['#2b5fa8', '#173668', '#ffcf5a'],
    dusk: 'rgb(120 40 90 / 0.3)',
    lamps: true,
  },
  {
    water: ['#2c4180', '#141d4a'],
    glint: '#a9c2ff',
    deep: '#090e2b',
    hull: ['#c93a3a', '#7d1c28', '#ffd257'],
    dusk: 'rgb(12 16 60 / 0.5)',
    lamps: true,
  },
];

export const lookOf = (market: number) => (LOOKS[market] ?? LOOKS[0]) as Look;
