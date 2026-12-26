import redis from '../services/redisService.js';
import { AppError } from './errors.js';

/** Lấy Redis client; Redis chết thì trả 503 thay vì bỏ qua kiểm tra bảo mật. */
export const redisClient = () => {
    try {
        return redis.getRedisClient();
    } catch {
        throw new AppError(503, 'UNAVAILABLE', 'Dịch vụ tạm thời gián đoạn, vui lòng thử lại sau');
    }
};

export const runScript = (script, keys, args = []) => redisClient()
    .eval(script, { keys, arguments: args.map(String) });
