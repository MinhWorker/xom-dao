import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'trau-ve-chuong',
  name: 'Trâu Về Chuồng',
  tagline: 'Vuốt một cái, cả đàn trâu trượt bùn. Lùa hết về đúng chuồng.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 30 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 70, y: 50 },
});
