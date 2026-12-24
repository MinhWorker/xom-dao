import { defineManifest } from '@xomdao/sdk';

export default defineManifest({
  id: 'vot-rac',
  name: 'Vớt Rác Biển',
  tagline: 'Lái thúng hút sạch biển rác, chờ cá, rùa và san hô quay về.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 15, max: 60 },
  status: 'ready',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 60, y: 50 },
});
