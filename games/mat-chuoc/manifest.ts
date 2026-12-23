import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'mat-chuoc',
  name: 'Mạt Chược',
  tagline: 'Ăn, phỗng, cống và ù trước ba người còn lại.',
  minPlayers: 4,
  maxPlayers: 4,
  duration: { min: 8, max: 30 },
  status: 'ready',
  bots: true,
  island: 'bai',
  focus: { x: 68, y: 50 },
  options: {
    hands: {
      type: 'choice',
      label: 'Số ván',
      default: 4,
      choices: [
        { value: 1, label: '1 ván' },
        { value: 4, label: '4 ván' },
        { value: 8, label: '8 ván' },
      ],
    },
    minFan: {
      type: 'choice',
      label: 'Ù từ',
      default: 0,
      choices: [
        { value: 0, label: 'Bài nào cũng được' },
        { value: 1, label: '1 phán' },
        { value: 3, label: '3 phán' },
      ],
    },
    seconds: {
      type: 'choice',
      label: 'Thời gian nghĩ',
      default: 20,
      choices: [
        { value: 12, label: '12 giây' },
        { value: 20, label: '20 giây' },
        { value: 40, label: '40 giây' },
      ],
    },
  },
  preferences: {
    numbers: { type: 'toggle', label: 'Số và chữ nhỏ trên quân', default: true },
    hints: { type: 'toggle', label: 'Gợi ý quân nên đánh', default: true },
  },
});
