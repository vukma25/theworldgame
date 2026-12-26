import { hmac, randomToken } from '../../../shared/crypto.js';
import { redisClient, runScript } from '../../../shared/redisScript.js';
import { OTP, STAGE, TTL } from '../constants.js';
import { flowExpired, invalidCode, tooManyAttempts } from '../errors.js';

/**
 * Luồng xác thực đang dở (đăng ký, đăng nhập, quên mật khẩu...), lưu trên Redis.
 * Trình duyệt chỉ giữ một token ngẫu nhiên trong cookie HttpOnly. Mỗi bước thành công sẽ xóa
 * luồng cũ và tạo luồng mới, nên không thể nhảy bước hay dùng lại một bước đã qua.
 */
const keyOf = (token) => `auth:flow:${hmac('flow', token)}`;
const hashOtp = (token, code) => hmac('otp', `${keyOf(token)}:${code}`);

// Tăng bộ đếm TRƯỚC khi so sánh, trong một lệnh nguyên tử, nên gửi song song cũng không vượt được 5 lần.
const VERIFY_OTP = `
if redis.call('HGET', KEYS[1], 'stage') ~= ARGV[1] then return { -1, 0 } end
local n = redis.call('HINCRBY', KEYS[1], 'attempts', 1)
local max = tonumber(ARGV[3])
if n <= max and redis.call('HGET', KEYS[1], 'otpHash') == ARGV[2] then
  redis.call('DEL', KEYS[1])
  return { 1, 0 }
end
if n >= max then redis.call('DEL', KEYS[1]) end
return { 0, math.max(0, max - n) }`;

const COUNT_ATTEMPT = `
if redis.call('HGET', KEYS[1], 'stage') ~= ARGV[1] then return -1 end
local n = redis.call('HINCRBY', KEYS[1], 'attempts', 1)
if n > tonumber(ARGV[2]) then redis.call('DEL', KEYS[1]) return -1 end
return n`;

const CONSUME = `
if redis.call('HGET', KEYS[1], 'stage') ~= ARGV[1] then return 0 end
return redis.call('DEL', KEYS[1])`;

const REPLACE_OTP = `
if redis.call('HGET', KEYS[1], 'stage') ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'otpHash', ARGV[2], 'sentAt', ARGV[3])
return 1`;

export const createFlow = async ({ purpose, stage, data = {}, otp = null, token = randomToken(), ttl = TTL.FLOW }) => {
    const key = keyOf(token);
    await redisClient().multi()
        .del(key)
        .hSet(key, {
            purpose,
            stage,
            data: JSON.stringify(data),
            attempts: '0',
            sentAt: String(Date.now()),
            // Không có OTP (luồng mồi cho email không tồn tại) thì không mã nào khớp được.
            otpHash: otp ? hashOtp(token, otp) : '',
        })
        .expire(key, ttl)
        .exec();
    return readFlow(token);
};

export const readFlow = async (token) => {
    if (!token) return null;
    const key = keyOf(token);
    const [raw, ttl] = await Promise.all([redisClient().hGetAll(key), redisClient().ttl(key)]);
    if (!raw?.stage || ttl <= 0) return null;
    return {
        token,
        purpose: raw.purpose,
        stage: raw.stage,
        data: JSON.parse(raw.data),
        attemptsLeft: Math.max(0, OTP.MAX_ATTEMPTS - Number(raw.attempts)),
        expiresIn: ttl,
        resendIn: Math.max(0, OTP.RESEND_COOLDOWN - Math.floor((Date.now() - Number(raw.sentAt)) / 1000)),
    };
};

export const requireFlow = async (token, { purpose, stage } = {}) => {
    const flow = await readFlow(token);
    if (!flow || (purpose && flow.purpose !== purpose) || (stage && flow.stage !== stage)) throw flowExpired();
    return flow;
};

/** Đúng mã: luồng bị xóa ngay (mã chỉ dùng một lần). Sai lần thứ 5: luồng bị hủy. */
export const verifyFlowOtp = async (flow, code) => {
    const [status, left] = (await runScript(
        VERIFY_OTP, [keyOf(flow.token)], [STAGE.EMAIL_OTP, hashOtp(flow.token, code), OTP.MAX_ATTEMPTS],
    )).map(Number);
    if (status === 1) return;
    if (status === -1) throw flowExpired();
    throw left > 0 ? invalidCode(left) : tooManyAttempts();
};

export const countFlowAttempt = async (flow) => {
    const attempt = Number(await runScript(COUNT_ATTEMPT, [keyOf(flow.token)], [flow.stage, OTP.MAX_ATTEMPTS]));
    if (attempt < 0) throw flowExpired();
    return OTP.MAX_ATTEMPTS - attempt;
};

export const consumeFlow = async (flow) => {
    if (Number(await runScript(CONSUME, [keyOf(flow.token)], [flow.stage])) !== 1) throw flowExpired();
};

export const replaceFlowOtp = async (flow, otp) => {
    const hash = otp ? hashOtp(flow.token, otp) : '';
    if (Number(await runScript(REPLACE_OTP, [keyOf(flow.token)], [STAGE.EMAIL_OTP, hash, Date.now()])) !== 1) throw flowExpired();
};

export const deleteFlow = async (token) => {
    if (token) await redisClient().del(keyOf(token));
};
