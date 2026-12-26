import passport from 'passport';
import env from '../../../config/env.js';
import { AppError } from '../../../shared/errors.js';
import { sessionCookie } from '../cookies.js';
import { applyResult } from '../respond.js';
import { startOAuth } from '../services/auth.service.js';
import { completeLink, takeLink } from '../services/link.service.js';
import { findSessionByCookie } from '../services/session.service.js';
import { getScope, isProviderEnabled } from './providers.js';
import { consumeState } from './stateStore.js';

const redirectError = (res, code) => res.redirect(`${env.clientOrigin}/login?error=${encodeURIComponent(code)}`);
const redirectLinkError = (res, code) => res.redirect(`${env.clientOrigin}/settings?linkError=${encodeURIComponent(code)}`);

const codeOf = (provider, failure) => {
    if (failure instanceof AppError) return failure.code;
    console.error(`[iam] OAuth ${provider}:`, failure.message);
    return 'OAUTH_FAILED';
};

/** ?link=1: gắn vào tài khoản đang đăng nhập, sau khi trang Cài đặt đã xin phép. */
export const begin = (provider) => async (req, res, next) => {
    const linking = Boolean(req.query.link);
    if (!isProviderEnabled(provider)) return (linking ? redirectLinkError : redirectError)(res, 'OAUTH_UNAVAILABLE');
    if (linking) {
        try {
            // Kho state sẽ lưu lại, để lúc quay về biết đây là liên kết chứ không phải đăng nhập.
            req.oauthLink = await takeLink(await findSessionByCookie(sessionCookie(req)), provider);
        } catch (failure) {
            return redirectLinkError(res, codeOf(provider, failure));
        }
    }
    passport.authenticate(provider, {
        session: false,
        scope: getScope(provider),
        ...(linking && { prompt: 'select_account' }),
    })(req, res, next);
};

/** Không đưa token hay vé nào lên URL: mọi thứ nằm trong cookie HttpOnly. */
export const callback = (provider) => (req, res) => {
    if (!isProviderEnabled(provider)) return redirectError(res, 'OAUTH_UNAVAILABLE');
    passport.authenticate(provider, { session: false }, async (error, profile) => {
        try {
            if (error || !profile) {
                if (error) console.error(`[iam] OAuth ${provider}:`, error.message);
                // Người dùng bấm hủy: passport trả về trước khi đọc state.
                const link = req.oauthLink ?? (await consumeState(req, provider))?.link;
                return (link ? redirectLinkError : redirectError)(res, 'OAUTH_FAILED');
            }
            if (req.oauthLink) {
                const session = await findSessionByCookie(sessionCookie(req));
                await completeLink({ link: req.oauthLink, session, profile });
                return res.redirect(`${env.clientOrigin}/settings?linked=${provider}`);
            }
            await applyResult(req, res, await startOAuth(profile));
            res.redirect(`${env.clientOrigin}/auth/callback`);
        } catch (failure) {
            (req.oauthLink ? redirectLinkError : redirectError)(res, codeOf(provider, failure));
        }
    })(req, res);
};
