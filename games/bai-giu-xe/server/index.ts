import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { ParkingGame } from './game/ParkingGame.js';

export default soloServer(manifest, new ParkingGame());
