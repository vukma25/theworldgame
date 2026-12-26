import User from '../../../models/user.js';
import { banned, unauthenticated } from '../errors.js';
import { findSessionByCookie, revokeSession, revokeUserSessions } from './session.service.js';
import { verifyAccessToken } from './token.service.js';

/**
 * Xác thực dùng chung cho HTTP và Socket. Cần đủ cả hai:
 * access token (JWT, client giữ trong bộ nhớ) và cookie phiên (HttpOnly).
 * Cookie bị xóa thì phiên bị hủy ngay, dù access token vẫn còn hạn.
 */
export const authenticate = async ({ accessToken, cookieValue }) => {
    if (!accessToken) throw unauthenticated();
    const claims = verifyAccessToken(accessToken);

    if (!cookieValue) {
        await revokeSession(claims.sessionId);
        throw unauthenticated('SESSION_LOST');
    }

    const session = await findSessionByCookie(cookieValue);
    if (!session || String(session._id) !== claims.sessionId || String(session.userId) !== claims.userId) {
        throw unauthenticated('SESSION_INVALID');
    }

    const user = await User.findById(claims.userId);
    if (!user) throw unauthenticated('SESSION_INVALID');
    if (user.isBanned) {
        await revokeUserSessions(user._id);
        throw banned(user);
    }
    // Vai trò vừa bị đổi: buộc client xin JWT mới thay vì dùng quyền cũ.
    if (user.role !== claims.role) throw unauthenticated('TOKEN_EXPIRED');

    return { user, session };
};
