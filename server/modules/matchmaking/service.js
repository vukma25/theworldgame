import { randomInt } from 'crypto';
import Rating from '../../models/rating.js';
import User from '../../models/user.js';
import Socs from '../../services/socketService.js';
import { randomToken } from '../../shared/crypto.js';
import { assertOpen } from '../site/index.js';
import { AppError } from '../../shared/errors.js';
import { redisClient, runScript } from '../../shared/redisScript.js';
import { OFFLINE_TTL_SEC, POOLS, POOL_NAMES, READY_MS, REMATCH_AFTER_MS, TICKET_TTL_SEC } from './pools.js';
import { END_MATCH, JOIN, LEAVE_QUEUE, PAIR, PAUSE, READY, RESUME, SWEEP } from './scripts.js';

const run = (script, ...args) => runScript(script, [], args);

const ratingIn = async (player, pool) => (await Rating.findOne({ player, pool }).select('rating').lean())?.rating ?? POOLS[pool].startRating;

/**
 * Trạng thái đầy đủ của một người. Client chỉ việc hiện đúng những gì nhận được, nên tab nào,
 * kết nối lại lúc nào cũng thấy như nhau. `now` để client bù lệch đồng hồ khi đếm giờ.
 */
export const getState = async (userId) => {
    const id = String(userId);
    const redis = redisClient();
    const [ticket, matchId] = await Promise.all([redis.hGetAll(`mm:ticket:${id}`), redis.get(`mm:player:${id}`)]);
    const now = Date.now();
    if (ticket.pool) return { status: 'searching', pool: ticket.pool, rating: Number(ticket.rating), joinedAt: Number(ticket.joinedAt), now };

    const match = matchId ? await redis.hGetAll(`mm:match:${matchId}`) : {};
    if (!match.pool) return { status: 'idle', now };
    const rivalId = match.first === id ? match.second : match.first;
    const rival = await User.findById(rivalId).select('username avatar frame').lean();
    return {
        status: match.status === 'playing' ? 'playing' : 'matched',
        matchId,
        pool: match.pool,
        isFirst: match.first === id,
        rating: Number(match[`${id}:rating`]),
        opponent: { _id: rivalId, username: rival?.username ?? '', avatar: rival?.avatar ?? '', frame: rival?.frame ?? null, rating: Number(match[`${rivalId}:rating`]) },
        deadline: Number(match.deadline),
        now,
    };
};

/** Gửi trạng thái mới tới mọi thiết bị của một người. `notice` cho biết vì sao trận bị hủy. */
const push = async (userId, notice) => Socs.emitToUser(String(userId), 'match:state', { ...await getState(userId), ...(notice && { notice }) });

const pairsOf = (list) => Array.from({ length: list.length / 2 }, (_, i) => list.slice(i * 2, i * 2 + 2));

const matchPool = async (pool, now) => {
    const { base, perSec, max } = POOLS[pool].window;
    const paired = await run(
        PAIR, pool, now, READY_MS, base, perSec, max, REMATCH_AFTER_MS, `${randomToken(12)}.`, randomInt(2),
    );
    await Promise.all(paired.map((id) => push(id)));
};

export const joinQueue = async (userId, pool, now = Date.now()) => {
    await assertOpen(pool.split(':')[0]);
    const [rating, user] = await Promise.all([ratingIn(userId, pool), User.findById(userId).select('blackList').lean()]);
    const isIn = await run(JOIN, userId, pool, rating, now, (user?.blackList ?? []).join(','), TICKET_TTL_SEC);
    await push(userId);
    if (!isIn) throw new AppError(409, 'IN_MATCH', 'Bạn đang ở trong một trận khác');
    await matchPool(pool, now);
};

export const leaveQueue = async (userId) => {
    const affected = await run(LEAVE_QUEUE, userId, TICKET_TTL_SEC);
    const others = pairsOf(affected).filter(([id]) => id !== String(userId));
    await Promise.all([push(userId), ...others.map(([id]) => push(id, 'opponent-left'))]);
};

/** Trận trong lúc ghép và chơi: { pool, status, first, second, ... }, không còn thì trả null. */
export const getMatch = async (matchId) => {
    const match = await redisClient().hGetAll(`mm:match:${matchId}`);
    return match.pool ? match : null;
};

/** Module chơi trận đăng ký ở đây để mở bàn khi đủ hai người. */
let startGame = async () => {};
export const onMatchStart = (listener) => { startGame = listener; };

export const markReady = async (userId, matchId) => {
    const result = await run(READY, userId, matchId);
    if (result < 0) throw new AppError(404, 'MATCH_NOT_FOUND', 'Trận này đã bị hủy');
    if (result === 0) return;
    // Mở bàn lỗi thì client hỏi lại là bàn được mở, nên không để lỗi đó chặn việc vào trận
    await startGame(matchId).catch((error) => console.error('[matchmaking] Không mở được bàn:', error.message));
    const match = await getMatch(matchId);
    if (match) await Promise.all([match.first, match.second].map((id) => push(id)));
};

/** Trận đã chơi xong: cả hai được tìm trận mới. Gọi lại nhiều lần cũng không sao. */
export const endMatch = async (matchId) => {
    const affected = await run(END_MATCH, matchId);
    await Promise.all(pairsOf(affected).map(([id]) => push(id)));
};

export const resume = (userId) => run(RESUME, userId, TICKET_TTL_SEC);
export const pause = (userId) => run(PAUSE, userId, OFFLINE_TTL_SEC);

/** Một nhịp: hủy trận quá hạn rồi ghép tiếp, vì người vừa về hàng đợi có thể được ghép ngay. */
export const runMatchmaker = async (now = Date.now()) => {
    const closed = await run(SWEEP, now, TICKET_TTL_SEC);
    await Promise.all(pairsOf(closed).map(([id, status]) => push(id, status === 'searching' ? 'opponent-absent' : 'not-ready')));
    for (const pool of POOL_NAMES) await matchPool(pool, now);
};

const waitingIn = async (pools) => (await Promise.all(pools.map((pool) => redisClient().zRange(`mm:queue:${pool}`, 0, -1)))).flat();

/** Game vừa tạm đóng: cho mọi người đang chờ ghép ra khỏi hàng đợi. Trận đang đánh vẫn tiếp tục. */
export const clearQueues = async (game) => {
    for (const id of await waitingIn(POOL_NAMES.filter((pool) => pool.startsWith(`${game}:`)))) await leaveQueue(id);
};

/** Gia hạn vé cho những người còn kết nối với server này. */
export const keepTickets = async (isConnected) => {
    const redis = redisClient();
    const waiting = await waitingIn(POOL_NAMES);
    await Promise.all(waiting.filter(isConnected).map((id) => redis.expire(`mm:ticket:${id}`, TICKET_TTL_SEC)));
};
