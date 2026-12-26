import { isIPv6 } from 'net';
import { hmac } from './crypto.js';
import { AppError } from './errors.js';
import { redisClient, runScript } from './redisScript.js';

const INCREMENT = `
local n = redis.call('INCR', KEYS[1])
if redis.call('TTL', KEYS[1]) < 0 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { n, redis.call('TTL', KEYS[1]) }`;

const keyOf = (name, subject) => `rl:${name}:${hmac('rate-limit', subject)}`;

export const consumeLimit = async ({ name, limit, windowSec }, subject) => {
    const [count, ttl] = await runScript(INCREMENT, [keyOf(name, subject)], [windowSec]);
    if (Number(count) > limit) {
        throw new AppError(429, 'RATE_LIMITED', 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau.', { retryAfter: Number(ttl) });
    }
    return Number(count);
};

export const resetLimit = ({ name }, subject) => redisClient().del(keyOf(name, subject));

/** Một người dùng IPv6 sở hữu cả dải /64, nên phải gom về /64 mới giới hạn được. */
export const clientIp = (req) => {
    const ip = (req.ip || 'unknown').replace(/^::ffff:/, '');
    if (!isIPv6(ip)) return ip;
    const [head, tail = ''] = ip.split('::');
    const left = head ? head.split(':') : [];
    const right = tail ? tail.split(':') : [];
    const zeros = ip.includes('::') ? Array(Math.max(0, 8 - left.length - right.length)).fill('0') : [];
    return `${[...left, ...zeros, ...right].slice(0, 4).join(':')}::/64`;
};

export const byIp = clientIp;
export const byUser = (req) => req.user?._id?.toString();
export const byEmail = (req) => (typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : null);
export const byIpAndEmail = (req) => (byEmail(req) ? `${clientIp(req)}|${byEmail(req)}` : null);

/**
 * Middleware giới hạn tần suất, đếm chung trên Redis nên đúng cả khi chạy nhiều instance.
 * failOpen chỉ dành cho API không nhạy cảm: Redis lỗi thì vẫn cho qua.
 */
export const rateLimit = ({ by = byIp, failOpen = false, ...rule }) => async (req, res, next) => {
    const subject = by(req);
    if (subject) {
        try {
            await consumeLimit(rule, subject);
        } catch (error) {
            const isLimited = error instanceof AppError && error.status === 429;
            if (isLimited || !failOpen) throw error;
        }
    }
    next();
};
