import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'thuong-hoi-ngoc',
  name: 'Thương Hội Ngọc',
  tagline: 'Gom ngọc, mua trang sức, đua nhau thành tiệm ngọc số một.',
  minPlayers: 2,
  maxPlayers: 4,
  duration: { min: 10, max: 30 },
  status: 'ready',
  bots: true,
  island: 'bai',
  focus: { x: 68, y: 50 },
  options: {
    target: {
      type: 'choice',
      label: 'Điểm để thắng',
      default: 15,
      choices: [
        { value: 10, label: '10 điểm' },
        { value: 15, label: '15 điểm' },
        { value: 20, label: '20 điểm' },
      ],
    },
    seconds: {
      type: 'choice',
      label: 'Thời gian mỗi lượt',
      default: 60,
      choices: [
        { value: 30, label: '30 giây' },
        { value: 60, label: '60 giây' },
        { value: 90, label: '90 giây' },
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
