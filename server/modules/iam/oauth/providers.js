import passport from 'passport';
import { Strategy as FacebookStrategy } from 'passport-facebook';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import env from '../../../config/env.js';
import { OAuthStateStore } from './stateStore.js';

/** Đưa hồ sơ của từng nhà cung cấp về một dạng chung. */
const toProfile = (provider, profile, emailVerified) => ({
    provider,
    providerId: String(profile.id),
    name: profile.displayName,
    avatar: profile.photos?.[0]?.value,
    email: profile.emails?.[0]?.value?.trim().toLowerCase() || null,
    emailVerified,
});

const isTrue = (value) => value === true || value === 'true';

const PROVIDERS = {
    google: {
        Strategy: GoogleStrategy,
        scope: ['openid', 'profile', 'email'],
        options: { pkce: 'S256' },
        normalize: (profile) => toProfile('google', profile, isTrue(profile.emails?.[0]?.verified)),
    },
    facebook: {
        Strategy: FacebookStrategy,
        // Chỉ xin hồ sơ công khai: không cần bật thêm quyền nào trong app Facebook.
        scope: ['public_profile'],
        options: { profileFields: ['id', 'displayName', 'photos'], enableProof: true },
        // Không lấy email từ Facebook: người dùng có thể thêm sau trong Cài đặt.
        normalize: (profile) => toProfile('facebook', profile, false),
    },
};

export const isProviderEnabled = (name) => Boolean(PROVIDERS[name] && env.oauth[name].clientID && env.oauth[name].clientSecret);
export const getScope = (name) => PROVIDERS[name].scope;

/** overrides chỉ dùng trong test để trỏ sang máy chủ OAuth giả. */
export const configureProviders = (overrides = {}) => {
    for (const [name, { Strategy, options, normalize }] of Object.entries(PROVIDERS)) {
        if (!isProviderEnabled(name)) continue;
        passport.use(name, new Strategy({
            ...env.oauth[name],
            ...options,
            callbackURL: `${env.serverUrl}/api/auth/${name}/callback`,
            store: new OAuthStateStore(name),
            ...overrides[name],
        }, (_accessToken, _refreshToken, profile, done) => done(null, normalize(profile))));
    }
};
