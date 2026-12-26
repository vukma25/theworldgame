import Match from '../../models/match.js';
import Rating from '../../models/rating.js';
import { VALID } from '../../shared/voidedField.js';
import { AppError } from '../../shared/errors.js';
import { POOLS } from '../matchmaking/index.js';

const ATTEMPTS = 5;

/** Đi lại từng trận còn hiệu lực kể từ lần đặt lại gần nhất. Mức cộng trừ của mỗi trận giữ như lúc đánh. */
const replay = (matches, player, startRating) => {
    const total = { rating: startRating, peak: startRating, games: 0, wins: 0, losses: 0, draws: 0 };
    for (const { players, ratings, winner } of matches) {
        const seat = players.findIndex((id) => id.equals(player));
        total.rating = Math.max(0, total.rating + ratings[seat].after - ratings[seat].before);
        total.peak = Math.max(total.peak, total.rating);
        total.games += 1;
        if (winner === null) total.draws += 1;
        else if (winner === seat) total.wins += 1;
        else total.losses += 1;
    }
    return total;
};

/**
 * Tính lại điểm từ lịch sử trận. Chạy lại bao nhiêu lần cũng ra cùng kết quả, nên hỏng giữa chừng chỉ cần làm lại.
 * Trả về điểm trước và sau, null nếu người này chưa có điểm.
 */
export const rebuildRating = async (player, pool) => {
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
        const current = await Rating.findOne({ player, pool }).lean();
        if (!current) return null;
        const { rating, games, lastMatch, resetAt } = current;
        // Trận vừa xong được cộng điểm trước khi vào lịch sử. Chưa thấy nó thì chờ, nếu không sẽ tính sót
        if (!lastMatch || await Match.exists({ _id: lastMatch })) {
            const matches = await Match.find({ players: player, pool, ...VALID, ...(resetAt && { endedAt: { $gt: resetAt } }) })
                .sort({ endedAt: 1, _id: 1 }).select('players ratings winner').lean();
            const next = replay(matches, player, POOLS[pool].startRating);
            // Có trận nào vừa được cộng chen ngang thì điều kiện này trượt và làm lại từ đầu
            const { matchedCount } = await Rating.updateOne({ _id: current._id, rating, games, lastMatch: lastMatch ?? null }, { $set: next });
            if (matchedCount) return { before: rating, after: next.rating };
        }
        await new Promise((resolve) => { setTimeout(resolve, 100); });
    }
    throw new AppError(409, 'CONFLICT', 'Người này vừa đánh xong một trận. Hãy thử lại sau ít giây.');
};
