import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'co-dam',
  name: 'Cờ Đam',
  tagline: 'Nhảy qua bắt hết quân của đối thủ.',
  minPlayers: 2,
  maxPlayers: 2,
  duration: { min: 5, max: 20 },
  status: 'ready',
  bots: true,
  spectators: true,
  island: 'co',
  focus: { x: 68, y: 50 },
  options: {
    level: {
      type: 'choice',
      label: 'Mức máy',
      default: 'normal',
      choices: [
        { value: 'easy', label: 'Dễ' },
        { value: 'normal', label: 'Vừa' },
        { value: 'hard', label: 'Khó' },
      ],
    },
    first: {
      type: 'choice',
      label: 'Đi trước',
      default: 'loser',
      choices: [
        { value: 'loser', label: 'Người thua' },
        { value: 'alternate', label: 'Lần lượt' },
      ],
    },
  },
  preferences: {
    hints: { type: 'toggle', label: 'Hiện nước đi được', default: true },
  },
});
