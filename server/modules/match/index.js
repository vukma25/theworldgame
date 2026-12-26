import { onMatchStart } from '../matchmaking/index.js';
import { startGame } from './service.js';

onMatchStart(startGame);

export { default as matchRouter } from './routes.js';
export { attachMatch, startReferee } from './socket.js';
export { countPlaying } from './service.js';
export { rebuildRating } from './moderation.js';
