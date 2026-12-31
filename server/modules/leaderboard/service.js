import GameResult from '../../models/gameResult.js';
import Leaderboard from '../../models/leaderboard.js';
import Rating from '../../models/rating.js';
import User from '../../models/user.js';
import { VALID } from '../../shared/voidedField.js';
import { award, rewardOf } from '../shop/coins.js';
import { findBoard } from './boards.js';

const isDuplicate = (error) => error.code === 11000;

/** Chỉ ghi khi tốt hơn kỷ lục hiện có. Điều kiện nằm trong chính lệnh ghi nên hai ván xong cùng lúc không đè nhau. */
export const submitScore = async ({ board, player, stats, gameId, playedAt }) => {
    const { score, tiebreak } = findBoard(board).rank(stats);
    // Chưa có kỷ lục thì upsert tạo mới. Đã có mà không tốt hơn thì upsert vướng index unique.
    // Lần thử thứ hai dành cho trường hợp một ván khác vừa tạo bản ghi chen ngang.
    for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
            await Leaderboard.updateOne(
                { board, player, $or: [{ score: { $lt: score } }, { score, tiebreak: { $lt: tiebreak } }] },
                { $set: { score, tiebreak, stats, gameId, achievedAt: playedAt } },
                { upsert: true },
            );
            return;
        } catch (error) {
            if (!isDuplicate(error)) throw error;
        }
    }
};

/** Ghi một ván đã xong. Gọi lại với cùng gameId không tạo thêm gì. */
export const recordResult = async ({ board, player, status, stats, gameId, playedAt = new Date() }) => {
    if (!findBoard(board)?.rank) throw new Error(`Bảng xếp hạng không tồn tại: ${board}`);
    try {
        await GameResult.create({ board, player, status, stats, gameId, playedAt });
        // Chỉ lần ghi đầu tiên mới tới được đây
        await award(player, rewardOf({ board, status, stats }));
    } catch (error) {
        if (!isDuplicate(error)) throw error;
        // Tải lại màn hình kết quả sẽ ghi lại ván cũ, ván đã bị hủy thì không được lên bảng lần nữa
        if (!await GameResult.exists({ gameId, ...VALID })) return;
    }
    if (status === 'win') await submitScore({ board, player, stats, gameId, playedAt });
};

const bannedIds = () => User.find({ isBanned: true }).distinct('_id');

const rankOf = async ({ board, score, tiebreak, achievedAt }, banned) => 1 + await Leaderboard.countDocuments({
    board,
    player: { $nin: banned },
    $or: [{ score: { $gt: score } }, { score, tiebreak: { $gt: tiebreak } }, { score, tiebreak, achievedAt: { $lt: achievedAt } }],
});

const ratedStats = ({ rating, games, wins, losses = 0, draws = 0 }) => ({ rating, games, wins, losses, draws });

const getRatedPlace = async (pool, player) => {
    const [mine, banned] = await Promise.all([Rating.findOne({ pool, player }).lean(), bannedIds()]);
    if (!mine?.games) return null;
    const { rating, ratedAt } = mine;
    const ahead = await Rating.countDocuments({
        pool, games: { $gt: 0 }, player: { $nin: banned }, $or: [{ rating: { $gt: rating } }, { rating, ratedAt: { $lt: ratedAt } }],
    });
    return { rank: ahead + 1, stats: ratedStats(mine), achievedAt: ratedAt };
};

const getTopRated = async (pool, limit) => {
    // Vừa bị đặt lại điểm hoặc hủy hết trận thì coi như chưa chơi
    const filter = { pool, games: { $gt: 0 }, player: { $nin: await bannedIds() } };
    const [rows, total] = await Promise.all([
        Rating.find(filter).sort({ rating: -1, ratedAt: 1 }).limit(limit).populate('player', '_id username avatar frame').lean(),
        Rating.countDocuments(filter),
    ]);
    return {
        total,
        entries: rows.map((row, index) => ({ rank: index + 1, player: row.player, stats: ratedStats(row), achievedAt: row.ratedAt })).filter(({ player }) => player),
    };
};

export const getPersonalBest = async (board, player) => {
    if (findBoard(board).isRated) return getRatedPlace(board, player);
    const [best, banned] = await Promise.all([Leaderboard.findOne({ board, player }).lean(), bannedIds()]);
    if (!best) return null;
    return { rank: await rankOf(best, banned), stats: best.stats, achievedAt: best.achievedAt, gameId: best.gameId };
};

export const getTop = async (board, limit) => {
    if (findBoard(board).isRated) return getTopRated(board, limit);
    const filter = { board, player: { $nin: await bannedIds() } };
    const [entries, total] = await Promise.all([
        Leaderboard.find(filter).sort({ score: -1, tiebreak: -1, achievedAt: 1 }).limit(limit)
            .populate('player', '_id username avatar frame').lean(),
        Leaderboard.countDocuments(filter),
    ]);
    return {
        total,
        entries: entries
            .map(({ player, stats, achievedAt }, index) => ({ rank: index + 1, player, stats, achievedAt }))
            .filter(({ player }) => player),
    };
};

/** Ghi ván vừa xong rồi cho biết hạng và kỷ lục của người chơi sau ván đó. */
export const settleResult = async (row) => {
    await recordResult(row);
    const best = await getPersonalBest(row.board, row.player);
    return { rank: best?.rank ?? null, best: best?.stats ?? null, isRecord: best?.gameId === row.gameId };
};

/** Ván liền trước của người chơi trên cùng bảng, dùng cho game tính chuỗi thắng. */
export const getPreviousResult = ({ board, player, gameId, playedAt }) => GameResult
    .findOne({ board, player, ...VALID, gameId: { $ne: gameId }, playedAt: { $lte: playedAt } })
    .sort({ playedAt: -1 }).lean();

/** Số ván thắng, thua theo từng bảng của một game. */
export const getStatistics = async (player, game) => {
    const rows = await GameResult.aggregate([
        { $match: { player, ...VALID, board: { $regex: `^${game}:` } } },
        { $group: { _id: { board: '$board', status: '$status' }, count: { $sum: 1 } } },
    ]);
    const count = (board, status) => rows.find(({ _id }) => _id.board === board && _id.status === status)?.count ?? 0;
    return [...new Set(rows.map(({ _id }) => _id.board))].sort().map((board) => ({
        board, win: count(board, 'win'), lose: count(board, 'lose'), draw: count(board, 'draw'),
    }));
};
