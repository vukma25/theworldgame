import { z } from 'zod';
import { AppError } from './errors.js';
import { consumeLimit } from './rateLimit.js';

const toReply = (error) => {
    if (error instanceof AppError) return { ok: false, code: error.code, message: error.message };
    if (error instanceof z.ZodError) return { ok: false, code: 'BAD_REQUEST', message: 'Yêu cầu không hợp lệ' };
    console.error('[socket]', error);
    return { ok: false, code: 'INTERNAL', message: 'Dịch vụ đang bận hoặc đang bảo trì, vui lòng thử lại sau' };
};

/** Gắn các sự kiện { tên: [schema, (userId, payload) => ...] }. Client nhận trả lời { ok, code?, message? }. */
export const bindEvents = (socket, events, limit) => {
    const userId = socket.user._id.toString();
    for (const [event, [schema, action]] of Object.entries(events)) {
        socket.on(event, async (...args) => {
            const reply = typeof args.at(-1) === 'function' ? args.pop() : () => {};
            try {
                const payload = schema.parse(args[0]);
                await consumeLimit(limit, userId);
                await action(userId, payload);
                reply({ ok: true });
            } catch (error) {
                reply(toReply(error));
            }
        });
    }
};
