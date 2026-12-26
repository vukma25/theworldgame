import { hmac } from '../../../shared/crypto.js';
import { redisClient } from '../../../shared/redisScript.js';
import { PURPOSE, STAGE, TTL } from '../constants.js';
import { emailRequired, invalidCode, stepUpRequired, tooManyAttempts } from '../errors.js';
import { consumeFlow, countFlowAttempt, createFlow, requireFlow, verifyFlowOtp } from './flow.service.js';
import { resendEmailOtp, startEmailOtp } from './otp.service.js';
import { verifyUserTotp } from './totp.service.js';

/** Xác thực lại trước thao tác nhạy cảm: TOTP nếu đã bật, ngược lại Email OTP. */
const flowToken = (sessionId, action) => `step-up:${hmac('step-up', `${sessionId}:${action}`)}`;
const grantKey = (sessionId, action) => `auth:grant:${sessionId}:${action}`;

/** Tài khoản chỉ có Google/Facebook, chưa có email lẫn TOTP, thì không có gì để xác thực lại. */
export const hasFactor = (user) => Boolean(user.email || user.security.totpEnabled);

export const startStepUp = async ({ user, sessionId, action }) => {
    const options = { purpose: PURPOSE.STEP_UP, token: flowToken(sessionId, action) };
    if (user.security.totpEnabled) return createFlow({ ...options, stage: STAGE.TOTP });
    if (!user.email) throw emailRequired();
    return startEmailOtp({ ...options, email: user.email });
};

export const resendStepUp = async ({ sessionId, action }) => {
    await resendEmailOtp(await requireFlow(flowToken(sessionId, action), { stage: STAGE.EMAIL_OTP }));
};

export const verifyStepUp = async ({ user, sessionId, action, code }) => {
    const flow = await requireFlow(flowToken(sessionId, action), { purpose: PURPOSE.STEP_UP });
    await verifySecondFactor(flow, user._id, code);
    await redisClient().set(grantKey(sessionId, action), '1', { EX: TTL.STEP_UP_GRANT });
};

/** Dùng quyền vừa xác thực; mỗi quyền chỉ dùng cho đúng một thao tác, một lần. */
export const consumeGrant = async (sessionId, action) => {
    if (!(await redisClient().getDel(grantKey(sessionId, action)))) throw stepUpRequired(action);
};

/** Kiểm tra mã theo bước hiện tại của luồng. Thành công thì luồng đã bị xóa. */
export const verifySecondFactor = async (flow, userId, code) => {
    if (flow.stage === STAGE.EMAIL_OTP) return verifyFlowOtp(flow, code);
    const left = await countFlowAttempt(flow);
    if (!(await verifyUserTotp(userId, code))) {
        if (left > 0) throw invalidCode(left);
        await consumeFlow(flow);
        throw tooManyAttempts();
    }
    return consumeFlow(flow);
};
