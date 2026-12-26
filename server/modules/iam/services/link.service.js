import User from '../../../models/user.js';
import { AppError } from '../../../shared/errors.js';
import { redisClient } from '../../../shared/redisScript.js';
import { sendSecurityNotice } from '../../../services/emailService.js';
import { ACTION, TTL } from '../constants.js';
import { consumeGrant, hasFactor } from './stepUp.service.js';

/**
 * Gắn thêm Google/Facebook vào tài khoản đang đăng nhập, không cần trùng email.
 * Trang Cài đặt xin phép trước (POST, có access token), rồi trình duyệt mới chuyển sang nhà cung cấp.
 * Nhờ vậy một liên kết lạ không thể tự khởi động việc này.
 */
const keyOf = (sessionId, provider) => `auth:link:${sessionId}:${provider}`;
const alreadyLinked = () => new AppError(409, 'ALREADY_LINKED', 'Tài khoản của bạn đã liên kết với nhà cung cấp này');
const providerTaken = () => new AppError(409, 'PROVIDER_TAKEN', 'Tài khoản này đã được liên kết với một người dùng khác');

export const allowLink = async ({ user, sessionId, provider }) => {
    if (user.oauth?.[`${provider}Id`]) throw alreadyLinked();
    if (hasFactor(user)) await consumeGrant(sessionId, ACTION.OAUTH_LINK);
    await redisClient().set(keyOf(sessionId, provider), String(user._id), { EX: TTL.STEP_UP_GRANT });
};

/** Mỗi lần cho phép chỉ dùng được một lần. */
export const takeLink = async (session, provider) => {
    const userId = session && await redisClient().getDel(keyOf(session._id, provider));
    if (!userId) throw new AppError(410, 'LINK_EXPIRED', 'Yêu cầu liên kết đã hết hạn');
    return { userId, sessionId: String(session._id) };
};

/** session là phiên của trình duyệt vừa quay về, phải đúng là phiên đã xin liên kết. */
export const completeLink = async ({ link, session, profile }) => {
    if (!session || String(session._id) !== link.sessionId || String(session.userId) !== link.userId) {
        throw new AppError(403, 'LINK_EXPIRED', 'Yêu cầu liên kết không thuộc phiên này');
    }
    const field = `oauth.${profile.provider}Id`;
    try {
        const user = await User.findOneAndUpdate(
            { _id: link.userId, isBanned: false, [field]: { $exists: false } },
            { $set: { [field]: profile.providerId } },
        );
        if (!user) throw alreadyLinked();
        if (user.email) sendSecurityNotice({ to: user.email, event: 'provider_linked' });
    } catch (error) {
        if (error.code === 11000) throw providerTaken();
        throw error;
    }
};
