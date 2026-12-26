import GameResult from '../../models/gameResult.js';
import Leaderboard from '../../models/leaderboard.js';
import Match from '../../models/match.js';
import Rating from '../../models/rating.js';
import { boardLabel, isRecordBoard, rebuildRecord } from '../leaderboard/index.js';
import { rebuildRating } from '../match/index.js';
import { POOLS } from '../matchmaking/index.js';
import { AppError } from '../../shared/errors.js';
import { VALID } from '../../shared/voidedField.js';
import { PAGE, can, rolesBelow } from './constants.js';
import { inform, run, targetOf, tellTarget } from './service.js';
import { loadUser } from './users.js';

const isRated = (board) => Object.hasOwn(POOLS, board);
const checkBoard = (board) => {
    if (!isRated(board) && !isRecordBoard(board)) throw new AppError(404, 'NOT_FOUND', 'Không có bảng xếp hạng này');
};
const wonBy = (player) => ({ $or: [{ 'players.0': player, winner: 0 }, { 'players.1': player, winner: 1 }] });

// --- Xem ---

/** Những bảng người này từng chơi, kèm kỷ lục hoặc điểm hiện tại. */
export const listBoards = async (viewer, id) => {
    const user = await loadUser(id);
    const count = (match) => [
        { $match: match },
        { $group: { _id: { $ifNull: ['$board', '$pool'] }, total: { $sum: 1 }, voided: { $sum: { $cond: [{ $ifNull: ['$voided', false] }, 1, 0] } } } },
    ];
    const [results, matches, records, ratings] = await Promise.all([
        GameResult.aggregate(count({ player: user._id, status: 'win' })),
        Match.aggregate(count({ players: user._id })),
        Leaderboard.find({ player: user._id }).select('board stats').lean(),
        Rating.find({ player: user._id }).select('pool rating peak games wins losses draws').lean(),
    ]);
    const outranks = rolesBelow(viewer.role).includes(user.role);
    return {
        user: { _id: user._id, username: user.username, avatar: user.avatar, role: user.role },
        boards: [...results, ...matches].filter(({ _id }) => isRated(_id) || isRecordBoard(_id)).map(({ _id: board, total, voided }) => ({
            board,
            label: boardLabel(board),
            isRated: isRated(board),
            total,
            voided,
            best: isRated(board) ? ratings.find(({ pool }) => pool === board) ?? null : records.find((row) => row.board === board)?.stats ?? null,
        })).sort((a, b) => a.label.localeCompare(b.label)),
        canVoid: outranks && can(viewer.role, 'void_result'),
        canReset: outranks && can(viewer.role, 'reset_rating'),
    };
};

const listWins = async (player, board, before) => {
    const filter = { player, board, status: 'win' };
    const [rows, record] = await Promise.all([
        GameResult.find({ ...filter, ...(before && { _id: { $lt: before } }) }).sort({ _id: -1 }).limit(PAGE + 1).populate('voided.by', 'username').lean(),
        Leaderboard.findOne({ player, board }).select('gameId').lean(),
    ]);
    const toRow = ({ _id, stats, playedAt, voided, gameId }) => ({ _id, stats, playedAt, voided: voided ?? null, isRecord: gameId === record?.gameId });
    // Kỷ lục là thứ cần xem trước nhất mà có thể nằm sâu trong lịch sử
    const best = !before && record && await GameResult.findOne({ gameId: record.gameId }).lean();
    return { record: best ? toRow(best) : null, results: rows.slice(0, PAGE).map(toRow), hasMore: rows.length > PAGE };
};

const listMatches = async (player, pool, before) => {
    const last = before && await Match.findById(before).select('endedAt').lean();
    const rows = await Match.find({ players: player, pool, ...(last && { endedAt: { $lt: last.endedAt } }) })
        .sort({ endedAt: -1 }).limit(PAGE + 1).populate('players', 'username').populate('voided.by', 'username').lean();
    return {
        record: null,
        hasMore: rows.length > PAGE,
        results: rows.slice(0, PAGE).map(({ _id, players, ratings, winner, reason, moves, startedAt, endedAt, voided }) => {
            // Tài khoản đã xóa thì populate trả null, khi đó chỗ còn lại là người đang xem
            const seat = players.findIndex((other) => other?._id.equals(player));
            const opponent = players[1 - seat];
            return {
                _id,
                opponent: opponent && { _id: opponent._id, username: opponent.username },
                outcome: winner === null ? 'draw' : winner === seat ? 'win' : 'lose',
                reason,
                change: ratings[seat].after - ratings[seat].before,
                moves: moves.length,
                seconds: Math.round((endedAt - startedAt) / 1000),
                playedAt: endedAt,
                voided: voided ?? null,
            };
        }),
    };
};

