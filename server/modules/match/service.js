import Match from '../../models/match.js';
import Rating from '../../models/rating.js';
import User from '../../models/user.js';
import Socs from '../../services/socketService.js';
import { AppError } from '../../shared/errors.js';
import { resumeOrCreate, updateGame } from '../../shared/liveGame.js';
import { redisClient } from '../../shared/redisScript.js';
import { POOLS, endMatch, getMatch, getState } from '../matchmaking/index.js';
import { REWARDS, award } from '../shop/coins.js';
import { onArenaEnd } from '../tank/index.js';
import { rulesOf } from './rules.js';

/** Bù độ trễ mạng: nước gửi sát giờ vẫn được nhận. */
export const GRACE_MS = 1000;
/** Chưa đủ ngần này nước thì bỏ ván giữa chừng chỉ là hủy, không ai được hay mất điểm. */
const MIN_RATED_MOVES = 2;
/** Bị từ chối hòa thì phải qua thêm ngần này nước mới được xin tiếp. */
const DRAW_COOLDOWN = 10;
const GAME_TTL_SEC = 3 * 60 * 60;
const FINISHED_TTL_SEC = 10 * 60;
const DEADLINES = 'match:deadlines';

/** Số trận đang diễn ra. */
export const countPlaying = () => redisClient().zCard(DEADLINES);

const keyOf = (matchId) => `match:game:${matchId}`;
const seatOf = (players, userId) => players.findIndex(({ _id }) => String(_id) === String(userId));
const notFound = () => new AppError(404, 'MATCH_NOT_FOUND', 'Không tìm thấy trận đấu này');
/** Lúc người ở `seat` bị xử thua vì mất kết nối, Infinity nếu họ đang có mặt. */
const leaveEndsAt = ({ pool, leftAt }, seat) => (leftAt[seat] === null ? Infinity : leftAt[seat] + rulesOf(pool).leaveMs);

const schedule = (game) => redisClient().zAdd(DEADLINES, {
    score: Math.min(game.turnEndsAt, leaveEndsAt(game, 0), leaveEndsAt(game, 1)), value: game.id,
});

/** Mở bàn cho trận vừa đủ người. Bàn có rồi thì trả về đúng bàn đó, nên gọi lại lúc nào cũng được. */
const openGame = async (matchId) => {
    const match = await getMatch(matchId);
    if (match?.status !== 'playing') return null;
    const ids = [match.first, match.second];
    const users = await User.find({ _id: { $in: ids } }).select('username avatar frame').lean();
    const players = ids.map((id) => {
        const user = users.find(({ _id }) => String(_id) === id);
        return { _id: id, username: user?.username ?? '', avatar: user?.avatar ?? '', frame: user?.frame ?? null, rating: Number(match[`${id}:rating`]) };
    });
    const now = Date.now();
    const rules = rulesOf(match.pool);
    const fresh = {
        id: matchId, pool: match.pool, players, moves: [], drawOffer: null, offeredAt: [null, null], leftAt: [null, null],
        startedAt: now, version: 0, result: null, ...rules.start(match.pool, now),
    };
    const game = await resumeOrCreate(keyOf(matchId), GAME_TTL_SEC, (current) => (current ? null : fresh));
    if (game === fresh) rules.open?.(game);
    if (!game.result) await schedule(game);
    return game;
};

// --- Kết quả và điểm ---

const outcomeOf = (winner, seat) => {
    if (winner === null) return 'draw';
    return winner === seat ? 'win' : 'lose';
};

