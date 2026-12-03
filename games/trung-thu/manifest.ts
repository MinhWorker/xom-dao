import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'trung-thu',
  name: 'Câu Cá Trung Thu',
  tagline: 'Thả câu dưới trăng rằm, giật cần đúng lúc để câu cá chép vàng.',
  minPlayers: 1,
  maxPlayers: 4,
  duration: { min: 2, max: 4 },
  status: 'ready',
  bots: true,
  island: 'nao-nhiet',
  focus: { x: 66, y: 48 },
  options: {
    seconds: {
      type: 'choice',
      label: 'Thời gian',
      default: 120,
      choices: [
        { value: 90, label: '90 giây' },
        { value: 120, label: '2 phút' },
        { value: 180, label: '3 phút' },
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
