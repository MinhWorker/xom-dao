/** Thương Hội Ngọc's pictures for the Hub's news panel. */
import { guest, open, table } from '../thuong-hoi-ngoc.mjs';

export default [
  {
    name: 'quay-hang',
    play: async ({ page, sleep }) => {
      await open(page, table(12));
      await sleep(400);
    },
  },
  { name: 'khach-quy', play: guest },
];
