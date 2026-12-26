import mongoose from 'mongoose';
import Session from '../../../models/session.js';
import Socs from '../../../services/socketService.js';
import { hmac, randomToken, safeEqual } from '../../../shared/crypto.js';
import { TTL } from '../constants.js';

const hashSecret = (secret) => hmac('session-token', secret);

/**
 * Token kế tiếp được suy ra từ token hiện tại bằng khóa của server. Nhờ vậy khi client gửi lại
 * token vừa bị xoay (tải lại trang nhanh, nhiều tab), server trả đúng token mới mà không phải lưu nó.
 */
const nextSecret = (sessionId, secret) => hmac('session-rotate', `${sessionId}.${secret}`);

const inSeconds = (seconds) => new Date(Date.now() + seconds * 1000);

export const parseCookie = (value) => {
    const [sessionId, secret, extra] = typeof value === 'string' ? value.split('.') : [];
    if (extra !== undefined || !secret || !/^[a-f\d]{24}$/.test(sessionId)) return null;
    return { sessionId, secret };
};

const toCookie = (session, secret) => ({
    value: `${session._id}.${secret}`,
    maxAgeMs: Math.max(0, session.expireAt.getTime() - Date.now()),
});

const isAlive = (session) => session && session.expireAt > new Date() && session.absoluteExpireAt > new Date();

const secretState = (session, secret) => {
    const hash = hashSecret(secret);
    if (safeEqual(hash, session.tokenHash)) return 'current';
    if (session.previousTokenHash && safeEqual(hash, session.previousTokenHash)) {
        return Date.now() - session.rotatedAt.getTime() <= TTL.ROTATION_GRACE * 1000 ? 'grace' : 'reused';
    }
    return 'unknown';
};

export const createSession = async ({ userId, ip, userAgent }) => {
    const secret = randomToken();
    const session = await Session.create({
        _id: new mongoose.Types.ObjectId(),
        userId,
        tokenHash: hashSecret(secret),
        expireAt: inSeconds(TTL.SESSION_IDLE),
        absoluteExpireAt: inSeconds(TTL.SESSION_ABSOLUTE),
        ip,
        userAgent: userAgent?.slice(0, 300),
    });
    return { session, cookie: toCookie(session, secret) };
};

/** Kiểm tra cookie có đúng là của phiên này không (dùng ở mọi yêu cầu đã đăng nhập). */
export const findSessionByCookie = async (cookieValue) => {
    const parsed = parseCookie(cookieValue);
    if (!parsed) return null;
    const session = await Session.findById(parsed.sessionId).lean();
    if (!isAlive(session)) return null;
    return ['current', 'grace'].includes(secretState(session, parsed.secret)) ? session : null;
};

/** Xoay refresh token. Token cũ xuất hiện lại sau thời gian ân hạn nghĩa là bị đánh cắp: hủy cả phiên. */
export const rotateSession = async (cookieValue) => {
    const parsed = parseCookie(cookieValue);
    if (!parsed) return null;
    const { sessionId, secret } = parsed;

    const session = await Session.findById(sessionId);
    if (!isAlive(session)) return null;

    const state = secretState(session, secret);
    if (state === 'unknown') return null;
    if (state === 'reused') {
        console.warn(`[iam] Refresh token cũ bị dùng lại, hủy phiên ${sessionId}`);
        await revokeSession(sessionId);
        return null;
    }

    const next = nextSecret(sessionId, secret);
    if (state === 'grace') return { session, cookie: toCookie(session, next) };

    const rotated = await Session.findOneAndUpdate(
        { _id: sessionId, tokenHash: session.tokenHash },
        {
            tokenHash: hashSecret(next),
            previousTokenHash: session.tokenHash,
            rotatedAt: new Date(),
            expireAt: new Date(Math.min(inSeconds(TTL.SESSION_IDLE), session.absoluteExpireAt)),
        },
        { new: true },
    );
    if (rotated) return { session: rotated, cookie: toCookie(rotated, next) };

    // Yêu cầu song song vừa xoay xong trước ta, token kế tiếp vẫn là `next`.
    const current = await Session.findById(sessionId);
    return isAlive(current) && secretState(current, secret) === 'grace'
        ? { session: current, cookie: toCookie(current, next) }
        : null;
};

const disconnect = (sessionId) => Socs.disconnectRoom(`session:${sessionId}`, 'auth:force_disconnect', {});

export const revokeSession = async (sessionId) => {
    await Session.deleteOne({ _id: sessionId });
    disconnect(sessionId);
};

export const revokeUserSessions = async (userId, { except = null } = {}) => {
    const filter = { userId, ...(except && { _id: { $ne: except } }) };
    const sessions = await Session.find(filter).select('_id').lean();
    await Session.deleteMany(filter);
    sessions.forEach(({ _id }) => disconnect(_id));
};
