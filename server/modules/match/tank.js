import { randomInt } from 'crypto';
import { AppError } from '../../shared/errors.js';
import { closeArena, hasArena, openArena, scoresIn } from '../tank/index.js';

/** Trận luôn tự kết thúc trước mốc này (4 phút đánh cộng các lần đếm ngược). Tới mốc mà chưa xong là sân đã mất. */
const MAX_MS = 8 * 60_000;
/** Bỏ trận ngay lúc đầu thì chỉ hủy, không tính điểm. */
const FREE_LEAVE_MS = 10_000;
const OPENING_MS = 5000;

/** Đấu xe tăng không theo lượt: trận diễn ra trong modules/tank, ở đây chỉ mở, đóng và ghi kết quả. */
export default {
    leaveMs: 15_000,
    start: (pool, now) => ({ seed: randomInt(2 ** 31), turnEndsAt: now + MAX_MS }),
    play() { throw new AppError(409, 'MOVE_INVALID', 'Trò này không đi theo lượt'); },
    timeoutWinner: () => null,
    isAborted: ({ startedAt }, reason, now) => reason === 'timeout' || (['resign', 'left'].includes(reason) && now - startedAt < FREE_LEAVE_MS),
    open: openArena,
    close: ({ id }) => closeArena(id),
    scoresOf: ({ id }) => scoresIn(id),
    isLost: ({ id, startedAt }, now) => !hasArena(id) && now - startedAt > OPENING_MS,
};
