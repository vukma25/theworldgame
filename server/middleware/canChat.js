import { AppError } from '../shared/errors.js';
import { formatTime } from '../shared/formatTime.js';

/** Dùng sau requireAuth ở mọi API mà người khác trong cuộc trò chuyện đọc được nội dung. */
export const canChat = (req, res, next) => {
    const { until, reason } = req.user.mute ?? {};
    if (until > new Date()) {
        throw new AppError(403, 'CHAT_MUTED', `Bạn bị cấm chat đến ${formatTime(until)}. Lý do: ${reason}`, { until });
    }
    next();
};
