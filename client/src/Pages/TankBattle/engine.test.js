import { DUEL_TICKS, FURY_TICKS, ITEM_TICKS, MAPS, MAX_RAGE, SHIELD_TICKS, SPLASH_RADIUS, createDuel, createGame, playerOf, step } from './engine'
import { think } from './ai'
import { createMirror, pack, unpack } from './wire'
import { FIRE, FORWARD, FULL_TURN, HEIGHT, SKILL, STRAFE_LEFT, STRAFE_RIGHT, TANKS, TANK_RADIUS, TURN_RIGHT, WIDTH, isBlocked, nextRandom, turnBetween } from './world'

/** Sân trống, không có đợt địch nào, để thử từng luật riêng. */
const arena = (obstacles = []) => {
    const game = createGame(1)
    Object.assign(game, { obstacles, nextWaveAt: Infinity, nextItemAt: Infinity })
    Object.assign(playerOf(game), { x: 300, y: 300, angle: 0 })
    return game
}
let ids = 1000
const addTank = (game, x, y, options = {}) => {
    const tank = {
        ...playerOf(game), id: ids += 1, type: 'heavy', team: 'enemy', x, y, lastX: x, lastY: y, angle: 0, hp: 240, maxHp: 240,
        // Đứng yên, không bắn
        isEntering: false, ...options,
    }
    game.tanks.push(tank)
    return tank
}
const run = (game, count, buttons = 0) => {
    const events = []
    for (let i = 0; i < count; i += 1) {
        step(game, { [game.playerId]: buttons })
        events.push(...game.events)
    }
    return events
}
const freeze = (tank) => { Object.defineProperty(tank, 'reload', { get: () => 99, set: () => {} }) }

describe('di chuyển', () => {
    test('W tiến theo hướng nòng, Q và E trượt ngang mà không đổi hướng', () => {
        const go = (buttons) => {
            const game = arena()
            run(game, 30, buttons)
            const { x, y, angle } = playerOf(game)
            return [Math.sign(Math.round(x - 300)), Math.sign(Math.round(y - 300)), angle]
        }
        expect(go(FORWARD)).toEqual([1, 0, 0])
        expect(go(STRAFE_LEFT)).toEqual([0, -1, 0])
        expect(go(STRAFE_RIGHT)).toEqual([0, 1, 0])
        expect(go(TURN_RIGHT)[2]).toBeGreaterThan(0)
    })

    test('không đi xuyên vật cản và không ra khỏi sân', () => {
        const blocked = arena([{ x: 400, y: 250, w: 40, h: 100 }])
        run(blocked, 200, FORWARD)
        expect(playerOf(blocked).x).toBeCloseTo(400 - TANK_RADIUS)
        const open = arena()
        run(open, 600, FORWARD)
        expect(playerOf(open).x).toBe(WIDTH - TANK_RADIUS)
    })
})

describe('đạn', () => {
    test('nổ khi chạm vật cản, không nảy, vật cản còn nguyên', () => {
        const wall = { x: 500, y: 250, w: 20, h: 100 }
        const game = arena([wall])
        const enemy = addTank(game, 700, 300)
        freeze(enemy)
        const events = run(game, 240, FIRE)
        expect(events.filter(({ type }) => type === 'blast').length).toBeGreaterThan(20)
        expect(events.some(({ type }) => type === 'hit')).toBe(false)
        expect(game.bullets.every(({ dx, x }) => dx > 0 && x < 500)).toBe(true)
        expect(game.obstacles).toEqual([{ x: 500, y: 250, w: 20, h: 100 }])
    })

    test('nấp sát vật cản bị sát thương lan nhỏ hơn đòn trực diện, đứng xa thì không', () => {
        const hurt = (gap) => {
            const game = arena([{ x: 500, y: 200, w: 30, h: 200 }])
            const enemy = addTank(game, 530 + TANK_RADIUS + gap, 300)
            freeze(enemy)
            const events = []
            for (let i = 0; i < 40; i += 1) {
                Object.assign(enemy, { x: 530 + TANK_RADIUS + gap, y: 300 })
                events.push(...run(game, 1, i === 0 ? FIRE : 0))
            }
            return events.find(({ type }) => type === 'damage')?.amount ?? 0
        }
        expect(hurt(0)).toBeGreaterThan(1)
        expect(hurt(0)).toBeLessThan(TANKS.player.damage * 0.6)
        expect(hurt(15)).toBeLessThan(hurt(0))
        expect(hurt(SPLASH_RADIUS)).toBe(0)
    })

    test('áp sát tường mà bắn thì đạn nổ ngay, không chui qua', () => {
        const game = arena([{ x: 300 + TANK_RADIUS, y: 200, w: 8, h: 200 }])
        expect(run(game, 1, FIRE).map(({ type }) => type)).toEqual(['shot', 'blast'])
        expect(game.bullets).toHaveLength(0)
        expect(playerOf(game).hp).toBe(300)
    })

    test('bắn trúng trừ máu và tích nộ, có lúc chí mạng gấp đôi, hạ xe được điểm', () => {
        const game = arena()
        const enemy = addTank(game, 420, 300)
        freeze(enemy)
        const events = []
        for (let i = 0; i < 600 && enemy.hp > 0; i += 1) {
            Object.assign(enemy, { x: 420, y: 300 })
            events.push(...run(game, 1, FIRE))
        }
        const hits = events.filter(({ type }) => type === 'damage')
        expect(new Set(hits.map(({ amount }) => amount))).toEqual(new Set([9, 18]))
        expect(hits.every(({ amount, isCrit }) => isCrit === (amount === 18))).toBe(true)
        expect(playerOf(game).rage).toBeCloseTo(hits.length * 1.5 + 12)
        expect([game.kills, game.score]).toEqual([1, 40])
        expect(game.tanks).toHaveLength(1)
    })
})

