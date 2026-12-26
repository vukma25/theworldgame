import { verifyUserTotp } from '../iam/index.js';
import { AppError } from '../../shared/errors.js';
import { redisClient } from '../../shared/redisScript.js';
import { UNLOCK_SEC } from './constants.js';

/** Có phiên đăng nhập vẫn chưa đủ: phải nhập TOTP, quyền vào trang quản trị chỉ mở cho đúng phiên đó. */
const keyOf = (sessionId) => `admin:unlock:${sessionId}`;

const requireTotp = (user) => {
    if (!user.security.totpEnabled) {
        throw new AppError(403, 'TOTP_REQUIRED', 'Hãy bật xác thực hai lớp (TOTP) trong Cài đặt trước khi vào trang quản trị');
    }
};

export const unlockedFor = async (sessionId) => Math.max(0, await redisClient().ttl(keyOf(sessionId)));

export const unlock = async ({ user, sessionId, code }) => {
    requireTotp(user);
    if (!await verifyUserTotp(user._id, code)) {
        throw new AppError(400, 'INVALID_CODE', 'Mã không đúng hoặc đã được dùng. Hãy chờ mã mới rồi thử lại.');
    }
    await redisClient().set(keyOf(sessionId), '1', { EX: UNLOCK_SEC });
    return UNLOCK_SEC;
};

export const lock = (sessionId) => redisClient().del(keyOf(sessionId));

export const requireUnlocked = async (req, res, next) => {
    requireTotp(req.user);
    if (!await unlockedFor(req.sessionId)) throw new AppError(403, 'ADMIN_LOCKED', 'Vui lòng nhập mã xác thực để tiếp tục');
    next();
};
