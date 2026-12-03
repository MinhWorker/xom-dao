import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'bom-nguyen-to',
  name: 'Bom Nguyên Tố',
  tagline: 'Đặt bom trong khu vườn đồ chơi, ai trụ lại cuối cùng thì thắng.',
  minPlayers: 1,
  maxPlayers: 4,
  duration: { min: 2, max: 4 },
  status: 'ready',
  bots: true,
  island: 'nao-nhiet',
  focus: { x: 62, y: 50 },
  options: {
    mode: {
      type: 'choice',
      label: 'Chế độ',
      default: 'solo',
      choices: [
        { value: 'solo', label: 'Sinh tồn đơn' },
        { value: 'teams', label: 'Đấu đội 2v2' },
      ],
    },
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
});
