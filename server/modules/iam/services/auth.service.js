import User from '../../../models/user.js';
import { consumeLimit, resetLimit } from '../../../shared/rateLimit.js';
import { sendSecurityNotice } from '../../../services/emailService.js';
import { LIMITS, PURPOSE, STAGE } from '../constants.js';
import { badCredentials, banned, flowExpired } from '../errors.js';
import { consumeFlow, createFlow, requireFlow, verifyFlowOtp } from './flow.service.js';
import { createFromProfile, createUser, findByProvider, linkProfile } from './identity.service.js';
import { startEmailOtp } from './otp.service.js';
import { hashPassword, setPassword, verifyCredentials } from './password.service.js';
import { revokeUserSessions } from './session.service.js';
import { verifySecondFactor } from './stepUp.service.js';

/**
 * Các luồng đăng ký, đăng nhập, quên mật khẩu, Google/Facebook.
 * Mỗi hàm trả về { flow } nếu còn bước tiếp theo, hoặc { userId } khi được phép tạo phiên.
 * Module này không biết gì về HTTP.
 */

export const startRegister = async ({ username, email, password }) => {
    // Luôn băm mật khẩu và luôn trả cùng kết quả, để không dò được email nào đã có tài khoản.
    const [passwordHash, existing] = await Promise.all([hashPassword(password), User.exists({ email })]);
    const flow = await startEmailOtp({
        email,
        purpose: PURPOSE.REGISTER,
        mode: existing ? 'exists' : 'otp',
        data: existing ? {} : { username, passwordHash },
    });
    return { flow };
};

export const startLogin = async ({ email, password, ipAndEmail }) => {
    await consumeLimit(LIMITS.LOGIN_IP_EMAIL, ipAndEmail);
    const user = await verifyCredentials({ email }, password);
    if (!user) throw badCredentials();
    await resetLimit(LIMITS.LOGIN_IP_EMAIL, ipAndEmail);
    if (user.isBanned) throw banned(user);

    const data = { userId: user._id };
    const flow = user.security.totpEnabled
        ? await createFlow({ purpose: PURPOSE.LOGIN, stage: STAGE.TOTP, data })
        : await startEmailOtp({ email, purpose: PURPOSE.LOGIN, data });
    return { flow };
};

export const startPasswordReset = async ({ email }) => {
    const user = await User.findOne({ email }).select('_id').lean();
    const flow = await startEmailOtp({
        email,
        purpose: PURPOSE.RESET,
        mode: user ? 'otp' : 'none',
        data: { userId: user?._id },
        silent: true,
    });
    return { flow };
};

const startLink = (user, profile) => startEmailOtp({
    email: user.email, purpose: PURPOSE.OAUTH, data: { userId: user._id, profile },
});

/** Nhận hồ sơ đã được Google/Facebook xác thực. */
export const startOAuth = async (profile) => {
    const linked = await findByProvider(profile);
    if (linked) {
        if (linked.isBanned) throw banned(linked);
        if (!linked.security.totpEnabled) return { userId: linked._id };
        return { flow: await createFlow({ purpose: PURPOSE.OAUTH, stage: STAGE.TOTP, data: { userId: linked._id } }) };
    }

    // Facebook không cung cấp email: tạo tài khoản ngay, email được thêm sau trong Cài đặt.
    if (!profile.email) return { userId: (await createFromProfile(profile))._id };
    const existing = await User.findOne({ email: profile.email });
    if (existing) return { flow: await startLink(existing, profile) };
    if (profile.emailVerified) return { userId: (await createFromProfile(profile, profile.email))._id };
    return { flow: await startEmailOtp({ email: profile.email, purpose: PURPOSE.OAUTH, data: { profile } }) };
};

const requireActiveUser = async (userId) => {
    const user = await User.findById(userId);
    if (!user) throw flowExpired();
    if (user.isBanned) throw banned(user);
    return user;
};

const steps = {
    [PURPOSE.REGISTER]: async ({ data }) => {
        const { username, email, passwordHash } = data;
        const user = await createUser({ username, email, passwordHash });
        return { userId: user._id };
    },

    [PURPOSE.LOGIN]: async ({ stage, data }) => {
        const user = await requireActiveUser(data.userId);
        if (stage === STAGE.EMAIL_OTP && !user.emailVerifiedAt) {
            await User.updateOne({ _id: user._id }, { emailVerifiedAt: new Date() });
        }
        return { userId: user._id };
    },

    [PURPOSE.RESET]: async ({ stage, data }) => {
        const user = await requireActiveUser(data.userId);
        // Chiếm được hộp thư vẫn chưa đủ để đổi mật khẩu của tài khoản đã bật TOTP.
        const next = stage === STAGE.EMAIL_OTP && user.security.totpEnabled ? STAGE.TOTP : STAGE.NEW_PASSWORD;
        return { flow: await createFlow({ purpose: PURPOSE.RESET, stage: next, data: { userId: user._id } }) };
    },

    [PURPOSE.OAUTH]: async ({ stage, data }) => {
        const { profile, email } = data;
        if (stage === STAGE.TOTP) {
            const user = await requireActiveUser(data.userId);
            if (profile) await linkProfile(user, profile);
            return { userId: user._id };
        }

        const user = await User.findOne(data.userId ? { _id: data.userId } : { email });
        if (!user) return { userId: (await createFromProfile(profile, email))._id };
        if (user.isBanned) throw banned(user);
        if (user.security.totpEnabled) {
            return { flow: await createFlow({ purpose: PURPOSE.OAUTH, stage: STAGE.TOTP, data: { userId: user._id, profile } }) };
        }
        await linkProfile(user, profile);
        return { userId: user._id };
    },
};

/** Kiểm tra mã của bước hiện tại rồi chuyển sang bước kế tiếp. */
export const verifyFlow = async (flowToken, code) => {
    const flow = await requireFlow(flowToken);
    const next = steps[flow.purpose];
    if (!next || ![STAGE.EMAIL_OTP, STAGE.TOTP].includes(flow.stage)) throw flowExpired();

    if (flow.stage === STAGE.EMAIL_OTP) await verifyFlowOtp(flow, code);
    else await verifySecondFactor(flow, flow.data.userId, code);
    return next(flow);
};

export const completePasswordReset = async (flowToken, password) => {
    const flow = await requireFlow(flowToken, { purpose: PURPOSE.RESET, stage: STAGE.NEW_PASSWORD });
    await consumeFlow(flow);
    const user = await requireActiveUser(flow.data.userId);
    await setPassword(user._id, password);
    await User.updateOne({ _id: user._id, emailVerifiedAt: null }, { emailVerifiedAt: new Date() });
    await revokeUserSessions(user._id);
    sendSecurityNotice({ to: user.email, event: 'password_reset' });
};
