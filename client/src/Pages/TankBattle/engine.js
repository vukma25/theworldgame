// Các file engine.js, world.js, ai.js, wire.js giống hệt nhau ở client/src/Pages/TankBattle và server/modules/tank, sửa một bên phải chép sang bên kia.
// Luật chơi thuần, không đụng tới giao diện hay thời gian thực: cùng mã khởi tạo và cùng chuỗi phím thì luôn ra cùng một ván.
// Trận online do server chạy bằng chính file này; client cũng chạy nó để đoán trước trong lúc chờ server.
import { think } from './ai.js'
import {
    BACK, BULLET_SPEED, FIRE, FORWARD, FULL_TURN, HEIGHT, SKILL, STRAFE_LEFT, STRAFE_RIGHT, TANKS, TANK_RADIUS, TICK_RATE, TURN_LEFT, TURN_RIGHT, WIDTH,
    clamp, cos, degrees, distance, firstObstacle, hitCircle, isBlocked, nextRandom, pushOut, randomBetween, sin, ticks,
} from './world.js'

const MUZZLE = 38
const BULLET_RADIUS = 3
const ACCELERATION = 700
export const CRIT_MULTIPLIER = 2

/** Đạn nổ vào vật cản gây sát thương lan, xuyên qua cả vật cản: càng sát chỗ nổ càng đau, tối đa bằng ngần này đòn trực diện. */
export const SPLASH_RADIUS = 60
export const SPLASH_RATIO = 0.6

export const MAX_RAGE = 100
const RAGE = { hit: 1.5, splash: 0.5, kill: 12 }
const FURY = { seconds: 8, reload: 0.5, damage: 1.4, speed: 1.2, crit: 0.2 }
export const FURY_TICKS = ticks(FURY.seconds)

export const ITEM_TYPES = ['rage', 'armor', 'shield']
const ITEM_RADIUS = 18
const ITEM_RAGE = 40
const ITEM_ARMOR = 90
export const MAX_ARMOR = 150
export const SHIELD_TICKS = ticks(5)
export const ITEM_TICKS = ticks(18)
const MAX_ITEMS = 3

const REST_TICKS = ticks(3)
const WARNING_TICKS = ticks(1.2)
const WAVE_HEAL = 0.25

/** Đấu tay đôi: hạ đối thủ đủ ngần này lần thì thắng, hết giờ thì ai hạ được nhiều hơn thắng. */
export const DUEL_WINS = 3
export const DUEL_TICKS = ticks(240)
export const COUNTDOWN_TICKS = ticks(3)
const RESPAWN_TICKS = ticks(2)
/** Máu nhiều hơn khi chơi với máy, để một lượt đấu không xong quá nhanh. */
const DUEL_STRENGTH = 4 / 3

// Vật cản không bao giờ vỡ. Khối hộp có góc trên trái x, y và cỡ w, h; tảng đá có tâm x, y và bán kính r.
// Chừa trống quanh mép để xe địch luôn vào được, và giữa hai vật cản luôn đủ rộng cho một xe.
const box = (x, y, w, h) => ({ x, y, w, h })
const rock = (x, y, r) => ({ x, y, r })
export const MAPS = [
    [
        box(240, 160, 130, 36), box(830, 160, 130, 36), box(240, 554, 130, 36), box(830, 554, 130, 36),
        box(420, 300, 36, 150), box(744, 300, 36, 150), box(540, 190, 120, 36), box(540, 524, 120, 36),
        rock(190, 375, 36), rock(1010, 375, 36),
    ],
    [
        box(200, 140, 40, 150), box(960, 460, 40, 150), box(380, 230, 170, 36), box(650, 484, 170, 36),
        box(370, 460, 40, 140), box(790, 150, 40, 140), rock(600, 130, 32), rock(600, 620, 32),
        rock(210, 470, 40), rock(990, 280, 40),
    ],
    [
        box(170, 200, 150, 40), box(880, 200, 150, 40), box(170, 510, 150, 40), box(880, 510, 150, 40),
        rock(450, 190, 38), rock(750, 190, 38), rock(450, 560, 38), rock(750, 560, 38),
        box(400, 355, 90, 40), box(710, 355, 90, 40), box(580, 120, 40, 110), box(580, 520, 40, 110),
    ],
]

