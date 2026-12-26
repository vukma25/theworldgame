import crypto from 'crypto';
import { generateSecret, generateURI, verifySync } from 'otplib';
import { crypto as otpCrypto } from '@otplib/plugin-crypto-noble';
import QRCode from 'qrcode';
import env from '../../../config/env.js';
import User from '../../../models/user.js';
import { decrypt, encrypt, hmac } from '../../../shared/crypto.js';
import { AppError } from '../../../shared/errors.js';
import { consumeLimit, resetLimit } from '../../../shared/rateLimit.js';
import { redisClient } from '../../../shared/redisScript.js';
import { LIMITS, TOTP } from '../constants.js';
import { flowExpired } from '../errors.js';

const setupKey = (sessionId) => `auth:totp-setup:${sessionId}`;

// Bỏ các ký tự dễ nhầm (0/O, 1/I/L).
const BACKUP_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const normalizeBackup = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const hashBackup = (userId, code) => hmac('backup-code', `${userId}:${normalizeBackup(code)}`);

const createBackupCodes = (userId) => {
    const codes = Array.from({ length: TOTP.BACKUP_CODES }, () => {
        const chars = Array.from({ length: 10 }, () => BACKUP_ALPHABET[crypto.randomInt(BACKUP_ALPHABET.length)]).join('');
        return `${chars.slice(0, 5)}-${chars.slice(5)}`;
    });
    return { codes, hashes: codes.map((code) => hashBackup(userId, code)) };
};

/** Trả về bước thời gian khớp với mã, hoặc null. Chấp nhận lệch đồng hồ một chu kỳ. */
const matchStep = (secret, code) => {
    if (!/^\d{6}$/.test(code)) return null;
    const result = verifySync({ token: code, secret, crypto: otpCrypto, epochTolerance: TOTP.PERIOD });
    return result.valid ? result.timeStep : null;
};

/**
 * Kiểm tra TOTP hoặc mã dự phòng. Tối đa 5 lần sai / 15 phút trên mỗi tài khoản.
 * Mỗi mã chỉ dùng được một lần, kể cả khi hai yêu cầu đến cùng lúc.
 */
export const verifyUserTotp = async (userId, code) => {
    await consumeLimit(LIMITS.TOTP_USER, String(userId));
    const user = await User.findById(userId).select('+security.totpSecretEnc');
    if (!user?.security.totpEnabled) return false;

    let result;
    if (/^\d{6}$/.test(code)) {
        const step = matchStep(decrypt(user.security.totpSecretEnc, userId), code);
        if (step === null) return false;
        result = await User.updateOne(
            { _id: userId, $or: [{ 'security.totpLastStep': { $exists: false } }, { 'security.totpLastStep': { $lt: step } }] },
            { 'security.totpLastStep': step },
        );
    } else {
        const hash = hashBackup(userId, code);
        result = await User.updateOne(
            { _id: userId, 'security.backupCodeHashes': hash },
            { $pull: { 'security.backupCodeHashes': hash } },
        );
    }
    if (result.modifiedCount !== 1) return false;
    await resetLimit(LIMITS.TOTP_USER, String(userId));
    return true;
};

/** Khóa mới nằm trên Redis cho đến khi người dùng nhập đúng mã đầu tiên; bỏ dở thì tự mất. */
export const beginTotpSetup = async ({ user, sessionId }) => {
    const secret = generateSecret({ crypto: otpCrypto });
    await redisClient().set(setupKey(sessionId), encrypt(secret, user._id), { EX: TOTP.SETUP_TTL });
    const uri = generateURI({ issuer: env.mail.appName, label: user.email, secret, algorithm: 'sha1', digits: TOTP.LENGTH, period: TOTP.PERIOD });
    return { secret, qrCode: await QRCode.toDataURL(uri), expiresIn: TOTP.SETUP_TTL };
};

export const confirmTotpSetup = async ({ user, sessionId, code }) => {
    const encrypted = await redisClient().get(setupKey(sessionId));
    if (!encrypted) throw flowExpired();
    await consumeLimit(LIMITS.TOTP_USER, String(user._id));

    const step = matchStep(decrypt(encrypted, user._id), code);
    if (step === null) throw new AppError(400, 'INVALID_CODE', 'Mã xác thực không đúng');

    const { codes, hashes } = createBackupCodes(user._id);
    const result = await User.updateOne({ _id: user._id, 'security.totpEnabled': { $ne: true } }, {
        'security.totpEnabled': true,
        'security.totpSecretEnc': encrypted,
        'security.totpLastStep': step,
        'security.backupCodeHashes': hashes,
    });
    if (result.modifiedCount !== 1) throw new AppError(409, 'TOTP_ALREADY_ENABLED', 'TOTP đã được kích hoạt');
    await redisClient().del(setupKey(sessionId));
    await resetLimit(LIMITS.TOTP_USER, String(user._id));
    return codes;
};

export const disableTotp = (userId) => User.updateOne({ _id: userId }, {
    $set: { 'security.totpEnabled': false },
    $unset: { 'security.totpSecretEnc': '', 'security.totpLastStep': '', 'security.backupCodeHashes': '' },
});

export const regenerateBackupCodes = async (userId) => {
    const { codes, hashes } = createBackupCodes(userId);
    await User.updateOne({ _id: userId, 'security.totpEnabled': true }, { 'security.backupCodeHashes': hashes });
    return codes;
};
