import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'bai-giu-xe',
  name: 'Bãi Giữ Xe',
  tagline: 'Gỡ bãi xe kẹt cứng, trả xe cho khách theo đúng thứ tự.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 30 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 70, y: 50 },
});