const createTank = (game, type, team, x, y, angle, strength = 1) => {
    const maxHp = Math.round(TANKS[type].hp * strength)
    const tank = {
        id: game.nextId, type, team, x, y, angle,
        // Vị trí ở lượt trước, để vẽ chuyển động mượt giữa hai lượt
        lastX: x, lastY: y, lastAngle: angle,
        forward: 0, strafe: 0, // vận tốc hiện tại theo thân xe
        hp: maxHp, maxHp, armor: 0, shield: 0, rage: 0, fury: 0, reload: 0,
        isEntering: false,
    }
    game.nextId += 1
    game.tanks.push(tank)
    return tank
}

const createBase = (seed) => {
    const game = {
        random: seed | 0, tick: 0, nextId: 1, isOver: false,
        obstacles: [], tanks: [], bullets: [], items: [], nextItemAt: ticks(8),
        events: [], // những gì vừa xảy ra trong lượt này, cho phần vẽ và âm thanh
        isMirror: false, // client đang đoán trước trận online: không tự trừ máu, không tự cho nhặt đồ
    }
    setMap(game, Math.floor(nextRandom(game) * MAPS.length))
    return game
}
export const setMap = (game, map) => {
    game.map = map
    game.obstacles = MAPS[map]
}

/** Chơi với máy. */
export const createGame = (seed) => {
    const game = Object.assign(createBase(seed), {
        incoming: [], // xe địch sắp vào: { type, x, y, angle, at }
        waiting: [], // xe của đợt này chưa tới lượt
        wave: 0, nextWaveAt: ticks(1.5), nextSpawnAt: 0,
        score: 0, kills: 0,
        flow: null, // bản đồ đường đi của xe máy, xem ai.js
    })
    game.playerId = createTank(game, 'player', 'player', WIDTH / 2, HEIGHT / 2, FULL_TURN * 0.75).id
    return game
}

/** Đưa hai xe về chỗ xuất phát với đầy đủ máu, rồi đếm ngược. */
const startRound = (game) => {
    game.tanks.forEach((tank, seat) => {
        const [x, y, angle] = [seat ? WIDTH - 70 : 70, HEIGHT / 2, seat ? FULL_TURN / 2 : 0]
        Object.assign(tank, {
            x, y, angle, lastX: x, lastY: y, lastAngle: angle, forward: 0, strafe: 0,
            hp: tank.maxHp, armor: 0, shield: 0, rage: 0, fury: 0, reload: 0,
        })
    })
    Object.assign(game, { bullets: [], items: [], resetAt: null, frozenUntil: game.tick + COUNTDOWN_TICKS })
    game.nextItemAt = game.frozenUntil + ticks(5)
}

/** Đấu tay đôi. Xe đứng thứ mấy trong `tanks` cũng là ghế của người chơi trong trận. */
export const createDuel = (seed) => {
    const game = Object.assign(createBase(seed), {
        scores: [0, 0], clock: DUEL_TICKS, frozenUntil: 0, resetAt: null,
        result: null, // { winner: 0 | 1 | null, reason: 'score' | 'time' }
    })
    for (const team of ['first', 'second']) createTank(game, 'player', team, 0, 0, 0, DUEL_STRENGTH)
    startRound(game)
    return game
}
export const playerOf = (game) => game.tanks.find(({ id }) => id === game.playerId)

const gainRage = (tank, amount) => {
    if (tank && !tank.fury) tank.rage = Math.min(tank.rage + amount, MAX_RAGE)
}