/** Cộng trừ điểm của một bên. Mỗi trận chỉ được tính một lần dù gọi lại bao nhiêu lần. */
const applyPoints = async ({ id, pool, players, result }, seat) => {
    const { points, startRating } = POOLS[pool];
    const player = players[seat]._id;
    const outcome = outcomeOf(result.winner, seat);
    // Lấy điểm lúc vào trận của cả hai, vì điểm trong database của đối thủ có thể vừa được cộng xong.
    // Lần gọi lại có thể đọc `games` đã tăng, nhưng khi đó lệnh ghi bên dưới không còn tác dụng
    const change = points({
        score: { win: 1, draw: 0.5, lose: 0 }[outcome],
        mine: players[seat].rating,
        theirs: players[1 - seat].rating,
        games: (await Rating.findOne({ player, pool }).select('games').lean())?.games ?? 0,
    });
    const count = (field, isHit) => ({ $add: [{ $ifNull: [`$${field}`, 0] }, isHit ? 1 : 0] });
    try {
        await Rating.updateOne({ player, pool, lastMatch: { $ne: id } }, [
            { $set: { lastRating: { $ifNull: ['$rating', startRating] } } },
            {
                $set: {
                    rating: { $max: [0, { $add: ['$lastRating', change] }] },
                    games: count('games', true),
                    wins: count('wins', outcome === 'win'),
                    losses: count('losses', outcome === 'lose'),
                    draws: count('draws', outcome === 'draw'),
                    lastMatch: id,
                    ratedAt: new Date(result.endedAt),
                },
            },
            { $set: { peak: { $max: ['$peak', '$lastRating', '$rating'] } } },
        ], { upsert: true });
    } catch (error) {
        // Đã tính rồi nên điều kiện lastMatch không khớp, upsert vướng index unique
        if (error.code !== 11000) throw error;
    }
    const { lastRating, rating } = await Rating.findOne({ player, pool }).lean();
    return { before: lastRating, after: rating };
};

/**
 * Ghi điểm và lịch sử rồi trả tự do cho hai người. Mọi bước đều lặp lại được: server sập giữa chừng thì trận vẫn
 * còn trong DEADLINES, referee sẽ làm lại từ đầu mà không cộng điểm hai lần.
 */
const settle = async (game) => {
    const { id, pool, players, moves, left, scores, startedAt, result: { winner, reason, endedAt } } = game;
    if (reason !== 'aborted' && !await Match.exists({ _id: id })) {
        const ratings = await Promise.all(players.map((_, seat) => applyPoints(game, seat)));
        const { upsertedCount } = await Match.updateOne({ _id: id }, {
            $setOnInsert: { pool, players: players.map(({ _id }) => _id), ratings, winner, reason, moves, left, scores, startedAt, endedAt },
        }, { upsert: true });
        // Referee có thể làm lại cùng trận này, chỉ lần ghi đầu tiên mới có xu
        if (upsertedCount) await Promise.all(players.map(({ _id }, seat) => award(_id, REWARDS[outcomeOf(winner, seat)])));
    }
    rulesOf(pool).close?.(game);
    await endMatch(id);
    await redisClient().expire(keyOf(id), FINISHED_TTL_SEC);
    await redisClient().zRem(DEADLINES, id);
};

// --- Gửi cho client ---

/** Client chỉ nhận bản có version lớn hơn bản đang giữ. Bản đã tính điểm là bản cuối cùng. */
const FINAL_VERSION = 1_000_000;

const snapshotOf = (game) => {
    const { id, pool, players, moves, drawOffer, startedAt, turnStartedAt, turnEndsAt, left, scores, version, result } = game;
    const leaveEnds = [0, 1].map((seat) => (Number.isFinite(leaveEndsAt(game, seat)) ? leaveEndsAt(game, seat) : null));
    return { matchId: id, pool, players, moves, drawOffer, startedAt, turnStartedAt, turnEndsAt, left, scores, leaveEnds, version, result, now: Date.now() };
};

const recordToSnapshot = ({ _id, pool, players, ratings, winner, reason, moves, left, scores, startedAt, endedAt }) => ({
    matchId: _id,
    pool,
    // Tài khoản đã xóa thì populate trả null
    players: players.map((player, seat) => ({ _id: player?._id ?? null, username: player?.username ?? '', avatar: player?.avatar ?? '', frame: player?.frame ?? null, rating: ratings[seat].before })),
    moves,
    drawOffer: null,
    startedAt: startedAt.getTime(),
    turnEndsAt: null,
    left,
    scores,
    leaveEnds: [null, null],
    version: FINAL_VERSION,
    result: { winner, reason, endedAt: endedAt.getTime(), ratings },
    now: Date.now(),
});

