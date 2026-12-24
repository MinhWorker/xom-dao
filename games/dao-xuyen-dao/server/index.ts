import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { DigGame } from './game/DigGame.js';

export default soloServer(manifest, new DigGame());
