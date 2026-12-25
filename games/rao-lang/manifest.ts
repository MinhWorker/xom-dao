import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'rao-lang',
  name: 'Rào Làng',
  tagline: 'Chạy về chuồng trước, dựng rào bắt cả xóm đi vòng.',
  minPlayers: 2,
  maxPlayers: 4,
  duration: { min: 5, max: 15 },
  status: 'ready',
  bots: true,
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
  },
  preferences: {
    hints: { type: 'toggle', label: 'Hiện ô đi được', default: true },
  },
});
