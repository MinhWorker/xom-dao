/** The colours of each place, and what its walls are. */

export interface Look {
  sky: string;
  haze: string;
  sun: string;
  /** Where the sun stands, seen from the yard. */
  from: [number, number, number];
  power: number;
  fill: string;
  dim: number;
  /** Two tones of tile and the joint between them. */
  floor: [string, string, string];
  tile: 'brick' | 'stone' | 'slab' | 'plank' | 'check';
  /** The land around, and the kerb between it and the yard. */
  land: string;
  kerb: string;
  wall: 'house' | 'hedge' | 'sacks' | 'container' | 'stall';
  water: string;
  /** For the page of levels: ground, writing on it, and a yard's floor and walls. */
  page: [string, string, string, string];
}

export const LOOKS: Look[] = [
  {
    sky: '#cfeafc',
    haze: '#f3dfc4',
    sun: '#fff0d0',
    from: [-6, 13, 5],
    power: 2.5,
    fill: '#dbe9ff',
    dim: 1.2,
    floor: ['#e9b48a', '#dca076', '#c08258'],
    tile: 'brick',
    land: '#c9b8a2',
    kerb: '#f4e7d2',
    wall: 'house',
    water: '#58c4e0',
    page: ['#f29a5c', '#4a1e08', '#f7d6b2', '#b4532d'],
  },
  {
    sky: '#c9f0f2',
    haze: '#c5e9b6',
    sun: '#fff6da',
    from: [6, 13, 5],
    power: 2.5,
    fill: '#d2eeff',
    dim: 1.2,
    floor: ['#dcd3ae', '#cfc499', '#a9a06f'],
    tile: 'stone',
    land: '#86c654',
    kerb: '#b9c98a',
    wall: 'hedge',
    water: '#45bcd8',
    page: ['#6cc36a', '#0f3a1c', '#e6e0bb', '#2f8246'],
  },
  {
    sky: '#e9cda2',
    haze: '#b08f6b',
    sun: '#ffe2ad',
    from: [-7, 11, 4],
    power: 2.5,
    fill: '#ffe6c8',
    dim: 1.05,
    floor: ['#b9b3ab', '#aea79e', '#8d867d'],
    tile: 'slab',
    land: '#8a7d70',
    kerb: '#e7b53a',
    wall: 'sacks',
    water: '#5fb4c4',
    page: ['#c79a5b', '#38200a', '#ddd6cb', '#80552a'],
  },
  {
    sky: '#bfe3ff',
    haze: '#a9d9ee',
    sun: '#fff4d8',
    from: [6, 13, 4],
    power: 2.6,
    fill: '#cfe9ff',
    dim: 1.2,
    floor: ['#c99e6b', '#bd9160', '#8a6540'],
    tile: 'plank',
    land: '#b8bcc0',
    kerb: '#f0f2f2',
    wall: 'container',
    water: '#2f9fd2',
    page: ['#4aa9dc', '#06283f', '#e2c49a', '#d4502f'],
  },
  {
    sky: '#2b2a5c',
    haze: '#3d3470',
    sun: '#ffd9a0',
    from: [-6, 12, 5],
    power: 2.1,
    fill: '#a9a2ff',
    dim: 1.35,
    floor: ['#8d83b4', '#7a70a4', '#574e82'],
    tile: 'check',
    land: '#4b4480',
    kerb: '#ffb648',
    wall: 'stall',
    water: '#3f7fd8',
    page: ['#5a4d9e', '#fff1d2', '#b9aee0', '#ff9f3d'],
  },
];
