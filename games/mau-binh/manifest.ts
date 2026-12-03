import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'mau-binh',
  name: 'Mậu Binh',
  tagline: 'Xếp mười ba lá thành ba chi mạnh hơn đối thủ.',
  minPlayers: 2,
  maxPlayers: 4,
  duration: { min: 4, max: 10 },
  status: 'ready',
  bots: true,
  island: 'bai',
  focus: { x: 68, y: 50 },
  options: {
    rounds: {
      type: 'choice',
      label: 'Số vòng',
      default: 5,
      choices: [
        { value: 1, label: '1 vòng' },
        { value: 3, label: '3 vòng' },
        { value: 5, label: '5 vòng' },
      ],
    },
    seconds: {
      type: 'choice',
      label: 'Thời gian xếp',
      default: 90,
      choices: [
        { value: 60, label: '60 giây' },
        { value: 90, label: '90 giây' },
      ],
    },
  },
});
