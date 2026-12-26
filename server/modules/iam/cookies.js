import env from '../../config/env.js';
import { TTL } from './constants.js';

// Tiền tố __Host- buộc trình duyệt chỉ nhận cookie Secure, đúng host, path "/".
const prefix = env.secureCookies ? '__Host-' : '';

export const COOKIE = Object.freeze({
    SESSION: `${prefix}twg_session`,
    FLOW: `${prefix}twg_flow`,
    OAUTH: `${prefix}twg_oauth`,
});

const base = { httpOnly: true, secure: env.secureCookies, sameSite: env.secureCookies ? 'none' : 'lax', path: '/' };

// maxAge giữ cookie qua lần đóng trình duyệt, nên mở lại vẫn đúng trạng thái đang làm.
export const setSessionCookie = (res, { value, maxAgeMs }) => res.cookie(COOKIE.SESSION, value, { ...base, maxAge: maxAgeMs });
export const setFlowCookie = (res, flow) => res.cookie(COOKIE.FLOW, flow.token, { ...base, maxAge: flow.expiresIn * 1000 });
// Quay về từ Google/Facebook là điều hướng top-level nên Lax là đủ và chặt hơn None.
export const setOAuthCookie = (res, state) => res.cookie(COOKIE.OAUTH, state, { ...base, sameSite: 'lax', maxAge: TTL.OAUTH_STATE * 1000 });

export const clearSessionCookie = (res) => res.clearCookie(COOKIE.SESSION, base);
export const clearFlowCookie = (res) => res.clearCookie(COOKIE.FLOW, base);
export const clearOAuthCookie = (res) => res.clearCookie(COOKIE.OAUTH, { ...base, sameSite: 'lax' });

export const sessionCookie = (req) => req.cookies?.[COOKIE.SESSION];
export const oauthCookie = (req) => req.cookies?.[COOKIE.OAUTH];

/** Chỉ nhận đúng dạng token do randomToken() sinh ra, không cho trỏ sang luồng step-up nội bộ. */
export const flowCookie = (req) => {
    const token = req.cookies?.[COOKIE.FLOW];
    return typeof token === 'string' && /^[\w-]{43}$/.test(token) ? token : null;
};
