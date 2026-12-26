import { AppError } from './errors.js';
import { redisClient, runScript } from './redisScript.js';

/**
 * Ván đang chơi do server giữ trong Redis: { id, result, ...trạng thái riêng của game }.
 * result khác null nghĩa là ván đã xong và không đổi được nữa.
 */
const MAX_ATTEMPTS = 5;

/** Chỉ ghi nếu ván chưa bị yêu cầu khác thay đổi kể từ lúc đọc. ARGV[1] rỗng: ván phải chưa tồn tại. */
const REPLACE = `
if (redis.call('GET', KEYS[1]) or '') ~= ARGV[1] then return 0 end
if ARGV[3] == '' then redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
else redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3]) end
return 1`;

const read = async (key) => {
    const raw = await redisClient().get(key);
    return { raw: raw ?? '', game: raw ? JSON.parse(raw) : null };
};

/** Mở ván mới, bỏ ván cũ nếu có. */
export const createGame = (key, game, ttlSec) => redisClient().set(key, JSON.stringify(game), { EX: ttlSec });

/** Lấy ván đang có; `decide(ván cũ)` trả về ván mới để thay thế, hoặc null để giữ ván cũ. */
export const resumeOrCreate = async (key, ttlSec, decide) => {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        const { raw, game } = await read(key);
        const next = await decide(game);
        if (!next) return game;
        if (await runScript(REPLACE, [key], [raw, JSON.stringify(next), ttlSec])) return next;
    }
    throw new AppError(409, 'GAME_BUSY', 'Thao tác quá nhanh, vui lòng thử lại');
};

/** Đọc ván, để `change` sửa rồi ghi lại. Ván đã xong thì trả về nguyên trạng, không gọi `change`. */
export const updateGame = async (key, gameId, change) => {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        const { raw, game } = await read(key);
        if (game?.id !== gameId) throw new AppError(404, 'GAME_NOT_FOUND', 'Ván này đã hết hạn hoặc bạn đã mở ván khác');
        if (game.result) return { game };
        const value = change(game);
        if (await runScript(REPLACE, [key], [raw, JSON.stringify(game), ''])) return { game, value };
    }
    throw new AppError(409, 'GAME_BUSY', 'Thao tác quá nhanh, vui lòng thử lại');
};
