import express from 'express';
import { originGuard } from '../../shared/originGuard.js';
import { byEmail, byUser, rateLimit } from '../../shared/rateLimit.js';
import { validate } from '../../shared/validate.js';
import { LIMITS } from './constants.js';
import * as account from './controllers/account.controller.js';
import * as auth from './controllers/auth.controller.js';
import { requireAuth } from './middleware.js';
import * as oauth from './oauth/controller.js';
import { configureProviders } from './oauth/providers.js';
import { schemas } from './schemas.js';

configureProviders();

const router = express.Router();

router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
router.use(originGuard);

// --- Đăng ký, đăng nhập, quên mật khẩu ---
router.post('/register', rateLimit(LIMITS.REGISTER_IP), validate(schemas.register), auth.register);
router.post('/login', rateLimit(LIMITS.LOGIN_IP), validate(schemas.login), rateLimit({ ...LIMITS.LOGIN_EMAIL, by: byEmail }), auth.login);
router.post('/password/forgot', rateLimit(LIMITS.FORGOT_IP), validate(schemas.email), auth.forgotPassword);
router.post('/password/reset', rateLimit(LIMITS.FLOW_IP), validate(schemas.resetPassword), auth.resetPassword);

// --- Luồng đang dở (cookie twg_flow) ---
router.get('/flow', rateLimit(LIMITS.REFRESH_IP), auth.getFlow);
router.delete('/flow', rateLimit(LIMITS.FLOW_IP), auth.cancelFlow);
router.post('/flow/verify', rateLimit(LIMITS.FLOW_IP), validate(schemas.code), auth.verifyFlow);
router.post('/flow/resend', rateLimit(LIMITS.FLOW_IP), auth.resendFlow);

// --- Phiên đăng nhập (cookie twg_session) ---
router.post('/refresh', rateLimit(LIMITS.REFRESH_IP), auth.refresh);
router.post('/logout', rateLimit(LIMITS.REFRESH_IP), auth.logout);

// --- Google, Facebook ---
for (const provider of ['google', 'facebook']) {
    router.get(`/${provider}`, rateLimit(LIMITS.OAUTH_IP), oauth.begin(provider));
    router.get(`/${provider}/callback`, rateLimit(LIMITS.OAUTH_IP), oauth.callback(provider));
}

// --- Cài đặt bảo mật (đã đăng nhập) ---
const secured = [requireAuth, rateLimit({ ...LIMITS.SECURITY_USER, by: byUser })];
router.get('/security', secured, account.overview);
router.post('/step-up', secured, validate(schemas.stepUpStart), account.startStepUp);
router.post('/step-up/resend', secured, validate(schemas.stepUpStart), account.resendStepUp);
router.post('/step-up/verify', secured, validate(schemas.stepUpVerify), account.verifyStepUp);
router.post('/totp/setup', secured, account.setupTotp);
router.post('/totp/enable', secured, validate(schemas.code), account.enableTotp);
router.post('/totp/disable', secured, account.disableTotp);
router.post('/totp/backup-codes', secured, account.renewBackupCodes);
router.post('/password/change', secured, validate(schemas.changePassword), account.changePassword);
router.post('/email/change', secured, validate(schemas.email), account.startEmailChange);
router.post('/email/confirm', secured, validate(schemas.emailCode), account.confirmEmailChange);
router.post('/link', secured, validate(schemas.provider), account.allowLink);

export default router;
