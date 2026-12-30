import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'no-than',
  name: 'Nỏ Thần',
  tagline: 'Ngày đắp luỹ đào hào, đêm giương nỏ thần giữ Loa Thành.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 60 },
  status: 'ready',
  bots: false,
  island: 'mot-minh',
  focus: { x: 68, y: 52 },
});
