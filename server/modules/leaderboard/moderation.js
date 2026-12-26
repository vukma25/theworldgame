import GameResult from '../../models/gameResult.js';
import Leaderboard from '../../models/leaderboard.js';
import { VALID } from '../../shared/voidedField.js';
import { GAMES, findBoard } from './boards.js';
import { submitScore } from './service.js';

/** Chuỗi thắng của Wordle nằm sẵn trong từng ván, nên bỏ một ván ở giữa thì phải tính lại các ván sau nó. */
const rebuildStreaks = async (board, player) => {
    const rows = await GameResult.find({ board, player, ...VALID }).sort({ playedAt: 1, _id: 1 }).select('status stats').lean();
    let chain = { streak: 0, totalGuesses: 0 };
    const changes = [];
    for (const { _id, status, stats } of rows) {
        chain = status === 'win'
            ? { streak: chain.streak + 1, totalGuesses: chain.totalGuesses + stats.guesses }
            : { streak: 0, totalGuesses: 0 };
        if (chain.streak !== stats.streak || chain.totalGuesses !== stats.totalGuesses) {
            changes.push({ updateOne: { filter: { _id }, update: { $set: { stats: { ...stats, ...chain } } } } });
        }
    }
    if (changes.length) await GameResult.bulkWrite(changes);
};

/**
 * Dựng lại kỷ lục từ các ván còn hiệu lực. Xóa kỷ lục cũ rồi mới đọc lịch sử: ván thắng nào ghi chen vào giữa
 * cũng được lưu lịch sử trước khi lên bảng, nên hoặc lần đọc này thấy nó, hoặc nó tự lên bảng sau.
 */
export const rebuildRecord = async (board, player) => {
    if (board.startsWith('wordle:')) await rebuildStreaks(board, player);
    await Leaderboard.deleteOne({ board, player });
    const { rank } = findBoard(board);
    let best = null;
    for await (const { gameId, stats, playedAt } of GameResult.find({ board, player, status: 'win', ...VALID }).select('gameId stats playedAt').lean().cursor()) {
        const { score, tiebreak } = rank(stats);
        const isBetter = !best || score > best.score || (score === best.score
            && (tiebreak > best.tiebreak || (tiebreak === best.tiebreak && playedAt < best.playedAt)));
        if (isBetter) best = { score, tiebreak, gameId, stats, playedAt };
    }
    if (best) await submitScore({ board, player, stats: best.stats, gameId: best.gameId, playedAt: best.playedAt });
};

export const isRecordBoard = (board) => Boolean(findBoard(board)?.rank);
export const boardLabel = (board) => {
    const [game, variant] = board.split(':');
    return `${GAMES[game].name} ${GAMES[game].boards[variant]}`;
};
