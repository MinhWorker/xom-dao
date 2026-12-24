import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'mua-roi-bong',
  name: 'Múa Rối Bóng',
  tagline: 'Xoay nón, quạt, ấm trà trước đèn dầu cho bóng trên vách sống dậy.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 3, max: 25 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 76, y: 52 },
});
