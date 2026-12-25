import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'sudoku',
  name: 'Sudoku',
  tagline: 'Trang ô số trên tờ báo sáng: 150 đề, năm bậc khó, không đề nào phải đoán mò.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 5, max: 40 },
  status: 'ready',
  bots: false,
  island: 'mot-minh',
  focus: { x: 70, y: 50 },
});
