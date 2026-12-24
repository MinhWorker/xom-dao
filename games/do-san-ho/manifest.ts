import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'do-san-ho',
  name: 'Dò San Hô',
  tagline: 'Nhìn cua, cá, sứa mà đoán ra nhím biển, rồi cho cả rạn san hô nở lại.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 30 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 70, y: 50 },
});
