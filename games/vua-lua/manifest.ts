import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'vua-lua',
  name: 'Vựa Lúa',
  tagline: 'Trồng lúa, xay gạo, nấu xôi, tráng bánh và giao đơn cho cả làng.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 15, max: 60 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 68, y: 50 },
});
