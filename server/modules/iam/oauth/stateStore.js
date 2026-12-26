import { hmac, randomToken, safeEqual } from '../../../shared/crypto.js';
import { redisClient } from '../../../shared/redisScript.js';
import { TTL } from '../constants.js';
import { clearOAuthCookie, oauthCookie, setOAuthCookie } from '../cookies.js';

const keyOf = (state) => `auth:oauth:${hmac('oauth-state', state)}`;

/** Lấy và xóa state của yêu cầu. Trả về null nếu không khớp cookie, đã dùng, hoặc của nhà cung cấp khác. */
export const consumeState = async (req, provider, state = req.query.state) => {
    const cookie = oauthCookie(req);
    clearOAuthCookie(req.res);
    if (typeof state !== 'string' || !state || !safeEqual(cookie, state)) return null;
    const raw = await redisClient().getDel(keyOf(state));
    const saved = raw && JSON.parse(raw);
    return saved?.provider === provider ? saved : null;
};

/**
 * Kho `state` (và PKCE verifier) cho passport-oauth2. State phải khớp cookie của chính trình duyệt
 * đã bắt đầu đăng nhập và chỉ dùng một lần: chống login CSRF và chèn authorization code.
 */
export class OAuthStateStore {
    constructor(provider) {
        this.provider = provider;
    }

    // passport-oauth2 chọn cách gọi theo số tham số, nên phải giữ đủ 5.
    store(req, verifier, _state, _meta, callback) {
        const state = randomToken();
        const value = JSON.stringify({ provider: this.provider, verifier: verifier ?? null, link: req.oauthLink ?? null });
        redisClient().set(keyOf(state), value, { EX: TTL.OAUTH_STATE })
            .then(() => {
                setOAuthCookie(req.res, state);
                callback(null, state);
            })
            .catch(callback);
    }

    verify(req, state, callback) {
        consumeState(req, this.provider, state)
            .then((saved) => {
                if (!saved) return callback(null, false, { message: 'INVALID_STATE' });
                req.oauthLink = saved.link;
                callback(null, saved.verifier ?? true);
            })
            .catch(callback);
    }
}
