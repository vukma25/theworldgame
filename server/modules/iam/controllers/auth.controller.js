import User from '../../../models/user.js';
import { byIpAndEmail } from '../../../shared/rateLimit.js';
import { PURPOSE, STAGE } from '../constants.js';
import { clearFlowCookie, clearSessionCookie, flowCookie, sessionCookie, setSessionCookie } from '../cookies.js';
import { banned, unauthenticated } from '../errors.js';
import { applyResult, authenticatedBody, describeFlow } from '../respond.js';
import * as auth from '../services/auth.service.js';
import { deleteFlow, readFlow, requireFlow } from '../services/flow.service.js';
import { resendEmailOtp } from '../services/otp.service.js';
import { findSessionByCookie, revokeSession, revokeUserSessions, rotateSession } from '../services/session.service.js';

export const register = async (req, res) => {
    res.json(await applyResult(req, res, await auth.startRegister(req.body)));
};

export const login = async (req, res) => {
    res.json(await applyResult(req, res, await auth.startLogin({ ...req.body, ipAndEmail: byIpAndEmail(req) })));
};

export const forgotPassword = async (req, res) => {
    res.json(await applyResult(req, res, await auth.startPasswordReset(req.body)));
};

export const resetPassword = async (req, res) => {
    await auth.completePasswordReset(flowCookie(req), req.body.password);
    clearFlowCookie(res);
    clearSessionCookie(res);
    res.json({ status: 'done' });
};

/** Trình duyệt mở lại: cho biết đang dở bước nào. */
export const getFlow = async (req, res) => {
    const flow = await readFlow(flowCookie(req));
    if (!flow) {
        clearFlowCookie(res);
        return res.json({ status: 'none' });
    }
    res.json({ status: 'challenge', flow: describeFlow(flow) });
};

export const cancelFlow = async (req, res) => {
    await deleteFlow(flowCookie(req));
    clearFlowCookie(res);
    res.json({ status: 'none' });
};

export const verifyFlow = async (req, res) => {
    res.json(await applyResult(req, res, await auth.verifyFlow(flowCookie(req), req.body.code)));
};

export const resendFlow = async (req, res) => {
    const flow = await requireFlow(flowCookie(req), { stage: STAGE.EMAIL_OTP });
    // Đăng ký/quên mật khẩu/đăng nhập/đổi email đều dùng chung đường gửi lại này.
    if (flow.purpose === PURPOSE.STEP_UP) throw unauthenticated();
    await resendEmailOtp(flow);
    res.json({ status: 'challenge', flow: describeFlow(await requireFlow(flow.token)) });
};

export const refresh = async (req, res) => {
    const cookie = sessionCookie(req);
    // Khách chưa đăng nhập cũng gọi API này khi mở trang, đó không phải lỗi.
    if (!cookie) return res.json({ status: 'anonymous' });

    const rotated = await rotateSession(cookie);
    const user = rotated && await User.findById(rotated.session.userId);
    if (!user || user.isBanned) {
        clearSessionCookie(res);
        if (!user) throw unauthenticated('SESSION_INVALID');
        await revokeUserSessions(user._id);
        throw banned(user);
    }
    setSessionCookie(res, rotated.cookie);
    res.json(authenticatedBody(user, rotated.session));
};

export const logout = async (req, res) => {
    const session = await findSessionByCookie(sessionCookie(req));
    if (session) await revokeSession(session._id);
    await deleteFlow(flowCookie(req));
    clearSessionCookie(res);
    clearFlowCookie(res);
    res.json({ status: 'anonymous' });
};
