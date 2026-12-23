import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'gach-bong',
  name: 'Gạch Bông',
  tagline: 'Xoay và lát từng mảnh gạch cho khớp các con số ở mép nền nhà.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 30 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 70, y: 50 },
});
