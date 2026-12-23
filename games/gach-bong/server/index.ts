import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { TileGame } from './game/TileGame.js';

export default soloServer(manifest, new TileGame());
