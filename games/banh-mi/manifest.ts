import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'banh-mi',
  name: 'Xe Bánh Mì',
  tagline: 'Kẹp nhân tìm món bí mật, từ chiếc xe đẩy đầu hẻm tới chuỗi tiệm trên Mặt Trăng.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 15, max: 60 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 68, y: 50 },
});
