import { z } from 'zod';
import { bindEvents } from '../../shared/socketEvents.js';
import { startTicker } from '../../shared/ticker.js';
import { POOL_NAMES } from './pools.js';
import { getState, joinQueue, keepTickets, leaveQueue, markReady, pause, resume, runMatchmaker } from './service.js';

const LIMIT = { name: 'matchmaking-user', limit: 60, windowSec: 60 };
const KEEP_EVERY = 10; // nhịp

/** Trạng thái mới luôn đi qua `match:state`, không nằm trong trả lời. */
const EVENTS = {
    'queue:join': [z.object({ pool: z.enum(POOL_NAMES) }), (userId, { pool }) => joinQueue(userId, pool)],
    'queue:leave': [z.any(), (userId) => leaveQueue(userId)],
    'match:ready': [z.object({ matchId: z.string().min(1).max(64) }), (userId, { matchId }) => markReady(userId, matchId)],
};

export const attachMatchmaking = (io, socket) => {
    const userId = socket.user._id.toString();
    bindEvents(socket, EVENTS, LIMIT);

    socket.on('disconnect', async () => {
        try {
            // Còn tab khác đang mở thì vẫn chờ như thường
            if (!(await io.in(userId).fetchSockets()).length) await pause(userId);
        } catch { /* Redis lỗi thì vé cũng tự hết hạn */ }
    });

    resume(userId)
        .then(() => getState(userId))
        .then((state) => socket.emit('match:state', state))
        .catch((error) => console.error('[matchmaking] Không lấy được trạng thái:', error.message));
};

/** Nhiều server cùng chạy cũng không sao vì mỗi lần ghép là một script. */
export const startMatchmaker = (io) => {
    let count = 0;
    return startTicker('matchmaking', 1000, async () => {
        if (count % KEEP_EVERY === 0) await keepTickets((id) => io.sockets.adapter.rooms.has(id));
        count += 1;
        await runMatchmaker();
    });
};
