import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'cup-dien',
  name: 'Cúp Điện',
  tagline: 'Xoay từng hộp nối, kéo điện về từng nhà, đừng để chập.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 2, max: 20 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 68, y: 50 },
});
