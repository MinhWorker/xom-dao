/** The colours of each place, and what grows around its fields. */

export interface Look {
  sky: string;
  haze: string;
  sun: string;
  /** Where the sun stands, seen from the field. */
  from: [number, number, number];
  power: number;
  fill: string;
  mud: string;
  grass: string;
  dyke: string;
  /** Rice, from the foot to the tip. */
  rice: [string, string];
  water: string;
  /** What the land around is made of: shares of each, the rest is grass. */
  land: { paddy: number; tree: number; hay: number; lotus: number; flowers: number; rocks: number };
  tree: 'banana' | 'palm' | 'round' | 'pine';
  /** For the page of levels: ground, and writing on it. */
  page: [string, string];
}

export const LOOKS: Look[] = [
  {
    sky: '#cfeefc',
    haze: '#bfe6cf',
    sun: '#fff1cf',
    from: [-6, 13, 5],
    power: 2.5,
    fill: '#cfe6ff',
    mud: '#96643f',
    grass: '#7cc243',
    dyke: '#5fa336',
    rice: ['#2f8a35', '#b5e04e'],
    water: '#8fd3dd',
    land: { paddy: 0.62, tree: 0.07, hay: 0, lotus: 0, flowers: 0.12, rocks: 0 },
    tree: 'banana',
    page: ['#6fb83c', '#16330c'],
  },
  {
    sky: '#d9f1ff',
    haze: '#c9ecb4',
    sun: '#fff6dc',
    from: [6, 13, 5],
    power: 2.5,
    fill: '#d5e8ff',
    mud: '#a26e46',
    grass: '#96d04c',
    dyke: '#78b93c',
    rice: ['#4c9d36', '#d3ec6b'],
    water: '#94d8e4',
    land: { paddy: 0.12, tree: 0.08, hay: 0, lotus: 0, flowers: 0.6, rocks: 0.05 },
    tree: 'round',
    page: ['#a5d64f', '#2b3c08'],
  },
  {
    sky: '#ffeec4',
    haze: '#f6d98c',
    sun: '#ffe3a1',
    from: [-7, 11, 4],
    power: 2.6,
    fill: '#ffe9c9',
    mud: '#a0683a',
    grass: '#d9b548',
    dyke: '#b9943a',
    rice: ['#b98a2c', '#ffdd6b'],
    water: '#a9cfc0',
    land: { paddy: 0.5, tree: 0.05, hay: 0.13, lotus: 0, flowers: 0.02, rocks: 0 },
    tree: 'palm',
    page: ['#f2c444', '#43290a'],
  },
  {
    sky: '#c4ecf5',
    haze: '#a4dbd4',
    sun: '#fdf5d8',
    from: [6, 13, 4],
    power: 2.4,
    fill: '#c8ecff',
    mud: '#85593c',
    grass: '#5cb56a',
    dyke: '#429a5b',
    rice: ['#1f7f56', '#96dc74'],
    water: '#5cc6dc',
    land: { paddy: 0.3, tree: 0.09, hay: 0, lotus: 0.38, flowers: 0.06, rocks: 0 },
    tree: 'palm',
    page: ['#3fb3b0', '#06302f'],
  },
  {
    sky: '#ffd9b8',
    haze: '#f0b48a',
    sun: '#ffd7a0',
    from: [-8, 10, 3],
    power: 2.6,
    fill: '#ffd9c9',
    mud: '#a04a2b',
    grass: '#c9b44c',
    dyke: '#a9a044',
    rice: ['#6e8a2f', '#dcd661'],
    water: '#9ccabf',
    land: { paddy: 0.06, tree: 0.16, hay: 0, lotus: 0, flowers: 0.08, rocks: 0.3 },
    tree: 'pine',
    page: ['#df7b45', '#3f1405'],
  },
  {
    sky: '#d8d3ff',
    haze: '#b6b7e8',
    sun: '#ffe2d0',
    from: [7, 11, 3],
    power: 2.3,
    fill: '#d9d4ff',
    mud: '#7e5646',
    grass: '#6cb585',
    dyke: '#4e9a77',
    rice: ['#2d7d6b', '#a2e0a0'],
    water: '#7fa9e6',
    land: { paddy: 0.08, tree: 0.05, hay: 0, lotus: 0.66, flowers: 0.05, rocks: 0 },
    tree: 'palm',
    page: ['#8e8ae0', '#1b1650'],
  },
];
