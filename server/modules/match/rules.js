import { AppError } from '../../shared/errors.js';
import { reducer } from './caro.js';
import chess from './chess.js';
import tank from './tank.js';

/** Caro: mỗi nước phải đi trong khoảng này. */
export const TURN_MS = 30_000;

const caro = {
    start: (pool, now) => ({ turnEndsAt: now + TURN_MS }),
    play(game, seat, cell, now) {
        const size = Number(game.pool.split(':')[1]);
        const before = { config: { size }, moves: game.moves, result: null };
        const after = Number.isInteger(cell) && cell < size * size ? reducer(before, { type: 'play', cell, turn: game.moves.length }) : before;
        if (after === before) throw new AppError(409, 'MOVE_INVALID', 'Không đánh được vào ô này');
        game.moves = after.moves;
        game.turnEndsAt = now + TURN_MS;
        return after.result && { winner: after.result.winner === null ? null : after.result.winner - 1, reason: after.result.reason };
    },
    timeoutWinner: (game, seat) => 1 - seat,
};

/**
 * Luật riêng của từng game, chọn theo phần đầu của tên hàng đợi. `seat` là 0 (đi trước) hoặc 1.
 *   start(pool, now)             phần trạng thái riêng khi mở bàn, phải có turnEndsAt
 *   play(game, seat, move, now)  sửa thẳng vào ván; trả { winner, reason } nếu ván xong, ném MOVE_INVALID nếu sai luật
 *   timeoutWinner(game, seat)    ai thắng khi `seat` hết giờ, null là hòa
 *   stop?(game, now)             chốt đồng hồ khi ván dừng
 *   leaveMs?                     mất kết nối quá chừng này thì thua
 *   isAborted?(game, reason, now)  bỏ trận kiểu này thì chỉ hủy, không tính điểm. Mặc định: chưa đủ hai nước
 * Riêng game chạy thời gian thực (sân nằm trong bộ nhớ):
 *   open(game), close(game)      mở và dọn sân
 *   scoresOf(game)               tỉ số lúc này
 *   isLost(game, now)            sân đã mất, ví dụ vì server khởi động lại
 */
const RULES = { caro, chess, 'tank-battle': tank };
export const rulesOf = (pool) => RULES[pool.split(':')[0]];
