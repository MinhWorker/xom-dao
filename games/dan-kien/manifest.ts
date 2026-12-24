import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'dan-kien',
  name: 'Đàn Kiến Tha Mồi',
  tagline: 'Vẽ đường mùi, dẫn đàn kiến từ hạt cơm rơi tới khiêng sạch mâm cỗ.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 15, max: 60 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 68, y: 50 },
});
