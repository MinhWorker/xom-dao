import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'xuc-xac-noi-doi',
  name: 'Xúc Xắc Nói Dối',
  tagline: 'Đoán cả bàn có mấy mặt, ai nói quá thì bị bắt.',
  minPlayers: 2,
  maxPlayers: 6,
  duration: { min: 4, max: 15 },
  status: 'ready',
  bots: true,
  island: 'xuc-xac',
  focus: { x: 68, y: 50 },
  options: {
    dice: {
      type: 'choice',
      label: 'Xúc xắc mỗi người',
      default: 5,
      choices: [
        { value: 3, label: '3 viên' },
        { value: 4, label: '4 viên' },
        { value: 5, label: '5 viên' },
      ],
    },
    wild: { type: 'toggle', label: 'Mặt 1 thay mọi mặt', default: true },
  },
});
