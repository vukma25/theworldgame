import { createDuel, step } from './engine.js';
import { TICK_RATE } from './world.js';
import { TICKS_PER_PACKET, pack } from './wire.js';

/**
 * Các trận đang đánh, nằm trong bộ nhớ của server này vì mỗi giây có 60 lượt. Client chỉ gửi phím đang giữ, mọi vị trí,
 * phát bắn và sát thương đều tính ở đây. Server khởi động lại thì trận mất, module match sẽ hủy trận mà không tính điểm.
 */
const arenas = new Map();
const TICK_MS = 1000 / TICK_RATE;
/** Server khựng lâu hơn mức này thì trận chậm lại chứ không chạy bù. */
const MAX_CATCH_UP = 12;
/** Phím đang chờ xử lý, quá mức này thì bỏ bớt phím cũ để độ trễ không dồn lên mãi. */
const MAX_QUEUE = 12;
/** Mất tin từ client quá ngần này lượt thì coi như đã nhả hết phím. */
const SILENT_TICKS = 15;
/** Những sự kiện client không tự đoán trước được. */
const SENT_EVENTS = new Set(['damage', 'kill', 'blocked', 'pickup', 'fury']);

let onEnd = async () => {};
/** Module match đăng ký để ghi kết quả. Nhận { id, winner, reason, scores }. */
export const onArenaEnd = (listener) => { onEnd = listener; };

const release = (seat) => Object.assign(seat, { socket: null, queue: [], keys: 0 });

const send = (arena) => {
    const { game, seats, events } = arena;
    const packet = { ...pack(game), keys: seats.map(({ keys }) => keys), events };
    seats.forEach(({ socket, ack }) => socket?.emit('tank:state', { ...packet, ack }));
    arena.events = [];
};

const advance = (arena) => {
    const { game, seats } = arena;
    for (const seat of seats) {
        const next = seat.queue.shift();
        if (next) Object.assign(seat, { ack: next.seq, keys: next.keys, silent: 0 });
        else {
            seat.silent += 1;
            if (seat.silent > SILENT_TICKS) seat.keys = 0;
        }
    }
    step(game, { [game.tanks[0].id]: seats[0].keys, [game.tanks[1].id]: seats[1].keys });
    arena.events.push(...game.events.filter(({ type }) => SENT_EVENTS.has(type)));
    if (game.isOver || game.tick % TICKS_PER_PACKET === 0) send(arena);
};

const RETRY_MS = [1000, 3000, 10_000];
/** Ghi kết quả. Redis hay database lỗi thì thử lại vài lần. */
const report = async (outcome, attempt = 0) => {
    try {
        await onEnd(outcome);
    } catch (error) {
        console.error('[tank] Chưa ghi được kết quả:', error.message);
        if (attempt < RETRY_MS.length) setTimeout(() => report(outcome, attempt + 1), RETRY_MS[attempt]).unref();
    }
};

let timer = null;
const runAll = () => {
    const now = performance.now();
    for (const arena of arenas.values()) {
        let due = Math.floor((now - arena.last) / TICK_MS);
        if (due > MAX_CATCH_UP) {
            due = MAX_CATCH_UP;
            arena.last = now - due * TICK_MS;
        }
        arena.last += due * TICK_MS;
        for (; due > 0 && !arena.game.isOver; due -= 1) advance(arena);
        if (arena.game.isOver) {
            // Còn giữ sân tới khi kết quả được ghi xong, vì match dùng nó để biết trận chưa mất
            if (!arena.isReported) report({ id: arena.id, scores: arena.game.scores, ...arena.game.result });
            arena.isReported = true;
        }
    }
    if (!arenas.size) {
        clearInterval(timer);
        timer = null;
    }
};

/** Mở sân cho trận vừa đủ người. `players` theo thứ tự ghế. */
export const openArena = ({ id, seed, players }) => {
    if (arenas.has(id)) return;
    const seats = players.map(({ _id }) => ({ userId: String(_id), socket: null, queue: [], keys: 0, ack: 0, received: 0, silent: 0 }));
    arenas.set(id, { id, game: createDuel(seed), seats, events: [], last: performance.now(), isReported: false });
    timer ??= setInterval(runAll, TICK_MS).unref();
};
export const closeArena = (id) => { arenas.delete(id); };
export const arenaOf = (id) => arenas.get(id);
export const hasArena = (id) => arenas.has(id);
export const scoresIn = (id) => arenas.get(id)?.game.scores;

/** Vào sân. Mỗi người chỉ điều khiển từ một tab, tab vào sau được quyền. Trả về ghế, hoặc null nếu không có sân này. */
export const joinArena = (socket, userId, id) => {
    const arena = arenas.get(id);
    const seat = arena?.seats.find((item) => item.userId === userId);
    if (!seat) return null;
    if (seat.socket && seat.socket !== socket) seat.socket.emit('tank:replaced');
    // Client đếm phím lại từ đầu mỗi lần vào
    Object.assign(release(seat), { socket, ack: 0, received: 0 });
    return seat;
};

export const leaveArena = (socket, seat) => { if (seat.socket === socket) release(seat); };

/** Nhận phím của các lượt liên tiếp, lượt đầu có số `seq`. */
export const pushInput = (socket, seat, seq, buttons) => {
    if (seat.socket !== socket) return;
    buttons.forEach((keys, index) => {
        if (seq + index <= seat.received) return;
        seat.received = seq + index;
        seat.queue.push({ seq: seat.received, keys });
    });
    if (seat.queue.length > MAX_QUEUE) seat.queue.splice(0, seat.queue.length - MAX_QUEUE);
};
