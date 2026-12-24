import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'ban-trung',
  name: 'Bắn Trứng',
  tagline: 'Bắn chụm ba quả giống nhau trước khi giàn trứng chạm vạch.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 3, max: 8 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 68, y: 50 },
  daily: true,
  preferences: {
    guide: { type: 'toggle', label: 'Hiện đường ngắm', default: true },
  },
});
