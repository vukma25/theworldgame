/**
 * Các hàng đợi, tên là "<game>:<thể thức>". Ít người chơi mà chia nhiều hàng đợi thì ai cũng phải chờ.
 *   startRating  điểm của người chưa chơi ván nào
 *   window       mức chênh điểm chấp nhận được: bắt đầu ở `base`, mỗi giây chờ nới thêm `perSec`, không quá `max`
 *   minutes      cờ vua: tổng thời gian của mỗi bên
 *   points       điểm được cộng sau một ván, nhận { score: 1 thắng | 0.5 hòa | 0 thua, mine, theirs, games }.
 *                Điểm không xuống dưới 0
 */
const elo = ({ score, mine, theirs, games }) => {
    const expected = 1 / (1 + 10 ** ((theirs - mine) / 400));
    // 30 ván đầu điểm đổi nhanh hơn để sớm về đúng trình độ
    return Math.round((games < 30 ? 40 : 20) * (score - expected));
};
const CHESS = { startRating: 1200, window: { base: 150, perSec: 25, max: 600 }, points: elo };
const WIN_OR_LOSE_10 = ({ score }) => (score - 0.5) * 20;
export const POOLS = Object.freeze({
    'chess:blitz': { ...CHESS, minutes: 3 },
    'chess:rapid': { ...CHESS, minutes: 10 },
    'caro:15': { startRating: 100, window: { base: 50, perSec: 10, max: 300 }, points: WIN_OR_LOSE_10 },
    'tank-battle:duel': { startRating: 100, window: { base: 50, perSec: 10, max: 300 }, points: WIN_OR_LOSE_10 },
});
export const POOL_NAMES = Object.keys(POOLS);

/** Chờ quá mức này thì chịu gặp lại đối thủ của trận vừa rồi. */
export const REMATCH_AFTER_MS = 20_000;
/** Ghép xong mà một bên không vào trong khoảng này thì hủy trận. */
export const READY_MS = 10_000;
/** Vé chờ tự hết hạn nếu server giữ nó không gia hạn nữa, ví dụ khi server sập. */
export const TICKET_TTL_SEC = 30;
/** Rớt mạng thì giữ chỗ trong hàng đợi thêm chừng này. */
export const OFFLINE_TTL_SEC = 5;