const findRecord = (matchId) => Match.findById(matchId).populate('players', 'username avatar frame').lean();

const snapshot = async (game) => {
    const record = game.result && await findRecord(game.id);
    return record ? recordToSnapshot(record) : snapshotOf(game);
};

const broadcast = async (game) => {
    const state = await snapshot(game);
    game.players.forEach(({ _id }) => Socs.emitToUser(_id, 'game:state', state));
};

const publish = async (game) => {
    if (game.result) {
        // Lỗi ở đây thì referee sẽ làm lại, hai người vẫn phải biết ván đã xong
        await settle(game).catch((error) => console.error('[match] Chưa ghi được kết quả, sẽ thử lại:', error.message));
    } else {
        await schedule(game);
    }
    await broadcast(game);
};

// --- Hành động của người chơi ---

const finish = (game, winner, reason, now) => {
    const rules = rulesOf(game.pool);
    const isAborted = rules.isAborted
        ? rules.isAborted(game, reason, now)
        : game.moves.length < MIN_RATED_MOVES && ['resign', 'timeout', 'left'].includes(reason);
    game.result = { winner: isAborted ? null : winner, reason: isAborted ? 'aborted' : reason, endedAt: now };
    game.drawOffer = null;
    // Trận vừa xong trên sân đã tự ghi tỉ số rồi
    game.scores ??= rules.scoresOf?.(game);
    rules.stop?.(game, now);
};

/** Ghi kết quả của trận chạy thời gian thực. */
const conclude = async ({ id, winner, reason, scores }) => {
    const { game } = await updateGame(keyOf(id), id, (state) => {
        state.scores = scores;
        finish(state, winner, reason, Date.now());
        state.version += 1;
    });
    await publish(game);
};
onArenaEnd(conclude);

const expireTurn = (game, now) => {
    if (now < game.turnEndsAt + GRACE_MS) return false;
    finish(game, rulesOf(game.pool).timeoutWinner(game, game.moves.length % 2), 'timeout', now);
    return true;
};

/** `isHere`: hai người có đang kết nối không. Tin ngắt và nối lại sát nhau có thể tới ngược thứ tự, nên phải hỏi lại. */
const expireLeaver = (game, now, isHere) => {
    let isChanged = false;
    [0, 1].forEach((seat) => {
        if (game.result || now < leaveEndsAt(game, seat) + GRACE_MS) return;
        isChanged = true;
        if (isHere[seat]) game.leftAt[seat] = null;
        else finish(game, 1 - seat, 'left', now);
    });
    return isChanged;
};

const act = async (userId, matchId, change) => {
    const now = Date.now();
    const { game } = await updateGame(keyOf(matchId), matchId, (state) => {
        const seat = seatOf(state.players, userId);
        if (seat < 0) throw notFound();
        state.leftAt[seat] = null;
        if (!expireTurn(state, now)) change(state, seat, now);
        state.version += 1;
    });
    if (seatOf(game.players, userId) < 0) throw notFound();
    await publish(game);
};

export const playMove = (userId, matchId, { move, turn }) => act(userId, matchId, (game, seat, now) => {
    if (game.moves.length % 2 !== seat || turn !== game.moves.length) throw new AppError(409, 'NOT_YOUR_TURN', 'Chưa tới lượt bạn');
    const result = rulesOf(game.pool).play(game, seat, move, now);
    // Đánh tiếp nghĩa là không nhận lời xin hòa
    if (game.drawOffer === 1 - seat) game.drawOffer = null;
    if (result) finish(game, result.winner, result.reason, now);
});

export const resign = (userId, matchId) => act(userId, matchId, (game, seat, now) => finish(game, 1 - seat, 'resign', now));

