import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'o-an-quan',
  name: 'Ô Ăn Quan',
  tagline: 'Bốc sỏi, rải quanh bàn, ăn cho hết quan.',
  minPlayers: 2,
  maxPlayers: 2,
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
    young: {
      type: 'choice',
      label: 'Quan non',
      default: 'spared',
      choices: [
        { value: 'spared', label: 'Không được ăn' },
        { value: 'taken', label: 'Được ăn' },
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
    counts: { type: 'toggle', label: 'Hiện số sỏi mỗi ô', default: true },
    foresee: { type: 'toggle', label: 'Báo trước số điểm ăn được', default: false },
  },
});
