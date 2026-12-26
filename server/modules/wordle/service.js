import { AppError } from '../../shared/errors.js';
import { randomToken } from '../../shared/crypto.js';
import { resumeOrCreate, updateGame } from '../../shared/liveGame.js';
import { getPreviousResult, settleResult } from '../leaderboard/index.js';
import { MAX_GUESSES, isKnownWord, pickWord, scoreGuess } from './engine.js';

/**
 * Bảng xếp hạng tính chuỗi thắng, nên bỏ ngang ván sắp thua không được là cách giữ chuỗi: mỗi độ dài từ có một
 * ván, tải lại trang sẽ chơi tiếp ván đó, còn bấm bỏ ván thì tính thua. Vì vậy ván được giữ lâu.
 */
const TTL_SEC = 30 * 24 * 60 * 60;

const keyOf = (playerId, length) => `game:wordle:${playerId}:${length}`;

const finish = (game, status) => { game.result = { status, endedAt: Date.now() }; };

const settle = async (playerId, { id, target, guesses, result: { status, endedAt } }) => {
    const board = `wordle:${target.length}`;
    const playedAt = new Date(endedAt);
    let streak = 0;
    let totalGuesses = 0;
    if (status === 'win') {
        const previous = await getPreviousResult({ board, player: playerId, gameId: id, playedAt });
        const chain = previous?.status === 'win' ? previous.stats : { streak: 0, totalGuesses: 0 };
        streak = chain.streak + 1;
        totalGuesses = chain.totalGuesses + guesses.length;
    }
    const { rank, best, isRecord } = await settleResult({
        board, player: playerId, status, gameId: id, playedAt, stats: { guesses: guesses.length, streak, totalGuesses },
    });
    return { status, word: target, streak, rank, isRecord, bestStreak: best?.streak ?? 0 };
};

const view = async (playerId, game) => ({
    gameId: game.id,
    length: game.target.length,
    guesses: game.guesses.map((word) => ({ word, result: scoreGuess(word, game.target) })),
    // Đáp án chỉ có trong result, tức là khi ván đã xong.
    result: game.result ? await settle(playerId, game) : null,
});

/** Trả về ván đang chơi dở, hoặc mở ván mới. `abandon` là id của ván người chơi muốn bỏ. */
export const startGame = async (playerId, { length, abandon }) => {
    const key = keyOf(playerId, length);
    if (abandon) {
        try {
            await updateGame(key, abandon, (game) => { if (game.guesses.length) finish(game, 'lose'); });
        } catch (error) {
            // Ván đó đã được bỏ từ trước (bấm hai lần, hoặc bỏ ở tab khác).
            if (error.code !== 'GAME_NOT_FOUND') throw error;
        }
    }
    const game = await resumeOrCreate(key, TTL_SEC, async (current) => {
        if (current && !current.result) return null;
        // Chắc chắn ván trước đã được ghi trước khi nó bị thay.
        if (current) await settle(playerId, current);
        return { id: randomToken(16), target: pickWord(length), guesses: [], result: null };
    });
    return view(playerId, game);
};

/** `row` là thứ tự của lượt đoán: gửi lại một lượt đã nhận thì chỉ trả về trạng thái hiện tại. */
export const guess = async (playerId, gameId, { word, row }) => {
    if (!isKnownWord(word)) throw new AppError(400, 'WORD_UNKNOWN', 'Từ này không có trong danh sách');
    const { game } = await updateGame(keyOf(playerId, word.length), gameId, (state) => {
        if (row !== state.guesses.length) return;
        state.guesses.push(word);
        if (word === state.target) finish(state, 'win');
        else if (state.guesses.length === MAX_GUESSES) finish(state, 'lose');
    });
    return view(playerId, game);
};
