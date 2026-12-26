import User from '../../models/user.js';
import { clientIp } from '../../shared/rateLimit.js';
import { clearFlowCookie, sessionCookie, setFlowCookie, setSessionCookie } from './cookies.js';
import { STAGE } from './constants.js';
import { toSelf } from './services/identity.service.js';
import { createSession, findSessionByCookie, revokeSession } from './services/session.service.js';
import { signAccessToken } from './services/token.service.js';

const maskEmail = (email) => {
    const [name, domain] = email.split('@');
    return `${name.slice(0, 2)}${'*'.repeat(Math.max(3, name.length - 2))}@${domain}`;
};

/** Phần của luồng được phép cho trình duyệt thấy. */
export const describeFlow = (flow) => ({
    purpose: flow.purpose,
    stage: flow.stage,
    expiresIn: flow.expiresIn,
    attemptsLeft: flow.attemptsLeft,
    ...(flow.stage === STAGE.EMAIL_OTP && { email: maskEmail(flow.data.email), resendIn: flow.resendIn }),
});

export const authenticatedBody = (user, session) => ({
    status: 'authenticated',
    accessToken: signAccessToken({ userId: user._id, sessionId: session._id, role: user.role }),
    user: toSelf(user),
});

const openSession = async (req, res, userId) => {
    // Đăng nhập lại trên cùng trình duyệt thì bỏ phiên cũ, không để phiên mồ côi.
    const previous = await findSessionByCookie(sessionCookie(req));
    if (previous) await revokeSession(previous._id);

    const user = await User.findById(userId);
    const { session, cookie } = await createSession({ userId, ip: clientIp(req), userAgent: req.get('user-agent') });
    setSessionCookie(res, cookie);
    clearFlowCookie(res);
    return authenticatedBody(user, session);
};

/** Biến kết quả của auth.service thành cookie và nội dung phản hồi. */
export const applyResult = async (req, res, { userId, flow }) => {
    if (userId) return openSession(req, res, userId);
    setFlowCookie(res, flow);
    return { status: 'challenge', flow: describeFlow(flow) };
};
