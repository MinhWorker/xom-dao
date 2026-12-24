import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'phao-hoa',
  name: 'Lò Pháo Hoa',
  tagline: 'Mỗi đêm một phát, châm nổ cả bầu trời, chờ đến giao thừa.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 40 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 70, y: 45 },
});
