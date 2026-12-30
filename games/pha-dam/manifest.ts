import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'pha-dam',
  name: 'Phá Đám Cưới Chuột',
  tagline: 'Kéo ná bắn trái cây, đánh sập cỗ cưới của lũ chuột trộm gạo.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 30 },
  status: 'ready',
  bots: false,
  island: 'mot-minh',
  focus: { x: 70, y: 50 },
});