const damageTank = (game, tank, shooter, amount, { isCrit = false, isSplash = false } = {}) => {
    if (tank.hp <= 0 || game.isMirror) return
    if (tank.shield) {
        game.events.push({ type: 'blocked', x: tank.x, y: tank.y })
        return
    }
    const absorbed = Math.min(tank.armor, amount)
    tank.armor -= absorbed
    tank.hp -= amount - absorbed
    game.events.push({ type: 'damage', id: tank.id, x: tank.x, y: tank.y, amount, isCrit, isSplash, isArmor: absorbed === amount })
    gainRage(shooter, isSplash ? RAGE.splash : RAGE.hit)
    if (tank.hp > 0) return

    tank.hp = 0
    gainRage(shooter, RAGE.kill)
    game.events.push({ type: 'kill', id: tank.id, tankType: tank.type, x: tank.x, y: tank.y })
    if (tank.team === 'enemy') {
        game.kills += 1
        game.score += TANKS[tank.type].points
    }
}

/** Đạn chạm vật cản thì nổ tại chỗ, không nảy và không làm hỏng vật cản. */
const explode = (game, bullet) => {
    game.events.push({ type: 'blast', x: bullet.x, y: bullet.y })
    const shooter = game.tanks.find(({ id }) => id === bullet.owner)
    for (const tank of game.tanks) {
        if (tank.team === bullet.team) continue
        const gap = Math.max(distance(tank.x, tank.y, bullet.x, bullet.y) - TANK_RADIUS, 0)
        if (gap < SPLASH_RADIUS) damageTank(game, tank, shooter, bullet.damage * SPLASH_RATIO * (1 - gap / SPLASH_RADIUS), { isSplash: true })
    }
}

/** Cho đạn bay một đoạn. Xét cả đoạn chứ không chỉ điểm cuối, nên đạn nhanh cũng không lọt qua vật mỏng. Trả về false khi đạn mất. */
const moveBullet = (game, bullet, dx, dy) => {
    const wall = firstObstacle(game, bullet.x, bullet.y, dx, dy, BULLET_RADIUS)
    let [hitAt, target] = [Infinity, null]
    for (const tank of game.tanks) {
        if (tank.id === bullet.owner || tank.hp <= 0) continue
        const at = hitCircle(bullet.x, bullet.y, dx, dy, tank.x, tank.y, TANK_RADIUS + BULLET_RADIUS)
        if (at < hitAt) [hitAt, target] = [at, tank]
    }
    const at = Math.min(wall, hitAt, 1)
    bullet.x += dx * at
    bullet.y += dy * at
    if (hitAt < wall) {
        game.events.push({ type: 'hit', x: bullet.x, y: bullet.y, isCrit: bullet.isCrit })
        // Đồng đội chắn đường thì đạn dừng lại nhưng không gây sát thương
        if (target.team !== bullet.team) {
            const shooter = game.tanks.find(({ id }) => id === bullet.owner)
            damageTank(game, target, shooter, bullet.damage * (bullet.isCrit ? CRIT_MULTIPLIER : 1), { isCrit: bullet.isCrit })
        }
        return false
    }
    if (wall !== Infinity) {
        explode(game, bullet)
        return false
    }
    return bullet.x > 0 && bullet.y > 0 && bullet.x < WIDTH && bullet.y < HEIGHT
}

const fire = (game, tank) => {
    const { reload, damage, crit } = TANKS[tank.type]
    tank.reload = ticks(reload * (tank.fury ? FURY.reload : 1))
    const [dirX, dirY] = [cos(tank.angle), sin(tank.angle)]
    const bullet = {
        id: game.nextId, owner: tank.id, team: tank.team, isFury: tank.fury > 0,
        // Đi từ tâm xe ra đầu nòng, để áp sát tường thì đạn nổ ngay chứ không chui qua
        x: tank.x, y: tank.y, angle: tank.angle,
        dx: (dirX * BULLET_SPEED) / TICK_RATE, dy: (dirY * BULLET_SPEED) / TICK_RATE,
        damage: damage * (tank.fury ? FURY.damage : 1),
        isCrit: nextRandom(game) < crit + (tank.fury ? FURY.crit : 0),
    }
    game.nextId += 1
    game.events.push({ type: 'shot', id: tank.id, x: tank.x + dirX * MUZZLE, y: tank.y + dirY * MUZZLE, angle: tank.angle })
    if (!moveBullet(game, bullet, dirX * MUZZLE, dirY * MUZZLE)) return
    bullet.lastX = bullet.x
    bullet.lastY = bullet.y
    game.bullets.push(bullet)
}

