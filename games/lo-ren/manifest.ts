import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'lo-ren',
  name: 'Lò Rèn Cuối Xóm',
  tagline: 'Phối kim loại, nấu, đập, tôi, mài cho ra vũ khí khách cần rồi xem khách đi đánh quái.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 10, max: 90 },
  status: 'ready',
  bots: false,
  island: 'mot-minh',
  focus: { x: 68, y: 52 },
});
