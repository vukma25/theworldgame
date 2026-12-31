// Các file engine.js, world.js, ai.js, wire.js giống hệt nhau ở client/src/Pages/TankBattle và server/modules/tank, sửa một bên phải chép sang bên kia.
// Đóng gói trạng thái trận đấu tay đôi để gửi qua mạng 20 lần mỗi giây, nên chỉ gửi số, không gửi tên trường.
import { createDuel, setMap } from './engine.js'
import { BULLET_SPEED, TICK_RATE, cos, sin } from './world.js'

/** Server gửi trạng thái, client gửi phím, đều gộp ngần này lượt một lần. */
export const TICKS_PER_PACKET = 3

const TANK_FIELDS = ['x', 'y', 'angle', 'forward', 'strafe', 'hp', 'armor', 'shield', 'rage', 'fury', 'reload']
const round = (value) => Math.round(value * 100) / 100

export const pack = (game) => ({
    tick: game.tick,
    map: game.map,
    scores: game.scores,
    clock: game.clock,
    frozenUntil: game.frozenUntil,
    resetAt: game.resetAt,
    tanks: game.tanks.map((tank) => TANK_FIELDS.map((field) => round(tank[field]))),
    // Ghế của người bắn, vị trí, hướng, có phải chí mạng, bắn lúc đang cuồng nộ
    bullets: game.bullets.map(({ owner, x, y, angle, isCrit, isFury }) => [owner - 1, round(x), round(y), angle, isCrit ? 1 : 0, isFury ? 1 : 0]),
    items: game.items.map(({ id, type, x, y, endsAt }) => [id, type, round(x), round(y), endsAt]),
})

/** Ván ở client, chờ gói tin đầu tiên. */
export const createMirror = () => Object.assign(createDuel(0), { isMirror: true })

export const unpack = (game, data) => {
    const { tick, map, scores, clock, frozenUntil, resetAt } = data
    Object.assign(game, { tick, scores, clock, frozenUntil, resetAt })
    if (map !== game.map) setMap(game, map)
    data.tanks.forEach((values, seat) => {
        const tank = game.tanks[seat]
        TANK_FIELDS.forEach((field, index) => { tank[field] = values[index] })
        Object.assign(tank, { lastX: tank.x, lastY: tank.y, lastAngle: tank.angle })
    })
    game.bullets = data.bullets.map(([seat, x, y, angle, isCrit, isFury]) => ({
        owner: seat + 1, team: game.tanks[seat].team, x, y, lastX: x, lastY: y, angle,
        dx: (cos(angle) * BULLET_SPEED) / TICK_RATE, dy: (sin(angle) * BULLET_SPEED) / TICK_RATE,
        damage: 0, isCrit: Boolean(isCrit), isFury: Boolean(isFury),
    }))
    game.items = data.items.map(([id, type, x, y, endsAt]) => ({ id, type, x, y, endsAt }))
}
