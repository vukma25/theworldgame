const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const OTP = Object.freeze({
    LENGTH: 8,
    MAX_ATTEMPTS: 5,
    RESEND_COOLDOWN: MINUTE,
});

export const TOTP = Object.freeze({
    LENGTH: 6,
    PERIOD: 30,
    SETUP_TTL: 10 * MINUTE,
    BACKUP_CODES: 10,
});

export const TTL = Object.freeze({
    ACCESS: 15 * MINUTE,
    FLOW: 10 * MINUTE,
    STEP_UP_GRANT: 5 * MINUTE,
    OAUTH_STATE: 10 * MINUTE,
    SESSION_IDLE: 14 * DAY,
    SESSION_ABSOLUTE: 60 * DAY,
    // Hai tab cùng làm mới phiên một lúc sẽ gửi cùng một token cũ; trong khoảng này coi là hợp lệ.
    ROTATION_GRACE: MINUTE,
});

/** Luồng xác thực đang dở. */
export const PURPOSE = Object.freeze({
    REGISTER: 'register',
    LOGIN: 'login',
    RESET: 'reset_password',
    OAUTH: 'oauth',
    EMAIL_CHANGE: 'email_change',
    STEP_UP: 'step_up',
});

/** Bước mà người dùng đang phải làm trong luồng. */
export const STAGE = Object.freeze({
    EMAIL_OTP: 'email_otp',
    TOTP: 'totp',
    NEW_PASSWORD: 'new_password',
});

/** Thao tác nhạy cảm, phải xác thực lại dù đang đăng nhập. */
export const ACTION = Object.freeze({
    TOTP_SETUP: 'totp:setup',
    TOTP_DISABLE: 'totp:disable',
    BACKUP_CODES: 'totp:backup-codes',
    PASSWORD_CHANGE: 'password:change',
    EMAIL_CHANGE: 'email:change',
    OAUTH_LINK: 'oauth:link',
});

/** Toàn bộ giới hạn tần suất của module nằm ở đây. */
export const LIMITS = Object.freeze({
    REGISTER_IP: { name: 'register-ip', limit: 10, windowSec: HOUR },
    LOGIN_IP: { name: 'login-ip', limit: 30, windowSec: 15 * MINUTE },
    LOGIN_IP_EMAIL: { name: 'login-ip-email', limit: 5, windowSec: 15 * MINUTE },
    LOGIN_EMAIL: { name: 'login-email', limit: 50, windowSec: HOUR },
    FORGOT_IP: { name: 'forgot-ip', limit: 10, windowSec: HOUR },
    FLOW_IP: { name: 'flow-ip', limit: 60, windowSec: 15 * MINUTE },
    REFRESH_IP: { name: 'refresh-ip', limit: 120, windowSec: 15 * MINUTE },
    OAUTH_IP: { name: 'oauth-ip', limit: 30, windowSec: 15 * MINUTE },
    SECURITY_USER: { name: 'security-user', limit: 40, windowSec: 15 * MINUTE },
    PASSWORD_USER: { name: 'password-user', limit: 5, windowSec: 15 * MINUTE },
    // Đếm theo tài khoản, không theo luồng: mở luồng mới không làm mới số lần thử.
    TOTP_USER: { name: 'totp-user', limit: OTP.MAX_ATTEMPTS, windowSec: 15 * MINUTE },
    // Tách theo mục đích, để người lạ bấm "quên mật khẩu" không chặn được OTP đăng nhập của chủ tài khoản.
    OTP_SEND: { name: 'otp-send', limit: 8, windowSec: HOUR },
    OTP_COOLDOWN: { name: 'otp-cooldown', limit: 1, windowSec: OTP.RESEND_COOLDOWN },
});
