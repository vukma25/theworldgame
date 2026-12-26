import crypto from 'crypto';
import env from '../config/env.js';

const subkeys = new Map();

/** Mỗi mục đích dùng một khóa con riêng, nên giá trị của mục đích này vô dụng ở mục đích khác. */
const deriveKey = (master, purpose) => {
    const id = `${master}|${purpose}`;
    if (!subkeys.has(id)) {
        subkeys.set(id, Buffer.from(crypto.hkdfSync('sha256', env.secrets[master], 'theworldgame', purpose, 32)));
    }
    return subkeys.get(id);
};

export const hmac = (purpose, value) => crypto
    .createHmac('sha256', deriveKey('refresh', purpose))
    .update(String(value))
    .digest('base64url');

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

export const randomDigits = (length) => crypto.randomInt(0, 10 ** length).toString().padStart(length, '0');

export const safeEqual = (a, b) => {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && crypto.timingSafeEqual(left, right);
};

/** AES-256-GCM. `context` (vd. id người dùng) gắn bản mã với chủ của nó, chép sang tài khoản khác sẽ hỏng. */
export const encrypt = (plain, context) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey('totp', 'totp-secret'), iv);
    cipher.setAAD(Buffer.from(String(context)));
    const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return ['v1', iv, cipher.getAuthTag(), body]
        .map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
        .join('.');
};

export const decrypt = (payload, context) => {
    const [version, iv, tag, body] = String(payload).split('.');
    if (version !== 'v1' || !iv || !tag || !body) throw new Error('INVALID_CIPHERTEXT');
    const decipher = crypto.createDecipheriv(
        'aes-256-gcm', deriveKey('totp', 'totp-secret'), Buffer.from(iv, 'base64url'), { authTagLength: 16 },
    );
    decipher.setAAD(Buffer.from(String(context)));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8');
};
