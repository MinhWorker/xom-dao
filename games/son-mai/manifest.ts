import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'son-mai',
  name: '2048 Sơn Mài',
  tagline: 'Dồn hai ô giống nhau thành một, từ vỏ trứng lên tới vàng lá 2048.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 20 },
  status: 'ready',
  bots: false,
  island: 'mot-minh',
  focus: { x: 70, y: 50 },
});
