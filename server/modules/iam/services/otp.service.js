import { randomDigits } from '../../../shared/crypto.js';
import { AppError } from '../../../shared/errors.js';
import { consumeLimit } from '../../../shared/rateLimit.js';
import { sendAccountExistsEmail, sendOtpEmail } from '../../../services/emailService.js';
import { LIMITS, OTP, STAGE } from '../constants.js';
import { createFlow, deleteFlow, replaceFlowOtp } from './flow.service.js';

const mailFailed = () => new AppError(503, 'MAIL_FAILED', 'Không gửi được email xác thực. Vui lòng thử lại sau.');

/**
 * deliver: 'otp'    gửi mã thật
 *          'exists' email đã có tài khoản: báo cho chủ email, trình duyệt không biết
 *          'none'   không có tài khoản: không gửi gì, trình duyệt cũng không biết
 */
const deliver = async (mode, email, purpose, otp) => {
    if (mode === 'otp') await sendOtpEmail({ to: email, otp, purpose });
    if (mode === 'exists') await sendAccountExistsEmail({ to: email });
};

/**
 * Tạo luồng chờ Email OTP và gửi mã.
 * silent: gửi ở nền, để thời gian phản hồi không tiết lộ email có tồn tại hay không.
 */
export const startEmailOtp = async ({ email, purpose, data, mode = 'otp', silent = false, ...flowOptions }) => {
    await consumeLimit(LIMITS.OTP_SEND, `${purpose}|${email}`);
    const otp = mode === 'otp' ? randomDigits(OTP.LENGTH) : null;
    const flow = await createFlow({ purpose, stage: STAGE.EMAIL_OTP, data: { ...data, email, mode }, otp, ...flowOptions });

    const sending = deliver(mode, email, purpose, otp);
    if (silent) {
        sending.catch((error) => console.error('[iam] Gửi email thất bại:', error.message));
        return flow;
    }
    try {
        await sending;
        return flow;
    } catch (error) {
        console.error('[iam] Gửi email thất bại:', error.message);
        await deleteFlow(flow.token);
        throw mailFailed();
    }
};

/** Gửi lại mã mới; số lần đã nhập sai được giữ nguyên. */
export const resendEmailOtp = async (flow) => {
    const { email, mode } = flow.data;
    if (flow.resendIn > 0) {
        throw new AppError(429, 'RESEND_COOLDOWN', `Vui lòng chờ ${flow.resendIn} giây để gửi lại mã`, { retryAfter: flow.resendIn });
    }
    await consumeLimit(LIMITS.OTP_COOLDOWN, flow.token);
    await consumeLimit(LIMITS.OTP_SEND, `${flow.purpose}|${email}`);
    const otp = mode === 'otp' ? randomDigits(OTP.LENGTH) : null;
    await replaceFlowOtp(flow, otp);
    deliver(mode, email, flow.purpose, otp).catch((error) => console.error('[iam] Gửi email thất bại:', error.message));
};