const approach = (value, target, amount) => (value < target ? Math.min(value + amount, target) : Math.max(value - amount, target))
/** 1, -1 hoặc 0 khi không bấm gì hay bấm cả hai phím ngược nhau. */
const axis = (buttons, positive, negative) => (buttons & positive ? 1 : 0) - (buttons & negative ? 1 : 0)

const driveTank = (game, tank, buttons) => {
    const { speed, back, strafe, turn } = TANKS[tank.type]
    const boost = tank.fury ? FURY.speed : 1
    tank.angle = (tank.angle + axis(buttons, TURN_RIGHT, TURN_LEFT) * degrees(turn / TICK_RATE)) & (FULL_TURN - 1)

    const ahead = axis(buttons, FORWARD, BACK)
    const side = axis(buttons, STRAFE_RIGHT, STRAFE_LEFT)
    // Đi chéo không được nhanh hơn đi thẳng
    const scale = (ahead && side ? 0.75 : 1) * boost
    tank.forward = approach(tank.forward, ahead * (ahead > 0 ? speed : back) * scale, ACCELERATION / TICK_RATE)
    tank.strafe = approach(tank.strafe, side * strafe * scale, ACCELERATION / TICK_RATE)
    const [dirX, dirY] = [cos(tank.angle), sin(tank.angle)]
    tank.x += (dirX * tank.forward - dirY * tank.strafe) / TICK_RATE
    tank.y += (dirY * tank.forward + dirX * tank.strafe) / TICK_RATE

    if (buttons & SKILL && tank.rage >= MAX_RAGE) {
        tank.rage = 0
        tank.fury = FURY_TICKS
        game.events.push({ type: 'fury', id: tank.id, x: tank.x, y: tank.y })
    }
    if (buttons & FIRE && !tank.reload) fire(game, tank)
}

/** Tách các xe đang chồng lên nhau, rồi đẩy khỏi vật cản và giữ trong sân. */
const separateTanks = (game) => {
    const { tanks } = game
    for (let i = 0; i < tanks.length; i += 1) {
        for (let j = i + 1; j < tanks.length; j += 1) {
            const [a, b] = [tanks[i], tanks[j]]
            const gap = distance(a.x, a.y, b.x, b.y)
            const overlap = TANK_RADIUS * 2 - gap
            if (overlap <= 0) continue
            const [nx, ny] = gap ? [(b.x - a.x) / gap, (b.y - a.y) / gap] : [1, 0]
            a.x -= (nx * overlap) / 2
            a.y -= (ny * overlap) / 2
            b.x += (nx * overlap) / 2
            b.y += (ny * overlap) / 2
        }
    }
    for (const tank of tanks) {
        // Lần thứ hai dành cho chỗ kẹt giữa hai vật cản
        for (let pass = 0; pass < 2; pass += 1) {
            for (const obstacle of game.obstacles) {
                const moved = pushOut(tank.x, tank.y, TANK_RADIUS, obstacle)
                if (moved) [tank.x, tank.y] = moved
            }
        }
        const isInside = tank.x >= TANK_RADIUS && tank.y >= TANK_RADIUS && tank.x <= WIDTH - TANK_RADIUS && tank.y <= HEIGHT - TANK_RADIUS
        if (tank.isEntering) tank.isEntering = !isInside
        else {
            tank.x = clamp(tank.x, TANK_RADIUS, WIDTH - TANK_RADIUS)
            tank.y = clamp(tank.y, TANK_RADIUS, HEIGHT - TANK_RADIUS)
        }
    }
}