export const offerDraw = (userId, matchId) => act(userId, matchId, (game, seat, now) => {
    if (game.drawOffer === 1 - seat) return finish(game, null, 'agreed', now);
    const last = game.offeredAt[seat];
    if (game.moves.length < MIN_RATED_MOVES || (last !== null && game.moves.length - last < DRAW_COOLDOWN)) {
        throw new AppError(409, 'DRAW_TOO_SOON', 'Chưa thể xin hòa lúc này');
    }
    game.drawOffer = seat;
    game.offeredAt[seat] = game.moves.length;
});

export const declineDraw = (userId, matchId) => act(userId, matchId, (game, seat) => {
    if (game.drawOffer === 1 - seat) game.drawOffer = null;
});

/** Ghi lại việc một người mất hoặc có lại kết nối, chỉ với game có giới hạn thời gian vắng mặt. */
const setPresence = async (userId, isHere) => {
    const { status, matchId, pool } = await getState(userId);
    if (status !== 'playing' || !rulesOf(pool).leaveMs) return;
    let isChanged = false;
    try {
        const { game } = await updateGame(keyOf(matchId), matchId, (state) => {
            const seat = seatOf(state.players, userId);
            isChanged = (state.leftAt[seat] === null) !== isHere;
            if (!isChanged) return;
            state.leftAt[seat] = isHere ? null : Date.now();
            state.version += 1;
        });
        if (isChanged && !game.result) await publish(game);
    } catch (error) {
        // Bàn chưa kịp mở thì cũng chưa có gì để ghi
        if (error.code !== 'GAME_NOT_FOUND') throw error;
    }
};
export const comeBack = (userId) => setPresence(userId, true);
/** Còn tab khác đang mở thì chưa phải là rời đi. */
export const goAway = async (userId) => { if (!await Socs.isConnected(userId)) await setPresence(userId, false); };

/** Mở bàn khi đủ hai người, gọi từ module ghép trận. */
export const startGame = async (matchId) => {
    const game = await openGame(matchId);
    if (game) await broadcast(game);
};

/** Gửi lại toàn bộ ván cho người vừa vào hoặc vừa có mạng lại, kể cả khi ván đã xong lúc họ vắng mặt. */
export const syncGame = async (userId, matchId) => {
    const raw = await redisClient().get(keyOf(matchId));
    const game = raw ? JSON.parse(raw) : await openGame(matchId);
    const record = !game && await findRecord(matchId);
    const state = game ? await snapshot(game) : record && recordToSnapshot(record);
    if (!state || seatOf(state.players, userId) < 0) throw notFound();
    // Server vừa khởi động lại nên sân đã mất: hủy ngay để hai người không phải ngồi đợi
    if (game && !game.result && rulesOf(game.pool).isLost?.(game, Date.now())) {
        await conclude({ id: matchId, winner: null, reason: 'timeout' });
        return;
    }
    Socs.emitToUser(String(userId), 'game:state', state);
};

/** Trọng tài: xử thua người hết giờ hoặc bỏ đi, và làm nốt các ván đã xong mà chưa ghi được kết quả. */
export const runReferee = async (now = Date.now()) => {
    const due = await redisClient().zRangeByScore(DEADLINES, '-inf', now - GRACE_MS);
    for (const matchId of due) {
        try {
            const match = await getMatch(matchId);
            const isHere = await Promise.all([match?.first, match?.second].map((id) => Socs.isConnected(id)));
            const { game } = await updateGame(keyOf(matchId), matchId, (state) => {
                if (expireTurn(state, now) || expireLeaver(state, now, isHere)) state.version += 1;
            });
            // Chưa hết giờ là do server sập trước khi kịp dời hạn chót
            if (game.result) await settle(game);
            else await schedule(game);
            await broadcast(game);
        } catch (error) {
            if (error.code === 'GAME_NOT_FOUND') await redisClient().zRem(DEADLINES, matchId);
            // Một ván lỗi không được chặn các ván khác, nhịp sau thử lại
            else console.error('[match]', matchId, error.message);
        }
    }
};
