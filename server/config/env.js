import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const MIN_SECRET_LENGTH = 32;
const isProd = process.env.NODE_ENV === 'production';

export const required = (name) => {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`Thiếu biến môi trường ${name}. Xem server/.env.example`);
    return value;
};

/** Khóa bí mật: không bao giờ có giá trị mặc định. Khóa ngắn bị từ chối ở production. */
const secret = (name) => {
    const value = required(name);
    if (value.length < MIN_SECRET_LENGTH) {
        const message = `${name} phải dài ít nhất ${MIN_SECRET_LENGTH} ký tự`;
        if (isProd) throw new Error(message);
        console.warn(`[env] ${message} (sẽ bị từ chối ở production)`);
    }
    return value;
};

const optional = (name, fallback = '') => process.env[name]?.trim() || fallback;

const port = Number(optional('PORT', '4000'));
// Địa chỉ mặc định theo môi trường, khớp với client/src/lib/serverUrl.js. CLIENT_URL và SERVER_URL có giá trị thì được ưu tiên.
const DEFAULT_URLS = isProd
    ? { client: 'https://theworldgame.vercel.app', server: 'https://theworldgame-server.onrender.com' }
    : { client: 'http://localhost:3000', server: `http://localhost:${port}` };
const clientOrigin = new URL(optional('CLIENT_URL', DEFAULT_URLS.client)).origin;
const serverUrl = (optional('SERVER_URL') || optional('BACKEND_URL', DEFAULT_URLS.server)).replace(/\/$/, '');

// Nếu quên đặt NODE_ENV khi deploy, địa chỉ https vẫn buộc cookie phải Secure.
const secureCookies = clientOrigin.startsWith('https:') || serverUrl.startsWith('https:') || isProd;

export const env = Object.freeze({
    isProd,
    port,
    clientOrigin,
    serverUrl,
    secureCookies,
    // Số lớp proxy đứng trước server. Sai số này thì rate limit theo IP mất tác dụng.
    trustProxy: Number(optional('TRUST_PROXY', isProd ? '1' : '0')),
    secrets: Object.freeze({
        access: secret('ACCESS_KEY'),
        refresh: secret('REFRESH_KEY'),
        totp: secret('TOTP_SECRET_KEY'),
    }),
    oauth: Object.freeze({
        google: { clientID: optional('GOOGLE_CLIENT_ID'), clientSecret: optional('GOOGLE_CLIENT_SECRET') },
        facebook: {
            clientID: optional('FACEBOOK_APP_ID'),
            clientSecret: optional('FACEBOOK_APP_SECRET'),
            graphAPIVersion: optional('FACEBOOK_GRAPH_VERSION', 'v23.0'),
        },
    }),
    mail: Object.freeze({ appName: optional('APP_NAME', 'TheWorldGame') }),
    // Không bắt buộc. Có khóa thì liên kết trong chat được tra thêm danh sách đen của Google.
    safeBrowsingKey: optional('SAFE_BROWSING_KEY'),
});

export const getMongoUri = () => optional('MONGODB_URI')
    || `mongodb+srv://${encodeURIComponent(required('DB_NAME'))}:${encodeURIComponent(required('DB_PASSWORD'))}@twg.cx9tbj4.mongodb.net/?appName=TWG`;

export default env;
