import { randomInt } from 'crypto';
import { AppError } from '../../shared/errors.js';
import { randomToken } from '../../shared/crypto.js';
import { createGame, updateGame } from '../../shared/liveGame.js';
import { settleResult } from '../leaderboard/index.js';
import { MAP_SIZE, lengthOf, replay, scoreOf } from './engine.js';

const TTL_SEC = 6 * 60 * 60;
// Sai số cho phép giữa đồng hồ của trình duyệt và của server.
const CLOCK_SLACK_MS = 500;
/** Đủ cho nhiều giờ chơi, chỉ để một yêu cầu không bắt server tính quá lâu. */
export const MAX_TICKS = 200_000;
export const MAX_TURNS = 15_000;

const keyOf = (playerId) => `game:snake:${playerId}`;

/**
 * Hỏi server ở từng bước thì rắn sẽ giật theo mạng, nên client tự chơi. Server chỉ phát mã khởi tạo (quyết định
 * vị trí mọi mồi), hết ván thì chạy lại đúng các lượt rẽ để tự tính điểm.
 */
export const startGame = async (playerId, mode) => {
    const game = { id: randomToken(16), mode, seed: randomInt(2 ** 31), startedAt: Date.now(), result: null };
    await createGame(keyOf(playerId), game, TTL_SEC);
    return { gameId: game.id, seed: game.seed };
};

export const finishGame = async (playerId, gameId, { turns, ticks }) => {
    const { game } = await updateGame(keyOf(playerId), gameId, (state) => {
        const run = replay({ mode: state.mode, size: MAP_SIZE, speed: 'normal' }, state.seed, turns, ticks);
        // Ván phải kết thúc đúng ở bước client nói, và không thể xong nhanh hơn thời gian rắn cần để đi.
        const isPossible = run.over && run.tick === ticks && Date.now() - state.startedAt >= run.elapsedMs - CLOCK_SLACK_MS;
        if (!isPossible) throw new AppError(400, 'RUN_INVALID', 'Ván này không hợp lệ nên không được ghi nhận');
        state.result = { score: scoreOf(run), length: lengthOf(run), timeMs: run.elapsedMs, endedAt: Date.now() };
    });
    const { score, length, timeMs, endedAt } = game.result;
    const status = score > 0 ? 'win' : 'lose';
    const { rank, best, isRecord } = await settleResult({
        board: `snake:${game.mode}`, player: playerId, status, gameId: game.id, playedAt: new Date(endedAt), stats: { score, length, timeMs },
    });
    return { status, score, length, timeMs, rank, best, isRecord };
};
