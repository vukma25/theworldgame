import Match from '../../models/match.js';
import Rating from '../../models/rating.js';
import { VALID } from '../../shared/voidedField.js';
import { POOLS } from '../matchmaking/index.js';

const TREND_LENGTH = 30;
const RECENT_LENGTH = 8;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const seatOf = (players, playerId) => players.findIndex((player) => String(player?._id ?? player) === String(playerId));

/** Điểm hiện tại, tỉ lệ thắng, đường điểm và các ván gần đây của một người ở một hàng đợi. */
export const getSummary = async (player, pool) => {
    const total = await Rating.findOne({ player, pool }).lean();
    const filter = { players: player, pool, ...VALID };
    const since = total?.resetAt ?? new Date(0);
    const [trend, week, recent] = await Promise.all([
        Match.find({ ...filter, endedAt: { $gt: since } }).sort({ endedAt: -1 }).limit(TREND_LENGTH).select('players ratings').lean(),
        Match.find({ ...filter, endedAt: { $gt: new Date(Math.max(since, Date.now() - WEEK_MS)) } }).select('players ratings').lean(),
        Match.find(filter).sort({ endedAt: -1 }).limit(RECENT_LENGTH).populate('players', 'username avatar frame').lean(),
    ]);
    const mine = ({ players, ratings }) => ratings[seatOf(players, player)];
    const { startRating } = POOLS[pool];
    const rating = total?.rating ?? startRating;
    // Đi lùi từ điểm hiện tại, vì điểm ghi trong từng trận không còn đúng sau khi có trận ở giữa bị hủy
    const points = trend.map(mine).reduce((line, { before, after }) => [Math.max(0, line[0] - after + before), ...line], [rating]);
    return {
        rating,
        peak: total?.peak ?? startRating,
        games: total?.games ?? 0,
        wins: total?.wins ?? 0,
        losses: total?.losses ?? 0,
        draws: total?.draws ?? 0,
        weekChange: week.map(mine).reduce((sum, { before, after }) => sum + after - before, 0),
        trend: trend.length ? points : [],
        recent: recent.map((match) => {
            const seat = seatOf(match.players, player);
            const rival = match.players[1 - seat];
            return {
                matchId: match._id,
                seat,
                opponent: { username: rival?.username ?? '', avatar: rival?.avatar ?? '', frame: rival?.frame ?? null },
                winner: match.winner,
                reason: match.reason,
                change: match.ratings[seat].after - match.ratings[seat].before,
                moves: match.moves,
                scores: match.scores,
                endedAt: match.endedAt,
            };
        }),
    };
};
