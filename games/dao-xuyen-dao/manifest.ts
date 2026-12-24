import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'dao-xuyen-dao',
  name: 'Đào Xuyên Đảo',
  tagline: 'Từ cái xẻng cùn, đào xuống tận lõi trái đất rồi chui lên ở hòn đảo bên kia.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 10, max: 60 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 68, y: 50 },
  preferences: {
    control: {
      type: 'choice',
      label: 'Điều khiển',
      default: 'mouse',
      choices: [
        { value: 'mouse', label: 'Chuột' },
        { value: 'keys', label: 'Bàn phím' },
      ],
    },
  },
});