/** Các xe của một đợt, càng về sau càng đông và càng nhiều xe nặng. */
const listWave = (game, wave) => Array.from({ length: Math.min(2 + wave, 16) }, () => {
    const roll = nextRandom(game)
    if (wave >= 4 && roll < Math.min(0.08 * (wave - 2), 0.4)) return 'heavy'
    return wave >= 2 && roll < 0.65 ? 'medium' : 'light'
})
const maxOnField = (wave) => Math.min(3 + Math.floor(wave / 2), 7)
const strengthOf = (wave) => 1 + 0.05 * (wave - 1)

/** Chọn chỗ vào ngoài biên, không quá gần người chơi. */
const pickEntry = (game) => {
    const player = playerOf(game)
    const outside = TANK_RADIUS + 25
    const pick = () => {
        const side = Math.floor(nextRandom(game) * 4)
        const along = randomBetween(game, 60, (side % 2 ? HEIGHT : WIDTH) - 60)
        return [
            { x: along, y: -outside, angle: FULL_TURN / 4 },
            { x: WIDTH + outside, y: along, angle: FULL_TURN / 2 },
            { x: along, y: HEIGHT + outside, angle: (FULL_TURN * 3) / 4 },
            { x: -outside, y: along, angle: 0 },
        ][side]
    }
    const isGood = ({ x, y }) => distance(player.x, player.y, x, y) > 260 && game.incoming.every((other) => distance(other.x, other.y, x, y) > TANK_RADIUS * 3)
    let entry = pick()
    for (let attempt = 0; attempt < 8 && !isGood(entry); attempt += 1) entry = pick()
    return entry
}

const runWaves = (game) => {
    if (game.nextWaveAt !== null && game.tick >= game.nextWaveAt) {
        game.nextWaveAt = null
        game.wave += 1
        game.waiting = listWave(game, game.wave)
        game.nextSpawnAt = game.tick
        game.events.push({ type: 'wave', wave: game.wave })
    }
    const enemies = game.tanks.filter(({ team }) => team === 'enemy').length
    if (game.waiting.length && game.tick >= game.nextSpawnAt && enemies + game.incoming.length < maxOnField(game.wave)) {
        game.incoming.push({ ...pickEntry(game), type: game.waiting.pop(), at: game.tick + WARNING_TICKS })
        game.nextSpawnAt = game.tick + ticks(randomBetween(game, 0.5, 1.3))
    }
    game.incoming = game.incoming.filter(({ type, x, y, angle, at }) => {
        if (game.tick < at) return true
        createTank(game, type, 'enemy', x, y, angle, strengthOf(game.wave)).isEntering = true
        return false
    })
    if (game.nextWaveAt === null && !enemies && !game.incoming.length && !game.waiting.length) {
        const player = playerOf(game)
        player.hp = Math.min(player.hp + player.maxHp * WAVE_HEAL, player.maxHp)
        game.score += 10 * game.wave
        game.nextWaveAt = game.tick + REST_TICKS
        game.events.push({ type: 'cleared', wave: game.wave })
    }
}

const applyItem = {
    rage: (tank) => gainRage(tank, ITEM_RAGE),
    armor: (tank) => { tank.armor = Math.min(tank.armor + ITEM_ARMOR, MAX_ARMOR) },
    shield: (tank) => { tank.shield = SHIELD_TICKS },
}

