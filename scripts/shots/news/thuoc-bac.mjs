/** Tiệm Thuốc Bắc's pictures for the Hub's news panel. */
import { cook, fill, find, hold } from '../thuoc-bac.mjs';

export default [
  {
    name: 'keo',
    query: 'demo&found=36',
    play: async (it) => {
      await fill(it, 'nuoc', 3, ['ga', 'tao-do']);
      await hold(it, 'sam');
    },
  },
  {
    name: 'nau',
    query: 'demo&found=36',
    play: async (it) => {
      await fill(it, 'nuoc', 2, ['ga', 'sam', 'tao-do', 'ky-tu']);
      await cook(it, 1);
    },
  },
  {
    name: 'bai-moi',
    query: 'demo&found=19',
    play: (it) => find(it, 'nuoc', 1, 1, ['chao-nep', 'sen']),
  },
];
