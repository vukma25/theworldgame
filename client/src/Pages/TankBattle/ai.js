// Các file engine.js, world.js, ai.js, wire.js giống hệt nhau ở client/src/Pages/TankBattle và server/modules/tank, sửa một bên phải chép sang bên kia.
import {
    BACK, BULLET_SPEED, FIRE, FORWARD, HEIGHT, STRAFE_LEFT, STRAFE_RIGHT, TANKS, TANK_RADIUS, TICK_RATE, TURN_LEFT, TURN_RIGHT, WIDTH,
    angleOf, cos, degrees, firstObstacle, isBlocked, nextRandom, randomBetween, sin, turnBetween,
} from './world.js'

const CELL = 30
const COLUMNS = WIDTH / CELL
const ROWS = HEIGHT / CELL
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
/** Lệch hướng dưới mức này thì bắn (khoảng 6 độ), dưới một phần tám vòng thì vừa xoay vừa tiến. */
const FIRE_ANGLE = 68
const DRIVE_ANGLE = 512

const clampCell = (value, count) => Math.min(Math.max(Math.floor(value / CELL), 0), count - 1)
const cellAt = (x, y) => clampCell(y, ROWS) * COLUMNS + clampCell(x, COLUMNS)

/** Khoảng cách từ mọi ô tới ô của mục tiêu, tính một lần cho tất cả xe máy và chỉ tính lại khi mục tiêu sang ô khác. */
const flowTo = (game, target) => {
    const goal = cellAt(target.x, target.y)
    game.walls ??= Array.from({ length: COLUMNS * ROWS }, (_, cell) => (
        isBlocked(game, ((cell % COLUMNS) + 0.5) * CELL, (Math.floor(cell / COLUMNS) + 0.5) * CELL, TANK_RADIUS)
    ))
    if (game.flow?.goal === goal) return game.flow.distances
    const distances = new Array(COLUMNS * ROWS).fill(Infinity)
    distances[goal] = 0
    const queue = [goal]
    for (let head = 0; head < queue.length; head += 1) {
        const cell = queue[head]
        const [column, row] = [cell % COLUMNS, Math.floor(cell / COLUMNS)]
        for (const [dx, dy] of SIDES) {
            const [nextColumn, nextRow] = [column + dx, row + dy]
            if (nextColumn < 0 || nextRow < 0 || nextColumn >= COLUMNS || nextRow >= ROWS) continue
            const next = nextRow * COLUMNS + nextColumn
            if (game.walls[next] || distances[next] !== Infinity) continue
            distances[next] = distances[cell] + 1
            queue.push(next)
        }
    }
    game.flow = { goal, distances }
    return distances
}

/** Hướng cần đi để vòng qua vật cản tới mục tiêu. */
const routeTo = (game, tank, target) => {
    const distances = flowTo(game, target)
    const [column, row] = [clampCell(tank.x, COLUMNS), clampCell(tank.y, ROWS)]
    const at = (dx, dy) => {
        const [c, r] = [column + dx, row + dy]
        return c < 0 || r < 0 || c >= COLUMNS || r >= ROWS ? Infinity : distances[r * COLUMNS + c]
    }
    let [best, bestStep] = [Infinity, null]
    const consider = (step) => {
        if (at(...step) < best) [best, bestStep] = [at(...step), step]
    }
    // Đi chéo chỉ khi hai ô kề đều trống, để không cọ vào góc
    CORNERS.filter(([dx, dy]) => at(dx, 0) !== Infinity && at(0, dy) !== Infinity).forEach(consider)
    SIDES.forEach(consider)
    if (!bestStep) return angleOf(target.x - tank.x, target.y - tank.y)
    return angleOf((column + bestStep[0] + 0.5) * CELL - tank.x, (row + bestStep[1] + 0.5) * CELL - tank.y)
}

/** Đồng đội đứng trước nòng súng thì khoan bắn. */
const isAllyAhead = (game, tank, range) => game.tanks.some((ally) => {
    if (ally === tank || ally.team !== tank.team) return false
    const [dx, dy] = [ally.x - tank.x, ally.y - tank.y]
    const ahead = dx * cos(tank.angle) + dy * sin(tank.angle)
    const aside = Math.abs(dy * cos(tank.angle) - dx * sin(tank.angle))
    return ahead > 0 && ahead < range && aside < TANK_RADIUS + 4
})

const steer = (turn, tank) => {
    // Lệch ít hơn một nhịp xoay thì thôi, không là xe lắc qua lắc lại
    const stepAngle = degrees(TANKS[tank.type].turn / TICK_RATE)
    if (Math.abs(turn) <= stepAngle) return 0
    return turn > 0 ? TURN_RIGHT : TURN_LEFT
}

/** Xe máy cũng bấm phím như người chơi: tìm đường tới khi thấy mục tiêu, rồi giữ khoảng cách, lách ngang và bắn từng loạt. */
export const think = (game, tank) => {
    if (tank.isEntering) return FORWARD
    const target = game.tanks.find(({ team, hp }) => team !== tank.team && hp > 0)
    if (!target) return 0
    tank.mind ??= { strafe: 0, strafeUntil: 0, error: 0, errorUntil: 0, isFiring: false, burstUntil: 0 }
    const { mind } = tank

    const [dx, dy] = [target.x - tank.x, target.y - tank.y]
    const range = Math.sqrt(dx * dx + dy * dy)
    if (firstObstacle(game, tank.x, tank.y, dx, dy, 4) !== Infinity) {
        const turn = turnBetween(tank.angle, routeTo(game, tank, target))
        return steer(turn, tank) | (Math.abs(turn) < DRIVE_ANGLE ? FORWARD : 0)
    }

    if (game.tick >= mind.strafeUntil) {
        mind.strafe = [0, STRAFE_LEFT, STRAFE_RIGHT][Math.floor(nextRandom(game) * 3)]
        mind.strafeUntil = game.tick + randomBetween(game, 0.7, 1.8) * TICK_RATE
    }
    if (game.tick >= mind.errorUntil) {
        // Ngắm lệch ngẫu nhiên vài độ, các đợt sau ngắm chuẩn dần
        mind.error = randomBetween(game, -1, 1) * Math.max(110 - game.wave * 5, 50)
        mind.errorUntil = game.tick + randomBetween(game, 0.4, 0.9) * TICK_RATE
    }
    if (game.tick >= mind.burstUntil) {
        mind.isFiring = !mind.isFiring
        mind.burstUntil = game.tick + (mind.isFiring ? randomBetween(game, 0.9, 1.6) : randomBetween(game, 0.6, 1.2)) * TICK_RATE
    }

    // Đón đầu mục tiêu đang chạy, nhưng chỉ đón một nửa để còn né được
    const lead = (range / BULLET_SPEED) * TICK_RATE * 0.5
    const aim = angleOf(dx + (target.x - target.lastX) * lead, dy + (target.y - target.lastY) * lead) + Math.round(mind.error)
    const turn = turnBetween(tank.angle, aim)
    const { range: preferred } = TANKS[tank.type]

    let buttons = steer(turn, tank) | mind.strafe
    if (range > preferred && Math.abs(turn) < DRIVE_ANGLE) buttons |= FORWARD
    if (range < preferred * 0.5) buttons |= BACK
    if (mind.isFiring && Math.abs(turn) < FIRE_ANGLE && !isAllyAhead(game, tank, range)) buttons |= FIRE
    return buttons
}
