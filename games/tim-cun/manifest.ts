import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'tim-cun',
  name: 'Tìm Cún Con',
  tagline: 'Đẩy thùng mở lối, lần theo tiếng sủa, dắt cún con về.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 30 },
  status: 'ready',
  bots: false,
  island: 'mot-minh',
  focus: { x: 70, y: 50 },
});
