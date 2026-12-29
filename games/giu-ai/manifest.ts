import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'giu-ai',
  name: 'Giữ Ải',
  tagline: 'Điều thợ mở mỏ, luyện quân giữ cửa ải trước bầy quỷ núi.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 3, max: 10 },
  status: 'ready',
  bots: false,
  island: 'mot-minh',
  focus: { x: 70, y: 50 },
});
