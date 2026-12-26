import User from '../../../models/user.js';
import { AppError } from '../../../shared/errors.js';
import { consumeLimit } from '../../../shared/rateLimit.js';
import { sendSecurityNotice } from '../../../services/emailService.js';
import { ACTION, LIMITS, PURPOSE, STAGE } from '../constants.js';
import { emailTaken } from '../errors.js';
import { requireFlow, verifyFlowOtp } from './flow.service.js';
import { getSecurityOverview } from './identity.service.js';
import { startEmailOtp } from './otp.service.js';
import { setPassword, verifyCredentials } from './password.service.js';
import { revokeUserSessions } from './session.service.js';
import { consumeGrant, hasFactor } from './stepUp.service.js';
import { beginTotpSetup, confirmTotpSetup, disableTotp, regenerateBackupCodes } from './totp.service.js';

/** Quản lý bảo mật của tài khoản đang đăng nhập. Thay đổi nào cũng cần xác thực lại (step-up). */

const requireTotp = (user) => {
    if (!user.security.totpEnabled) throw new AppError(409, 'TOTP_NOT_ENABLED', 'TOTP chưa được kích hoạt');
};

export const setupTotp = async ({ user, sessionId }) => {
    if (user.security.totpEnabled) throw new AppError(409, 'TOTP_ALREADY_ENABLED', 'TOTP đã được kích hoạt');
    await consumeGrant(sessionId, ACTION.TOTP_SETUP);
    return beginTotpSetup({ user, sessionId });
};

export const enableTotp = async ({ user, sessionId, code }) => {
    const backupCodes = await confirmTotpSetup({ user, sessionId, code });
    await revokeUserSessions(user._id, { except: sessionId });
    sendSecurityNotice({ to: user.email, event: 'totp_enabled' });
    return backupCodes;
};

export const removeTotp = async ({ user, sessionId }) => {
    requireTotp(user);
    await consumeGrant(sessionId, ACTION.TOTP_DISABLE);
    await disableTotp(user._id);
    sendSecurityNotice({ to: user.email, event: 'totp_disabled' });
};

export const renewBackupCodes = async ({ user, sessionId }) => {
    requireTotp(user);
    await consumeGrant(sessionId, ACTION.BACKUP_CODES);
    return regenerateBackupCodes(user._id);
};

export const changePassword = async ({ user, sessionId, currentPassword, password }) => {
    const { hasPassword } = await getSecurityOverview(user._id);
    if (hasPassword) {
        await consumeLimit(LIMITS.PASSWORD_USER, String(user._id));
        if (!currentPassword || !(await verifyCredentials({ _id: user._id }, currentPassword))) {
            throw new AppError(400, 'BAD_PASSWORD', 'Mật khẩu hiện tại không đúng');
        }
    }
    await consumeGrant(sessionId, ACTION.PASSWORD_CHANGE);
    await setPassword(user._id, password);
    await revokeUserSessions(user._id, { except: sessionId });
    sendSecurityNotice({ to: user.email, event: 'password_changed' });
};

export const startEmailChange = async ({ user, sessionId, email }) => {
    if (email === user.email) throw new AppError(400, 'SAME_EMAIL', 'Đây đang là email của bạn');
    // Dù không xác thực lại được, địa chỉ mới vẫn phải qua OTP.
    if (hasFactor(user)) await consumeGrant(sessionId, ACTION.EMAIL_CHANGE);
    return startEmailOtp({
        email,
        purpose: PURPOSE.EMAIL_CHANGE,
        mode: (await User.exists({ email })) ? 'exists' : 'otp',
        data: { userId: user._id, sessionId },
    });
};

export const confirmEmailChange = async ({ user, sessionId, flowToken, code }) => {
    const flow = await requireFlow(flowToken, { purpose: PURPOSE.EMAIL_CHANGE, stage: STAGE.EMAIL_OTP });
    if (flow.data.sessionId !== String(sessionId)) {
        throw new AppError(403, 'FLOW_MISMATCH', 'Yêu cầu đổi email không thuộc phiên này');
    }
    await verifyFlowOtp(flow, code);
    try {
        await User.updateOne({ _id: user._id }, { email: flow.data.email, emailVerifiedAt: new Date() });
    } catch (error) {
        if (error.code === 11000) throw emailTaken();
        throw error;
    }
    await revokeUserSessions(user._id, { except: sessionId });
    if (user.email) sendSecurityNotice({ to: user.email, event: 'email_changed' });
    return flow.data.email;
};
