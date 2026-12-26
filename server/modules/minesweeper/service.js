import { AppError } from '../../shared/errors.js';
import { randomToken } from '../../shared/crypto.js';
import { createGame, updateGame } from '../../shared/liveGame.js';
import { settleResult } from '../leaderboard/index.js';
import { LEVELS, placeMines, reveal } from './engine.js';

// Đồng hồ ở client đếm thừa một giây, cộng thêm thời gian gửi yêu cầu.
const GRACE_MS = 2000;
const KEEP_AFTER_END_SEC = 120;

/** Mỗi người có một ván đang chơi. Mở ván mới là bỏ ván cũ. */
const keyOf = (playerId) => `game:minesweeper:${playerId}`;

export const startGame = async (playerId, difficulty) => {
    const level = LEVELS[difficulty];
    const game = { id: randomToken(16), difficulty, startedAt: Date.now(), mines: null, opened: [], result: null };
    await createGame(keyOf(playerId), game, level.duration + KEEP_AFTER_END_SEC);
    return { gameId: game.id, ...level };
};

const finish = (game, status, reason) => {
    game.result = { status, reason, timeMs: Date.now() - game.startedAt, endedAt: Date.now() };
};

/** Ghi kết quả rồi trả về cho client. Ghi lỗi thì yêu cầu báo lỗi, gửi lại sẽ ghi tiếp chứ không mất ván. */
const settle = async (playerId, game) => {
    const { status, reason, timeMs, endedAt } = game.result;
    const { rank, best, isRecord } = await settleResult({
        board: `minesweeper:${game.difficulty}`, player: playerId, status, stats: { timeMs }, gameId: game.id, playedAt: new Date(endedAt),
    });
    return { status, reason, timeMs, mines: game.mines ?? [], rank, bestTimeMs: best?.timeMs ?? null, isRecord };
};

/** `change` trả về các ô mới mở (nếu có). */
const play = async (playerId, gameId, change) => {
    const { game, value } = await updateGame(keyOf(playerId), gameId, (state) => {
        const level = LEVELS[state.difficulty];
        if (Date.now() - state.startedAt <= level.duration * 1000 + GRACE_MS) return change(state, level);
        finish(state, 'lose', 'timeout');
        return [];
    });
    return { opened: value ?? [], result: game.result ? await settle(playerId, game) : null };
};

export const openCell = (playerId, gameId, index) => play(playerId, gameId, (game, level) => {
    if (index >= level.rows * level.cols) throw new AppError(400, 'VALIDATION', 'Ô không hợp lệ');
    game.mines ??= placeMines(level, index);
    const mines = new Set(game.mines);
    if (mines.has(index)) {
        finish(game, 'lose', 'mine');
        return [];
    }
    const revealed = reveal(level, mines, game.opened, index);
    game.opened.push(...revealed.map(([cell]) => cell));
    if (game.opened.length === level.rows * level.cols - level.mines) finish(game, 'win', 'cleared');
    return revealed;
});

/** Cắm cờ đúng tất cả mìn cũng là thắng. Sai thì chỉ báo chưa xong, không nói sai ở đâu. */
export const checkFlags = (playerId, gameId, flags) => play(playerId, gameId, (game) => {
    const placed = new Set(flags);
    if (game.mines && placed.size === game.mines.length && game.mines.every((cell) => placed.has(cell))) finish(game, 'win', 'flagged');
});

/** Client hết giờ. Chưa tới hạn theo đồng hồ server thì coi như bỏ cuộc. */
export const giveUp = (playerId, gameId) => play(playerId, gameId, (game, level) => {
    finish(game, 'lose', Date.now() - game.startedAt >= level.duration * 1000 ? 'timeout' : 'resigned');
});