export const listResults = async (id, { board, before }) => {
    checkBoard(board);
    const { _id } = await loadUser(id);
    if (isRated(board)) return listMatches(_id, board, before);
    if (before && !/^[a-f\d]{24}$/.test(before)) throw new AppError(400, 'VALIDATION', 'Bộ lọc không hợp lệ');
    return listWins(_id, board, before);
};

// --- Hủy và khôi phục ---

/** Tính lại điểm của mọi người có mặt trong các trận vừa đổi, rồi báo cho đối thủ. */
const rebuildPlayers = async (playerIds, targetId, pool) => {
    let own = null;
    for (const id of playerIds) {
        const change = await rebuildRating(id, pool);
        if (String(id) === String(targetId)) own = change;
        else if (change && change.before !== change.after) {
            inform(id, `Điểm ${boardLabel(pool)} của bạn đổi từ ${change.before} thành ${change.after} vì ban quản trị xem lại kết quả một số trận.`);
        }
    }
    return own;
};

/** Đổi trạng thái các ván đơn hoặc trận khớp `filter`. Trả về số kết quả thật sự đổi. */
const setVoided = async (actor, target, board, filter, voided) => {
    const Model = isRated(board) ? Match : GameResult;
    const owner = isRated(board) ? { players: target._id, pool: board } : { player: target._id, board, status: 'win' };
    const query = { $and: [owner, filter] };
    if (isRated(board)) {
        // Người trong ban quản trị không được tự sửa trận của mình qua trang của đối thủ
        if (await Match.exists({ $and: [owner, filter, { players: actor.user._id }] })) {
            throw new AppError(403, 'FORBIDDEN', 'Bạn không thể xử lý trận có mình tham gia');
        }
    }
    const players = isRated(board) ? await Match.distinct('players', query) : [target._id];
    const { modifiedCount } = await Model.updateMany(
        { $and: [owner, filter, voided ? VALID : { voided: { $exists: true } }] },
        voided ? { $set: { voided } } : { $unset: { voided: '' } },
    );
    // Vẫn tính lại dù không đổi gì, để bấm lại là sửa được lần trước hỏng giữa chừng
    if (isRated(board)) await rebuildPlayers(players, target._id, board);
    else await rebuildRecord(board, target._id);
    return modifiedCount;
};

const checkIds = (board, ids) => {
    checkBoard(board);
    if (!isRated(board) && ids?.some((id) => !/^[a-f\d]{24}$/.test(id))) throw new AppError(400, 'VALIDATION', 'Mã kết quả không hợp lệ');
};
const nothingChanged = () => new AppError(409, 'CONFLICT', 'Không có kết quả nào thay đổi. Có thể người khác vừa xử lý.');

/** `ids` null nghĩa là mọi ván thắng trên bảng đó. */
export const voidResults = async (actor, id, { board, ids, reason }) => {
    const target = await targetOf(actor, id, 'void_result');
    checkIds(board, ids);
    const filter = ids ? { _id: { $in: ids } } : isRated(board) ? wonBy(target._id) : {};
    await run(actor, 'void_result', target, { reason, after: { board, ids } }, async () => {
        if (!await setVoided(actor, target, board, filter, { at: new Date(), by: actor.user._id, reason })) throw nothingChanged();
    });
    tellTarget(target, `${ids ? 'Một số kết quả' : 'Mọi ván thắng'} ${boardLabel(board)} của bạn đã bị hủy. Lý do: ${reason}`);
};

export const restoreResults = async (actor, id, { board, ids, reason }) => {
    const target = await targetOf(actor, id, 'void_result');
    checkIds(board, ids);
    await run(actor, 'restore_result', target, { reason, after: { board, ids } }, async () => {
        if (!await setVoided(actor, target, board, { _id: { $in: ids } }, null)) throw nothingChanged();
    });
    tellTarget(target, `Một số kết quả ${boardLabel(board)} của bạn đã được khôi phục.`);
};

/** Đưa điểm về mức khởi đầu. `refund`: hủy luôn các trận người này thắng để đối thủ được trả điểm. */
export const resetRating = async (actor, id, { board, refund, reason }) => {
    const target = await targetOf(actor, id, 'reset_rating');
    if (!isRated(board)) throw new AppError(400, 'VALIDATION', 'Bảng này không tính điểm');
    const current = await Rating.findOne({ player: target._id, pool: board }).lean();
    if (!current) throw new AppError(409, 'CONFLICT', 'Người này chưa có điểm ở đây');
    await run(actor, 'reset_rating', target, { reason, before: { rating: current.rating }, after: { board, refund } }, async () => {
        if (refund) await setVoided(actor, target, board, wonBy(target._id), { at: new Date(), by: actor.user._id, reason });
        await Rating.updateOne({ _id: current._id }, { $set: { resetAt: new Date() } });
        await rebuildRating(target._id, board);
    });
    tellTarget(target, `Điểm ${boardLabel(board)} của bạn đã được đặt lại về ${POOLS[board].startRating}. Lý do: ${reason}`);
};
