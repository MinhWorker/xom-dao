import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'thuoc-bac',
  name: 'Tiệm Thuốc Bắc',
  tagline: 'Trộn vị thuốc, chọn nước, canh lửa và thử cho ra hết các bài trong sổ.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 10, max: 90 },
  status: 'ready',
  bots: false,
  island: 'mot-minh',
  focus: { x: 70, y: 50 },
});
