import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'tam-quoc-sat',
  name: 'Tam Quốc Sát',
  tagline: 'Giấu thân phận, tung chiêu tướng, hạ đúng kẻ thù.',
  minPlayers: 4,
  maxPlayers: 4,
  duration: { min: 10, max: 25 },
  status: 'ready',
  bots: true,
  island: 'bai',
  focus: { x: 68, y: 46 },
  options: {
    mode: {
      type: 'choice',
      label: 'Chế độ',
      default: 'than-phan',
      choices: [
        { value: 'than-phan', label: 'Thân phận' },
        { value: 'doi', label: '2 đấu 2' },
      ],
    },
    offers: {
      type: 'choice',
      label: 'Tướng để chọn',
      default: 3,
      choices: [
        { value: 1, label: 'Ngẫu nhiên' },
        { value: 2, label: '2 tướng' },
        { value: 3, label: '3 tướng' },
      ],
    },
    seconds: {
      type: 'choice',
      label: 'Thời gian nghĩ',
      default: 25,
      choices: [
        { value: 15, label: '15 giây' },
        { value: 25, label: '25 giây' },
        { value: 45, label: '45 giây' },
      ],
    },
  },
  preferences: {
    scenes: { type: 'toggle', label: 'Cảnh tung kỹ năng', default: true },
    hurry: { type: 'toggle', label: 'Tự bỏ qua khi không có bài đỡ', default: true },
  },
});