describe('nộ và đồ trên sân', () => {
    test('đủ nộ mới dùng được kỹ năng, bắn nhanh gấp đôi rồi hết', () => {
        const shots = (rage) => {
            const game = arena()
            playerOf(game).rage = rage
            return run(game, 180, FIRE | SKILL).filter(({ type }) => type === 'shot').length
        }
        expect(shots(MAX_RAGE)).toBeGreaterThan(shots(MAX_RAGE - 1) * 1.7)
        const game = arena()
        playerOf(game).rage = MAX_RAGE
        run(game, FURY_TICKS + 2, SKILL)
        expect(playerOf(game)).toMatchObject({ rage: 0, fury: 0 })
    })

    const pick = (type) => {
        const game = arena()
        game.items = [{ id: 1, type, x: 310, y: 300, endsAt: ITEM_TICKS }]
        run(game, 1)
        expect(game.items).toHaveLength(0)
        return [game, playerOf(game)]
    }
    test('nhặt nộ', () => expect(pick('rage')[1].rage).toBe(40))
    test('giáp ảo chịu đòn thay máu', () => {
        const [game, player] = pick('armor')
        expect(player.armor).toBe(90)
        const enemy = addTank(game, 420, 300, { angle: FULL_TURN / 2 })
        for (let i = 0; i < 400 && player.armor > 60; i += 1) {
            Object.assign(enemy, { x: 420, y: 300 })
            run(game, 1)
        }
        expect(player.armor).toBeLessThanOrEqual(60)
        expect(player.hp).toBe(300)
    })
    test('khiên chặn mọi sát thương trong thời gian hiệu lực', () => {
        const [game, player] = pick('shield')
        addTank(game, 420, 300, { angle: FULL_TURN / 2 })
        expect(run(game, SHIELD_TICKS - 5).some(({ type }) => type === 'blocked')).toBe(true)
        expect(player.hp).toBe(300)
        run(game, 400)
        expect(player.hp).toBeLessThan(300)
    })
})

test('bản đồ: quanh mép và chỗ người chơi xuất phát luôn trống', () => {
    for (const obstacles of MAPS) {
        const game = { obstacles }
        expect(isBlocked(game, WIDTH / 2, HEIGHT / 2, TANK_RADIUS * 2)).toBe(false)
        for (let x = 0; x <= WIDTH; x += 10) for (const y of [40, HEIGHT - 40]) expect(isBlocked(game, x, y, 40)).toBe(false)
        for (let y = 0; y <= HEIGHT; y += 10) for (const x of [40, WIDTH - 40]) expect(isBlocked(game, x, y, 40)).toBe(false)
    }
})

/** Người chơi giả: dùng luôn cách nghĩ của xe máy, có bật kỹ năng. */
const playBot = (seed, maxTicks) => {
    const game = createGame(seed)
    const seen = { entered: 0, most: 0, longestIdle: 0 }
    const player = playerOf(game)
    const still = new Map()
    while (!game.isOver && game.tick < maxTicks) {
        const buttons = player.hp > 0 ? think({ ...game, flow: null }, player) : 0
        step(game, { [player.id]: buttons | SKILL })
        const enemies = game.tanks.filter(({ team }) => team === 'enemy')
        seen.most = Math.max(seen.most, enemies.length)
        for (const tank of game.tanks) {
            if (!Number.isFinite(tank.x + tank.y + tank.hp)) throw new Error('hỏng số')
            if (!tank.isEntering && isBlocked(game, tank.x, tank.y, TANK_RADIUS - 1.5)) throw new Error('xe kẹt trong vật cản')
        }
        for (const enemy of enemies) {
            // Không thấy người chơi mà đứng một chỗ quá lâu là bị kẹt đường
            const last = still.get(enemy.id)
            if (!last || Math.hypot(enemy.x - last.x, enemy.y - last.y) > 25 || game.events.some((event) => event.type === 'shot' && event.id === enemy.id)) still.set(enemy.id, { x: enemy.x, y: enemy.y, tick: game.tick })
            else seen.longestIdle = Math.max(seen.longestIdle, game.tick - last.tick)
        }
    }
    return { game, seen }
}

