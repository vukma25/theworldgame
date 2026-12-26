import { z } from 'zod';
import { bindEvents } from '../../shared/socketEvents.js';
import { startTicker } from '../../shared/ticker.js';
import { comeBack, declineDraw, goAway, offerDraw, playMove, resign, runReferee, syncGame } from './service.js';

const LIMIT = { name: 'match-user', limit: 180, windowSec: 60 };

const matchId = z.string().min(1).max(64);
const target = z.object({ matchId });
// Caro gửi số ô, cờ vua gửi "e2e4"
const move = z.object({ matchId, move: z.union([z.number().int().min(0).max(10_000), z.string().regex(/^([a-h][1-8]){2}[qrbn]?$/)]), turn: z.number().int().min(0).max(10_000) });

/** Trạng thái mới của ván luôn đi qua `game:state`, tới mọi thiết bị của cả hai người. */
const EVENTS = {
    'game:sync': [target, (userId, payload) => syncGame(userId, payload.matchId)],
    'game:play': [move, (userId, payload) => playMove(userId, payload.matchId, payload)],
    'game:resign': [target, (userId, payload) => resign(userId, payload.matchId)],
    'game:draw': [target, (userId, payload) => offerDraw(userId, payload.matchId)],
    'game:decline': [target, (userId, payload) => declineDraw(userId, payload.matchId)],
};

export const attachMatch = (socket) => {
    const userId = socket.user._id.toString();
    bindEvents(socket, EVENTS, LIMIT);
    const report = (error) => console.error('[match] Không cập nhật được kết nối:', error.message);
    comeBack(userId).catch(report);
    socket.on('disconnect', () => { goAway(userId).catch(report); });
};

export const startReferee = () => startTicker('match', 1000, () => runReferee());