const runItems = (game) => {
    if (game.tick >= game.nextItemAt) {
        game.nextItemAt = game.tick + ticks(randomBetween(game, 8, 13))
        for (let attempt = 0; attempt < 12 && game.items.length < MAX_ITEMS; attempt += 1) {
            // Đấu tay đôi thì đồ rơi ở khoảng giữa, để không bên nào gần hơn hẳn
            const margin = game.scores ? WIDTH / 3 : 60
            const [x, y] = [randomBetween(game, margin, WIDTH - margin), randomBetween(game, 60, HEIGHT - 60)]
            // Đồ phải nằm ở chỗ xe đi vào lấy được
            if (isBlocked(game, x, y, TANK_RADIUS + 4) || game.tanks.some((tank) => distance(tank.x, tank.y, x, y) < 90)) continue
            game.items.push({ id: game.nextId, type: ITEM_TYPES[Math.floor(nextRandom(game) * ITEM_TYPES.length)], x, y, endsAt: game.tick + ITEM_TICKS })
            game.nextId += 1
            break
        }
    }
    game.items = game.items.filter((item) => {
        // Xe máy không nhặt đồ
        const taker = game.tanks.find((tank) => tank.team !== 'enemy' && distance(tank.x, tank.y, item.x, item.y) < TANK_RADIUS + ITEM_RADIUS)
        if (!taker) return game.tick < item.endsAt
        applyItem[item.type](taker)
        game.events.push({ type: 'pickup', item: item.type, x: item.x, y: item.y })
        return false
    })
}

const finishDuel = (game, reason) => {
    const [first, second] = game.scores
    game.isOver = true
    game.result = { winner: first === second ? null : Number(second > first), reason }
}

/** Đầu lượt của trận đấu tay đôi. Trả về true nếu mọi thứ đang đứng yên (vừa có xe bị hạ, hoặc đang đếm ngược). */
const isDuelFrozen = (game) => {
    if (game.resetAt !== null && game.tick >= game.resetAt) startRound(game)
    if (game.tick >= game.frozenUntil) return false
    game.tanks.forEach((tank) => Object.assign(tank, { lastX: tank.x, lastY: tank.y, lastAngle: tank.angle }))
    return true
}

const judgeDuel = (game) => {
    if (game.isMirror) return
    game.clock -= 1
    const isDown = game.tanks.map(({ hp }) => hp <= 0)
    if (isDown[0] || isDown[1]) {
        // Hai xe cùng bị hạ trong một lượt thì mỗi bên được một điểm
        game.scores = game.scores.map((score, seat) => score + (isDown[1 - seat] ? 1 : 0))
        game.bullets = []
        if (Math.max(...game.scores) >= DUEL_WINS) return finishDuel(game, 'score')
        game.resetAt = game.tick + RESPAWN_TICKS
        game.frozenUntil = game.resetAt + 1
    }
    if (game.clock <= 0) finishDuel(game, 'time')
}

/** Chạy một lượt. `inputs` là phím đang giữ của từng người chơi theo id xe; xe máy tự nghĩ. */
export const step = (game, inputs) => {
    if (game.isOver) return
    game.tick += 1
    game.events = []
    if (game.scores && isDuelFrozen(game)) return
    if (!game.scores) runWaves(game)

    // Tính hết ý định trước rồi mới đi, để thứ tự xe trong danh sách không ảnh hưởng
    const buttons = game.tanks.map((tank) => (tank.team === 'enemy' ? think(game, tank) : inputs[tank.id] ?? 0))
    game.tanks.forEach((tank, index) => {
        tank.lastX = tank.x
        tank.lastY = tank.y
        tank.lastAngle = tank.angle
        tank.reload = Math.max(tank.reload - 1, 0)
        tank.shield = Math.max(tank.shield - 1, 0)
        tank.fury = Math.max(tank.fury - 1, 0)
        if (tank.hp > 0) driveTank(game, tank, buttons[index])
    })
    separateTanks(game)

    // Đạn mới bắn ra ở lượt này cũng bay luôn
    game.bullets = game.bullets.filter((bullet) => {
        bullet.lastX = bullet.x
        bullet.lastY = bullet.y
        return moveBullet(game, bullet, bullet.dx, bullet.dy)
    })
    if (!game.isMirror) runItems(game)

    if (game.scores) {
        judgeDuel(game)
        return
    }
    if (playerOf(game).hp <= 0) game.isOver = true
    game.tanks = game.tanks.filter(({ hp, id }) => hp > 0 || id === game.playerId)
}
