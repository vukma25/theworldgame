import { Chess } from 'chess.js';
import { AppError } from '../../shared/errors.js';
import { POOLS } from '../matchmaking/index.js';

/** Mỗi bên có chừng này để đi nước đầu tiên, sau đó đồng hồ mới chạy. */
export const FIRST_MOVE_MS = 30_000;

/** Hai thế cờ là một khi giống nhau về quân, lượt đi, quyền nhập thành và quyền bắt tốt qua đường. */
const positionOf = (fen) => fen.split(' ').slice(0, 4).join(' ');
const isClockRunning = ({ moves }) => moves.length >= 2;

const resultOf = (chess, seat, repeats) => {
    if (chess.isCheckmate()) return { winner: seat, reason: 'checkmate' };
    if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
    if (chess.isInsufficientMaterial()) return { winner: null, reason: 'material' };
    if (repeats >= 3) return { winner: null, reason: 'repetition' };
    if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty' };
    return null;
};

/** Trừ thời gian đã nghĩ. Số dư được phép âm một chút, nên phần bù trễ mạng chỉ dùng được một lần cho cả ván. */
const spend = (game, seat, now) => {
    if (isClockRunning(game)) game.left[seat] -= now - game.turnStartedAt;
};

/**
 * Luật cờ vua. Ván giữ `fen` và `seen` (số lần gặp mỗi thế cờ kể từ nước không quay lại được gần nhất),
 * nên kiểm tra một nước không phải đi lại cả ván.
 */
export default {
    /** Mất kết nối quá lâu thì thua, nếu không đối thủ phải ngồi chờ hết đồng hồ. */
    leaveMs: 60_000,

    start(pool, now) {
        const { fen, ms } = { fen: new Chess().fen(), ms: POOLS[pool].minutes * 60_000 };
        return { fen, seen: { [positionOf(fen)]: 1 }, left: [ms, ms], turnStartedAt: now, turnEndsAt: now + FIRST_MOVE_MS };
    },

    /** move: "e2e4", phong cấp thì thêm chữ quân "e7e8q". */
    play(game, seat, move, now) {
        const chess = new Chess(game.fen);
        let played;
        try {
            const [from, to, promotion] = [move.slice(0, 2), move.slice(2, 4), move[4]];
            played = chess.move({ from, to, promotion });
        } catch {
            throw new AppError(409, 'MOVE_INVALID', 'Nước đi không hợp lệ');
        }
        spend(game, seat, now);
        game.moves.push(played.lan);
        game.fen = played.after;
        // Đi tốt hoặc ăn quân thì không thế cờ cũ nào lặp lại được nữa
        if (game.fen.split(' ')[4] === '0') game.seen = {};
        const position = positionOf(game.fen);
        game.seen[position] = (game.seen[position] ?? 0) + 1;
        game.turnStartedAt = now;
        game.turnEndsAt = now + (isClockRunning(game) ? game.left[1 - seat] : FIRST_MOVE_MS);
        return resultOf(chess, seat, game.seen[position]);
    },

    /** Đối thủ chỉ còn vua thì không thể thắng dù mình hết giờ. */
    timeoutWinner({ fen }, seat) {
        const pieces = seat === 0 ? /[pnbrq]/ : /[PNBRQ]/;
        return pieces.test(fen.split(' ')[0]) ? 1 - seat : null;
    },

    /** Ván dừng ngoài lúc đi quân (hết giờ, đầu hàng, ...): chốt đồng hồ của bên đang nghĩ. */
    stop(game, now) {
        spend(game, game.moves.length % 2, now);
        game.left = game.left.map((ms) => Math.max(ms, 0));
    },
};
