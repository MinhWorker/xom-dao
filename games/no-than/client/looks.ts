/** The colours and the plants of each place. */
export interface Look {
  /** Light grass, dark grass, bare spots. */
  grass: readonly [string, string, string];
  /** Of ramparts and mounds, and of the walls of trenches. */
  earth: string;
  dug: string;
  water: string;
  sky: string;
  sun: string;
  night: string;
  moon: string;
  /** Stubble in rows, as after the harvest. */
  rows: number;
  trees: readonly TreeId[];
  /** What nothing passes. */
  block: BlockId;
}
export type TreeId = 'da' | 'cau' | 'tre' | 'thong' | 'kho' | 'bui' | 'lau';
export type BlockId = 'da' | 'tre' | 'goc' | 'nui';

export const LOOKS: readonly Look[] = [
  {
    ...{ grass: ['#b9c24e', '#8fa83d', '#d9b863'], earth: '#c07a3e', dug: '#7d4526' },
    ...{ water: '#3f9c96', sky: '#f6d9a0', sun: '#ffe2ae', night: '#101c33', moon: '#8fb4ff' },
    ...{ rows: 1, trees: ['da', 'cau', 'bui', 'da'], block: 'da' },
  },
  {
    ...{ grass: ['#8fc070', '#5f9a58', '#dcc78a'], earth: '#b98550', dug: '#6b4a34' },
    ...{ water: '#3b8fb5', sky: '#d7ecdf', sun: '#fff0cc', night: '#0d2036', moon: '#9cc6ff' },
    ...{ rows: 0, trees: ['cau', 'lau', 'da', 'cau'], block: 'da' },
  },
  {
    ...{ grass: ['#7fae48', '#4c8440', '#a89a52'], earth: '#a8683a', dug: '#5e3b26' },
    ...{ water: '#4a9a7e', sky: '#dfe8b0', sun: '#fff3b8', night: '#0f2426', moon: '#a6e0d0' },
    ...{ rows: 0, trees: ['tre', 'tre', 'bui', 'tre'], block: 'tre' },
  },
  {
    ...{ grass: ['#8a9a58', '#5c7350', '#7d6a48'], earth: '#8a6040', dug: '#443026' },
    ...{ water: '#4d7a68', sky: '#d8cdb8', sun: '#ffd9b0', night: '#171a30', moon: '#b7a8f0' },
    ...{ rows: 0, trees: ['kho', 'lau', 'kho', 'bui'], block: 'goc' },
  },
  {
    ...{ grass: ['#a3a372', '#76805f', '#b5a58c'], earth: '#94705a', dug: '#54403a' },
    ...{ water: '#4b8aa8', sky: '#f0c8b0', sun: '#ffd0a0', night: '#1a1430', moon: '#c6b0ff' },
    ...{ rows: 0, trees: ['thong', 'thong', 'kho', 'bui'], block: 'nui' },
  },
];
