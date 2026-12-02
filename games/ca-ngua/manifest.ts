import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'ca-ngua',
  name: 'Cá Ngựa',
  tagline: 'Gieo xúc xắc, đưa cả bốn ngựa về chuồng trước.',
  minPlayers: 2,
  maxPlayers: 4,
  duration: { min: 10, max: 25 },
  status: 'ready',
  bots: true,
  island: 'xuc-xac',
  focus: { x: 68, y: 50 },
  options: {
    mode: {
      type: 'choice',
      label: 'Chế độ',
      default: 'normal',
      choices: [
        { value: 'normal', label: 'Thường' },
        { value: 'ranked', label: 'Phân hạng' },
      ],
    },
  },
});
