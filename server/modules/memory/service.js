import { randomInt } from 'crypto';
import { AppError } from '../../shared/errors.js';
import { randomToken } from '../../shared/crypto.js';
import { createGame, updateGame } from '../../shared/liveGame.js';
import { settleResult } from '../leaderboard/index.js';

/** Các cỡ bàn được xếp hạng. Bàn nhỏ hơn chủ yếu ăn may nên chỉ chơi tại máy. */
export const CARD_COUNTS = Object.freeze([16, 20, 24, 30, 36]);
// Số hình trong EMOJI_POOL ở client/src/Pages/Memory/Function.js. Server chỉ gửi số thứ tự của hình.
export const PICTURES = 48;
const TTL_SEC = 24 * 60 * 60;

const keyOf = (playerId) => `game:memory:${playerId}`;

const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i -= 1) {
        const j = randomInt(i + 1);
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
};

export const startGame = async (playerId, cards) => {
    const pictures = shuffle(Array.from({ length: PICTURES }, (_, index) => index)).slice(0, cards / 2);
    const game = {
        id: randomToken(16), values: shuffle([...pictures, ...pictures]), matched: [], first: null,
        step: 0, moves: 0, last: null, startedAt: Date.now(), result: null,
    };
    await createGame(keyOf(playerId), game, TTL_SEC);
    return { gameId: game.id };
};

const finish = (game, status) => {
    game.result = { status, timeMs: Date.now() - game.startedAt, endedAt: Date.now() };
};

const settle = async (playerId, { id, values, moves, result: { status, timeMs, endedAt } }) => {
    const { rank, best, isRecord } = await settleResult({
        board: `memory:${values.length}`, player: playerId, status, gameId: id, playedAt: new Date(endedAt), stats: { moves, timeMs },
    });
    return { status, moves, timeMs, rank, isRecord, best };
};

const view = async (playerId, game) => ({
    step: game.step,
    moves: game.moves,
    matches: game.matched.length / 2,
    // Chỉ gồm các thẻ của lần lật gần nhất, tức là những thẻ người chơi được phép thấy.
    last: game.last,
    result: game.result ? await settle(playerId, game) : null,
});

/**
 * Lật một thẻ. `step` là số lần lật client đã biết: nếu lệch (câu trả lời trước bị mất) thì không lật thêm,
 * chỉ trả lại lần lật gần nhất để client theo kịp.
 */
export const flipCard = async (playerId, gameId, { index, step }) => {
    const { game } = await updateGame(keyOf(playerId), gameId, (state) => {
        if (index >= state.values.length) throw new AppError(400, 'VALIDATION', 'Thẻ không hợp lệ');
        if (step !== state.step) return;
        if (index === state.first || state.matched.includes(index)) throw new AppError(400, 'CARD_OPEN', 'Thẻ này đang mở');

        state.step += 1;
        const value = state.values[index];
        if (state.first === null) {
            state.first = index;
            state.last = { index, value, first: null };
            return;
        }
        const first = { index: state.first, value: state.values[state.first] };
        const matched = first.value === value;
        state.moves += 1;
        state.last = { index, value, first, matched };
        state.first = null;
        if (matched) state.matched.push(first.index, index);
        if (state.matched.length === state.values.length) finish(state, 'win');
    });
    return view(playerId, game);
};

/** Hết giờ đếm ngược ở client. */
export const giveUp = async (playerId, gameId) => {
    const { game } = await updateGame(keyOf(playerId), gameId, (state) => finish(state, 'lose'));
    return view(playerId, game);
};
