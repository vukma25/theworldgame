import { AppError } from '../../shared/errors.js';
import { randomToken } from '../../shared/crypto.js';
import { createGame, updateGame } from '../../shared/liveGame.js';
import { renderParagraph, scoreTyping } from '../../shared/words/typing.js';
import { settleResult } from '../leaderboard/index.js';

// Bù thời gian gửi yêu cầu khi hết giờ.
const GRACE_MS = 2000;
const KEEP_SEC = 120;
/** Nhanh hơn mọi kỷ lục gõ phím đã biết: chắc chắn không phải người gõ. */
export const MAX_WPM = 300;

const keyOf = (playerId) => `game:fastfinger:${playerId}`;

export const startGame = async (playerId, options) => {
    const { duration } = options;
    const game = { id: randomToken(16), duration, paragraph: renderParagraph(options), startedAt: Date.now(), result: null };
    await createGame(keyOf(playerId), game, duration + KEEP_SEC);
    return { gameId: game.id, paragraph: game.paragraph };
};

/**
 * Thời gian dùng để tính WPM. Chỉ gõ hết đoạn mới được tính theo thời gian thực tế, nếu không thì gõ thật nhanh
 * vài từ rồi nộp sớm sẽ ra WPM rất cao. Nộp muộn quá thời gian bù thì tính cả phần muộn.
 */
const countedTime = ({ duration, paragraph, startedAt }, typed) => {
    const elapsed = Date.now() - startedAt;
    const limit = duration * 1000;
    if (elapsed > limit + GRACE_MS) return elapsed;
    return typed.length >= paragraph.length ? Math.min(elapsed, limit) : limit;
};

export const finishGame = async (playerId, gameId, typed) => {
    const { game } = await updateGame(keyOf(playerId), gameId, (state) => {
        const words = typed.slice(0, state.paragraph.length);
        const score = scoreTyping(words, state.paragraph, countedTime(state, words));
        if (score.wpm > MAX_WPM) throw new AppError(400, 'SCORE_UNREALISTIC', 'Tốc độ này không hợp lệ nên không được ghi nhận');
        state.result = { ...score, endedAt: Date.now() };
    });
    const { wpm, accuracy, correct, incorrect, endedAt } = game.result;
    const { rank, best, isRecord } = await settleResult({
        // Không gõ đúng chữ nào thì vẫn vào lịch sử nhưng không lên bảng.
        board: `fastfinger:${game.duration}`, player: playerId, status: wpm > 0 ? 'win' : 'lose',
        gameId: game.id, playedAt: new Date(endedAt), stats: { wpm, accuracy },
    });
    return { status: wpm > 0 ? 'win' : 'lose', wpm, accuracy, correct, incorrect, rank, best, isRecord };
};
