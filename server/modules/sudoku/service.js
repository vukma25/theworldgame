import { AppError } from '../../shared/errors.js';
import { randomToken } from '../../shared/crypto.js';
import { createGame, updateGame } from '../../shared/liveGame.js';
import { settleResult } from '../leaderboard/index.js';
import { createPuzzle } from './engine.js';

export const MAX_MISTAKES = 3;
const TTL_SEC = 24 * 60 * 60;

const keyOf = (playerId) => `game:sudoku:${playerId}`;

export const startGame = async (playerId, { size, difficulty }) => {
    const { solution, puzzle } = createPuzzle(size, difficulty);
    const game = {
        id: randomToken(16), size, difficulty, solution, puzzle, wrong: [],
        remaining: puzzle.filter((value) => !value).length, startedAt: Date.now(), result: null,
    };
    await createGame(keyOf(playerId), game, TTL_SEC);
    return { gameId: game.id, size, puzzle, remaining: game.remaining };
};

const settle = async (playerId, { id, size, difficulty, wrong, result: { status, timeMs, endedAt } }) => {
    const { rank, best, isRecord } = await settleResult({
        board: `sudoku:${size}-${difficulty}`, player: playerId, status, gameId: id, playedAt: new Date(endedAt),
        stats: { timeMs, mistakes: wrong.length },
    });
    return { status, timeMs, rank, isRecord, bestTimeMs: best?.timeMs ?? null };
};

export const fillCell = async (playerId, gameId, { index, value }) => {
    const { game } = await updateGame(keyOf(playerId), gameId, (state) => {
        if (index >= state.size ** 2 || value > state.size) throw new AppError(400, 'VALIDATION', 'Ô không hợp lệ');
        // Ô đã đúng thì thôi; số sai đã thử ở ô này không tính thêm lỗi, kể cả khi mạng chập chờn làm client gửi lại.
        if (state.puzzle[index] || state.wrong.some(([cell, tried]) => cell === index && tried === value)) return;

        if (state.solution[index] === value) {
            state.puzzle[index] = value;
            state.remaining -= 1;
        } else state.wrong.push([index, value]);

        const status = state.remaining === 0 ? 'win' : state.wrong.length >= MAX_MISTAKES ? 'lose' : null;
        if (status) state.result = { status, timeMs: Date.now() - state.startedAt, endedAt: Date.now() };
    });
    return {
        correct: game.puzzle[index] === value,
        mistakes: game.wrong.length,
        remaining: game.remaining,
        result: game.result ? await settle(playerId, game) : null,
    };
};
