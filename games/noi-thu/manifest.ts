import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'noi-thu',
  name: 'Nối Thú Chợ Nổi',
  tagline: 'Nối hai con thú giống nhau trên những chiếc ghe trôi theo dòng nước.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 3, max: 30 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 70, y: 50 },
});
