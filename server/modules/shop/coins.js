import User from '../../models/user.js';
import Socs from '../../services/socketService.js';

export const REWARDS = Object.freeze({ win: 10, draw: 5, lose: 3 });
/** Mỗi ngày kiếm tối đa ngần này, để chơi thật vẫn hơn là mở ván liên tục cho có. */
export const DAILY_LIMIT = 200;
/** Thua nhanh hơn mức này thì coi như bỏ ván, không có xu. */
const MIN_PLAY_MS = 20_000;
const LONG_RUN_MS = 60_000;

/** Hai game này không có thắng thua, chỉ có chơi tốt hay chưa. */
const PLAYED_WELL = {
    snake: ({ timeMs }) => timeMs >= LONG_RUN_MS,
    fastfinger: ({ wpm, accuracy }) => wpm >= 20 && accuracy >= 80,
};
const isGivenUp = (game, { timeMs, guesses }) => (game === 'wordle' ? guesses < 6 : timeMs < MIN_PLAY_MS);

/** Số xu của một ván chơi đơn. */
export const rewardOf = ({ board, status, stats }) => {
    const [game] = board.split(':');
    const isWin = PLAYED_WELL[game] ? PLAYED_WELL[game](stats) : status === 'win';
    if (isWin) return REWARDS.win;
    return isGivenUp(game, stats) ? 0 : REWARDS.lose;
};

export const WALLET_FIELDS = 'coins earned frames frame';

/** Ngày theo giờ Việt Nam, dạng 2026-12-31. */
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

export const walletOf = ({ coins, earned, frames, frame }) => ({
    coins: coins ?? 0,
    earnedToday: earned?.day === today() ? earned.coins : 0,
    frames: frames ?? [],
    frame: frame ?? null,
});

/** Báo cho mọi thiết bị đang mở. `gained` là số xu vừa được cộng, để hiện lên màn hình. */
export const pushWallet = (user, extra) => Socs.emitToUser(String(user._id), 'wallet:changed', { ...walletOf(user), ...extra });

/**
 * Cộng xu sau một ván. Nơi gọi phải bảo đảm mỗi ván chỉ gọi một lần. Mức trần tính ngay trong lệnh ghi nên hai ván xong
 * cùng lúc không vượt được. Lỗi ở đây không được làm hỏng việc ghi kết quả, nên chỉ ghi lại.
 */
export const award = async (player, amount) => {
    if (!amount) return;
    const day = today();
    try {
        const gain = { $max: [0, { $min: [amount, { $subtract: [DAILY_LIMIT, '$earned.coins'] }] }] };
        const before = await User.findOneAndUpdate({ _id: player }, [
            // Sang ngày mới thì đếm lại từ 0
            { $set: { earned: { day, coins: { $cond: [{ $eq: ['$earned.day', day] }, '$earned.coins', 0] } } } },
            { $set: { coins: { $add: [{ $ifNull: ['$coins', 0] }, gain] }, 'earned.coins': { $add: ['$earned.coins', gain] } } },
        ], { returnDocument: 'before' }).select(WALLET_FIELDS).lean();
        if (!before) return;
        const { coins, earnedToday } = walletOf(before);
        const gained = Math.max(0, Math.min(amount, DAILY_LIMIT - earnedToday));
        if (!gained) return;
        const total = earnedToday + gained;
        pushWallet({ ...before, coins: coins + gained, earned: { day, coins: total } }, { gained, isFull: total === DAILY_LIMIT });
    } catch (error) {
        console.error('[shop] Chưa cộng được xu:', error.message);
    }
};
