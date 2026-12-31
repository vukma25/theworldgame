import { z } from 'zod';
import { joinArena, leaveArena, pushInput } from './arena.js';

const target = z.object({ matchId: z.string().min(1).max(64) });
const input = z.object({ seq: z.number().int().min(1), buttons: z.array(z.number().int().min(0).max(255)).min(1).max(30) });

/**
 * Phím bấm tới 20 lần mỗi giây nên không đi qua bindEvents (mỗi tin một lần hỏi Redis). Gửi dồn dập cũng không được lợi gì:
 * mỗi lượt server chỉ dùng một phím, phần thừa bị bỏ.
 */
export const attachArena = (socket) => {
    const userId = socket.user._id.toString();
    let seat = null;
    const leave = () => {
        if (seat) leaveArena(socket, seat);
        seat = null;
    };
    socket.on('tank:join', (payload, reply) => {
        leave();
        const { success, data } = target.safeParse(payload);
        seat = success ? joinArena(socket, userId, data.matchId) : null;
        if (typeof reply === 'function') reply({ ok: Boolean(seat) });
    });
    socket.on('tank:input', (payload) => {
        const { success, data } = input.safeParse(payload);
        if (success && seat) pushInput(socket, seat, data.seq, data.buttons);
    });
    socket.on('tank:leave', leave);
    socket.on('disconnect', leave);
};