test('chạy nhiều ván: xe địch vào sân cùng lúc nhiều con, không kẹt, ván nào cũng kết thúc', () => {
    const runs = Array.from({ length: 12 }, (_, seed) => playBot(seed * 7919, 60 * 600))
    const rows = runs.map(({ game, seen }) => ({ map: game.map, wave: game.wave, kills: game.kills, score: game.score, sec: Math.round(game.tick / 60), idle: Math.round(seen.longestIdle / 60), most: seen.most }))
    if (process.env.TANK_LOG) process.stdout.write(`${rows.map((row) => JSON.stringify(row)).join('\n')}\n`)
    expect(rows.every(({ kills, most }) => kills > 0 && most >= 3)).toBe(true)
    expect(Math.max(...rows.map(({ idle }) => idle))).toBeLessThan(12)
    expect(runs.every(({ game }) => game.isOver)).toBe(true)
})

test('cùng mã khởi tạo và cùng chuỗi phím thì ra cùng một ván', () => {
    const play = () => {
        const game = createGame(42)
        const keys = { random: 7 }
        let buttons = 0
        for (let i = 0; i < 3000; i += 1) {
            if (i % 20 === 0) buttons = Math.floor(nextRandom(keys) * 256)
            step(game, { [game.playerId]: buttons })
        }
        return JSON.stringify({ ...game, walls: null, flow: null })
    }
    expect(play()).toBe(play())
})

test('xoay theo đường ngắn hơn', () => {
    expect(turnBetween(4000, 100)).toBe(196)
    expect(turnBetween(100, 4000)).toBe(-196)
})

describe('đấu tay đôi', () => {
    const FREEZE = 3 * 60
    const runDuel = (game, count, inputs = {}) => { for (let i = 0; i < count; i += 1) step(game, inputs) }

    test('đếm ngược thì đứng yên, hạ đối thủ được một điểm rồi vào lượt mới, đủ ba điểm thì thắng', () => {
        const game = createDuel(3)
        const [first, second] = game.tanks
        runDuel(game, FREEZE - 1, { 1: FORWARD })
        expect(first.x).toBe(70)
        runDuel(game, 5, { 1: FORWARD })
        expect(first.x).toBeGreaterThan(70)
        for (let score = 1; score <= 3; score += 1) {
            second.hp = 0
            runDuel(game, 1)
            expect(game.scores).toEqual([score, 0])
            if (score < 3) {
                runDuel(game, 2 * 60 + FREEZE + 2)
                expect([first.hp, second.hp, first.x]).toEqual([400, 400, 70])
            }
        }
        expect([game.isOver, game.result]).toEqual([true, { winner: 0, reason: 'score' }])
    })

    test('hết giờ thì so điểm, bằng nhau là hòa; đếm ngược không tốn giờ', () => {
        const end = (scores) => {
            const game = createDuel(3)
            runDuel(game, FREEZE - 1)
            expect(game.clock).toBe(DUEL_TICKS)
            Object.assign(game, { scores, clock: 1 })
            runDuel(game, 2)
            return game.result
        }
        expect(end([1, 2])).toEqual({ winner: 1, reason: 'time' })
        expect(end([1, 1])).toEqual({ winner: null, reason: 'time' })
    })

    test('hai bên đấu công bằng: đổi ghế thì ván đi như soi gương', () => {
        for (const obstacles of MAPS) {
            const centers = obstacles.map(({ x, y, w = 0, h = 0, r = 0 }) => [x + w / 2, y + h / 2, w, h, r].join())
            const turned = obstacles.map(({ x, y, w = 0, h = 0, r = 0 }) => [WIDTH - x - w / 2, HEIGHT - y - h / 2, w, h, r].join())
            expect(turned.sort()).toEqual(centers.sort())
        }
    })

    test('client đoán trước trùng khớp server khi biết đủ phím, và không tự trừ máu', () => {
        const game = createDuel(11)
        const mirror = createMirror()
        const keys = { random: 5 }
        let inputs = {}
        for (let i = 0; i < 1500; i += 1) {
            if (i % 15 === 0) inputs = { 1: Math.floor(nextRandom(keys) * 128), 2: Math.floor(nextRandom(keys) * 128) }
            if (i % 30 === 0) unpack(mirror, JSON.parse(JSON.stringify(pack(game))))
            step(game, inputs)
            step(mirror, inputs)
            if (game.resetAt !== null || game.isOver) break
            game.tanks.forEach((tank, seat) => {
                expect(Math.abs(tank.x - mirror.tanks[seat].x)).toBeLessThan(0.5)
                expect(Math.abs(tank.y - mirror.tanks[seat].y)).toBeLessThan(0.5)
            })
            if (i % 30 === 29) expect(mirror.bullets).toHaveLength(game.bullets.length)
        }
        expect(mirror.scores).toEqual([0, 0])
    })
})
