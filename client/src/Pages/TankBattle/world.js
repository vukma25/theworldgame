// Các file engine.js, world.js, ai.js, wire.js giống hệt nhau ở client/src/Pages/TankBattle và server/modules/tank, sửa một bên phải chép sang bên kia.
// Sân chơi, thông số xe, số ngẫu nhiên và hình học dùng chung cho luật chơi và xe máy.

export const TICK_RATE = 60
export const WIDTH = 1200
export const HEIGHT = 750
export const TANK_RADIUS = 23

/** Mỗi lượt, phím đang giữ của một xe được gộp thành một số. */
export const FORWARD = 1
export const BACK = 2
export const TURN_LEFT = 4
export const TURN_RIGHT = 8
export const STRAFE_LEFT = 16
export const STRAFE_RIGHT = 32
export const FIRE = 64
export const SKILL = 128

// Góc là số nguyên, một vòng 4096 nấc. Bảng sin làm tròn sẵn để mọi máy ra đúng một kết quả.
export const FULL_TURN = 4096
const SIN = Array.from({ length: FULL_TURN }, (_, i) => Math.round(Math.sin((i * 2 * Math.PI) / FULL_TURN) * 65536) / 65536)
export const sin = (angle) => SIN[angle & (FULL_TURN - 1)]
export const cos = (angle) => SIN[(angle + FULL_TURN / 4) & (FULL_TURN - 1)]
export const angleOf = (dx, dy) => Math.round((Math.atan2(dy, dx) * FULL_TURN) / (2 * Math.PI)) & (FULL_TURN - 1)
/** Phải xoay bao nhiêu nấc để từ góc `from` sang `to`, đi đường ngắn hơn. Dương là xoay phải. */
export const turnBetween = (from, to) => ((to - from + FULL_TURN * 1.5) & (FULL_TURN - 1)) - FULL_TURN / 2
export const degrees = (value) => Math.round((value * FULL_TURN) / 360)

export const ticks = (seconds) => Math.round(seconds * TICK_RATE)
export const secondsOf = (tickCount) => tickCount / TICK_RATE

/** speed, back, strafe: điểm ảnh mỗi giây; turn: độ mỗi giây; reload: giây giữa hai phát; crit: tỉ lệ chí mạng. */
export const TANKS = {
    // Bắn rất nhanh nên mỗi viên gây ít sát thương
    player: { hp: 300, speed: 190, back: 130, strafe: 140, turn: 170, reload: 0.15, damage: 9, crit: 0.15 },
    light: { hp: 55, speed: 150, back: 100, strafe: 90, turn: 130, reload: 0.4, damage: 5, crit: 0.08, range: 260, points: 10 },
    medium: { hp: 110, speed: 105, back: 70, strafe: 60, turn: 100, reload: 0.35, damage: 6, crit: 0.08, range: 340, points: 20 },
    heavy: { hp: 240, speed: 65, back: 45, strafe: 30, turn: 70, reload: 0.3, damage: 9, crit: 0.1, range: 420, points: 40 },
}
export const BULLET_SPEED = 640

/** Số ngẫu nhiên lặp lại được (mulberry32), chỉ dùng phép tính số nguyên nên mọi máy ra kết quả như nhau. */
export const nextRandom = (game) => {
    game.random = (game.random + 0x6D2B79F5) | 0
    let t = Math.imul(game.random ^ (game.random >>> 15), 1 | game.random)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const randomBetween = (game, min, max) => min + nextRandom(game) * (max - min)

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max)
export const distance = (ax, ay, bx, by) => Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2)

/** Đẩy một hình tròn ra khỏi vật cản. Trả về null nếu không chạm, hoặc vị trí mới. */
export const pushOut = (x, y, radius, obstacle) => {
    if (obstacle.r) {
        const gap = distance(x, y, obstacle.x, obstacle.y)
        const need = radius + obstacle.r
        if (gap >= need) return null
        return gap ? [obstacle.x + ((x - obstacle.x) * need) / gap, obstacle.y + ((y - obstacle.y) * need) / gap] : [x + need, y]
    }
    const { x: left, y: top, w, h } = obstacle
    const [nearX, nearY] = [clamp(x, left, left + w), clamp(y, top, top + h)]
    const gap = distance(x, y, nearX, nearY)
    if (gap >= radius) return null
    if (gap) return [nearX + ((x - nearX) * radius) / gap, nearY + ((y - nearY) * radius) / gap]
    // Tâm lọt hẳn vào trong: ra theo cạnh gần nhất
    const exits = [[x - left, left - radius, y], [left + w - x, left + w + radius, y], [y - top, x, top - radius], [top + h - y, x, top + h + radius]]
    const [, outX, outY] = exits.reduce((best, exit) => (exit[0] < best[0] ? exit : best))
    return [outX, outY]
}
export const isBlocked = (game, x, y, radius) => game.obstacles.some((obstacle) => pushOut(x, y, radius, obstacle))

/** Đoạn thẳng bắt đầu chạm hình tròn ở phần nào của đoạn (0 đến 1), hoặc Infinity. */
export const hitCircle = (x, y, dx, dy, cx, cy, radius) => {
    const [fx, fy] = [x - cx, y - cy]
    const c = fx * fx + fy * fy - radius * radius
    if (c <= 0) return 0
    const a = dx * dx + dy * dy
    const b = fx * dx + fy * dy
    const inside = b * b - a * c
    if (!a || b >= 0 || inside < 0) return Infinity
    const at = (-b - Math.sqrt(inside)) / a
    return at <= 1 ? at : Infinity
}

const hitBox = (x, y, dx, dy, { x: left, y: top, w, h }, margin) => {
    let [enter, leave] = [0, 1]
    for (const [from, delta, min, max] of [[x, dx, left - margin, left + w + margin], [y, dy, top - margin, top + h + margin]]) {
        if (!delta) {
            if (from < min || from > max) return Infinity
        } else {
            const [a, b] = [(min - from) / delta, (max - from) / delta]
            enter = Math.max(enter, Math.min(a, b))
            leave = Math.min(leave, Math.max(a, b))
        }
    }
    return enter <= leave ? enter : Infinity
}

/** Vật cản đầu tiên trên đoạn thẳng nằm ở phần nào của đoạn, Infinity nếu thông suốt. */
export const firstObstacle = (game, x, y, dx, dy, margin) => game.obstacles.reduce((nearest, obstacle) => Math.min(
    nearest,
    obstacle.r ? hitCircle(x, y, dx, dy, obstacle.x, obstacle.y, obstacle.r + margin) : hitBox(x, y, dx, dy, obstacle, margin),
), Infinity)
