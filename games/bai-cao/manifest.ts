import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'bai-cao',
  name: 'Bài Cào',
  tagline: 'Ba lá bài, ai nhiều nút hơn thì thắng.',
  minPlayers: 2,
  maxPlayers: 4,
  duration: { min: 3, max: 8 },
  status: 'ready',
  bots: true,
  island: 'bai',
  focus: { x: 68, y: 50 },
  options: {
    rounds: {
      type: 'choice',
      label: 'Số ván',
      default: 10,
      choices: [
        { value: 5, label: '5 ván' },
        { value: 10, label: '10 ván' },
        { value: 20, label: '20 ván' },
      ],
    },
  },
});
