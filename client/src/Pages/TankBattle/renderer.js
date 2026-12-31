import { ITEM_TICKS, SHIELD_TICKS } from './engine'
import { FULL_TURN, HEIGHT, TANK_RADIUS, WIDTH, randomBetween, turnBetween } from './world'

const COLORS = { player: '#4a7c3f', light: '#d08a1d', medium: '#b4472c', heavy: '#6d2f4f', rival: '#2f5fb3' }
export const ITEMS = {
    rage: { color: '#ea580c', name: 'Tăng nộ' },
    armor: { color: '#0284c7', name: 'Giáp ảo' },
    shield: { color: '#7c3aed', name: 'Khiên' },
}
const MAX_PIXEL_RATIO = 2
const TAU = Math.PI * 2
/** Thời gian sống của từng loại hiệu ứng, tính bằng mili giây. */
const LIFE = { shot: 70, blast: 380, hit: 200, kill: 750, text: 700, fury: 500, blocked: 250 }

const shade = (hex, amount) => `rgb(${[1, 3, 5].map((i) => Math.min(Math.max(parseInt(hex.slice(i, i + 2), 16) + amount, 0), 255)).join(',')})`
const radians = (angle) => (angle * TAU) / FULL_TURN

const drawGround = (ctx, obstacles) => {
    ctx.fillStyle = '#c9c39a'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    // Vệt đất loang, luôn cùng một dãy số nên đổi cỡ màn hình vẽ lại vẫn y nguyên
    const patch = { random: 7 }
    for (let i = 0; i < 70; i += 1) {
        ctx.fillStyle = i % 2 ? 'rgba(120, 130, 70, .10)' : 'rgba(150, 120, 70, .09)'
        ctx.beginPath()
        ctx.ellipse(randomBetween(patch, 0, WIDTH), randomBetween(patch, 0, HEIGHT), randomBetween(patch, 30, 90), randomBetween(patch, 16, 50), i, 0, TAU)
        ctx.fill()
    }
    ctx.strokeStyle = 'rgba(70, 60, 30, .35)'
    ctx.lineWidth = 6
    ctx.strokeRect(3, 3, WIDTH - 6, HEIGHT - 6)

    for (const { x, y, w, h, r } of obstacles) {
        const outline = (dx, dy, inset) => {
            ctx.beginPath()
            if (r) ctx.arc(x + dx, y + dy, r - inset, 0, TAU)
            else ctx.roundRect(x + dx + inset, y + dy + inset, w - inset * 2, h - inset * 2, 5)
        }
        ctx.fillStyle = 'rgba(40, 35, 20, .28)'
        outline(6, 8, 0)
        ctx.fill()
        ctx.fillStyle = r ? '#6f6c63' : '#7b7f86'
        outline(0, 0, 0)
        ctx.fill()
        ctx.fillStyle = r ? '#8f8b80' : '#a3a8af'
        outline(r ? -3 : 0, r ? -4 : -1, r ? 7 : 4)
        ctx.fill()
        ctx.strokeStyle = '#45474c'
        ctx.lineWidth = 2
        outline(0, 0, 0)
        ctx.stroke()
        if (r) continue
        // Khe giữa các khối bê tông
        ctx.strokeStyle = 'rgba(50, 54, 60, .45)'
        ctx.beginPath()
        const isWide = w > h
        for (let at = 40; at < Math.max(w, h) - 15; at += 40) {
            ctx.moveTo(isWide ? x + at : x + 4, isWide ? y + 4 : y + at)
            ctx.lineTo(isWide ? x + at : x + w - 4, isWide ? y + h - 4 : y + at)
        }
        ctx.stroke()
    }
}

/** Thân xe nhìn từ trên xuống, nòng hướng sang phải. Vẽ sẵn một lần cho mỗi loại rồi chép lại ở từng khung hình. */
const drawBody = (ctx, type) => {
    const color = COLORS[type]
    const bulk = { light: 0.85, heavy: 1.12 }[type] ?? 1
    const [bodyW, bodyH] = [44 * bulk, 26 * bulk]
    const part = (fill, x, y, w, h, radius) => {
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, radius)
        ctx.fill()
        ctx.stroke()
    }
    ctx.lineWidth = 1
    ctx.strokeStyle = '#2a211a'
    for (const side of [-1, 1]) {
        const y = side * (bodyH / 2 + 3) - 5
        part('#3a3028', -bodyW / 2 - 2, y, bodyW + 4, 10, 4)
        ctx.fillStyle = '#5a4e40'
        for (let x = -bodyW / 2; x < bodyW / 2 - 3; x += 8) ctx.fillRect(x, y + 1, 4, 8)
    }
    const paint = ctx.createLinearGradient(0, -bodyH / 2, 0, bodyH / 2)
    paint.addColorStop(0, shade(color, 35))
    paint.addColorStop(0.5, color)
    paint.addColorStop(1, shade(color, -25))
    ctx.strokeStyle = shade(color, -55)
    part(paint, -bodyW / 2, -bodyH / 2, bodyW, bodyH, 4)
    part(shade(color, -15), -bodyW / 2 + 4, -bodyH / 2 + 5, 8, bodyH - 10, 2)
    const barrel = type === 'heavy' ? 4 : 2.5
    part(shade(color, -35), 8, -barrel, 30, barrel * 2, 2)
    const turret = ctx.createRadialGradient(-3, -3, 2, 0, 0, 14)
    turret.addColorStop(0, shade(color, 30))
    turret.addColorStop(1, shade(color, -30))
    ctx.fillStyle = turret
    ctx.beginPath()
    ctx.ellipse(0, 0, 14 * bulk, 11 * bulk, 0, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#e8c84a'
    ctx.beginPath()
    ctx.arc(-4, 0, 3, 0, TAU)
    ctx.fill()
}

const SPRITE = 100

/** Hình trên đồ rơi, vẽ quanh gốc tọa độ. */
const drawItemGlyph = (ctx, type) => {
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    if (type === 'rage') [[2, -10], [-7, 2], [-1, 2], [-3, 10], [7, -3], [1, -3]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    else if (type === 'armor') [[-9, -8], [-4, -8], [0, -5], [4, -8], [9, -8], [9, -1], [6, -1], [6, 9], [-6, 9], [-6, -1], [-9, -1]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    else {
        ctx.moveTo(0, -10)
        ctx.lineTo(8, -7)
        ctx.quadraticCurveTo(9, 5, 0, 10)
        ctx.quadraticCurveTo(-9, 5, -8, -7)
    }
    ctx.closePath()
    ctx.fill()
}

/** Vẽ ván chơi lên canvas theo tọa độ sân 1200 × 750, tự co giãn theo cỡ thật của canvas. */
export const createRenderer = (canvas) => {
    const context = canvas.getContext('2d', { alpha: false })
    const background = document.createElement('canvas')
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const sprites = {}
    let scale = 1
    let effects = [] // { kind, x, y, since, ... }

    const makeSprites = () => {
        for (const type of Object.keys(COLORS)) {
            const sprite = document.createElement('canvas')
            sprite.width = sprite.height = Math.ceil(SPRITE * scale)
            const ctx = sprite.getContext('2d')
            ctx.setTransform(scale, 0, 0, scale, (SPRITE / 2) * scale, (SPRITE / 2) * scale)
            drawBody(ctx, type)
            sprites[type] = sprite
        }
    }

    const circle = (x, y, radius) => {
        context.beginPath()
        context.arc(x, y, radius, 0, TAU)
    }

    const drawItem = (item, game, now) => {
        const left = item.endsAt - game.tick
        // Sắp biến mất thì nhấp nháy
        if (left < ITEM_TICKS / 5 && !reduceMotion && Math.floor(now / 150) % 2) return
        context.save()
        context.translate(item.x, item.y)
        context.fillStyle = 'rgba(255, 255, 255, .55)'
        circle(0, 0, 21 + (reduceMotion ? 0 : Math.sin(now / 220) * 2))
        context.fill()
        context.fillStyle = ITEMS[item.type].color
        circle(0, 0, 16)
        context.fill()
        drawItemGlyph(context, item.type)
        context.restore()
    }

    const drawTank = (tank, blend, now, playerId) => {
        // Trận online: phần lệch còn lại sau khi đoán sai, giảm dần về 0
        const [shiftX, shiftY] = tank.shift ?? [0, 0]
        const x = tank.lastX + (tank.x - tank.lastX) * blend + shiftX
        const y = tank.lastY + (tank.y - tank.lastY) * blend + shiftY
        const angle = radians(tank.lastAngle + turnBetween(tank.lastAngle, tank.angle) * blend)
        const isPlayer = tank.id === playerId

        if (tank.fury) {
            const glow = context.createRadialGradient(x, y, TANK_RADIUS * 0.6, x, y, TANK_RADIUS * 2)
            glow.addColorStop(0, 'rgba(255, 120, 0, .65)')
            glow.addColorStop(1, 'rgba(255, 60, 0, 0)')
            context.fillStyle = glow
            circle(x, y, TANK_RADIUS * 2)
            context.fill()
        } else if (isPlayer) {
            context.strokeStyle = 'rgba(255, 255, 255, .7)'
            context.lineWidth = 2
            circle(x, y, TANK_RADIUS + 9)
            context.stroke()
        }
        context.fillStyle = 'rgba(40, 35, 20, .25)'
        context.beginPath()
        context.ellipse(x + 4, y + 6, 27, 20, angle, 0, TAU)
        context.fill()

        context.save()
        context.translate(x, y)
        context.rotate(angle)
        context.drawImage(sprites[tank.look ?? tank.type], -SPRITE / 2, -SPRITE / 2, SPRITE, SPRITE)
        context.restore()

        if (tank.armor > 0) {
            context.strokeStyle = 'rgba(2, 132, 199, .85)'
            context.lineWidth = 3
            circle(x, y, TANK_RADIUS + 5)
            context.stroke()
        }
        if (tank.shield && (tank.shield > SHIELD_TICKS / 4 || reduceMotion || Math.floor(now / 120) % 2)) {
            context.fillStyle = 'rgba(124, 58, 237, .22)'
            context.strokeStyle = 'rgba(124, 58, 237, .9)'
            context.lineWidth = 3
            circle(x, y, TANK_RADIUS + 12)
            context.fill()
            context.stroke()
        }
        if (!isPlayer) {
            context.fillStyle = 'rgba(30, 30, 30, .55)'
            context.fillRect(x - 22, y - 40, 44, 6)
            context.fillStyle = '#ef4444'
            context.fillRect(x - 21, y - 39, (42 * tank.hp) / tank.maxHp, 4)
        }
    }

    const drawBullet = (bullet, blend, playerId) => {
        const x = bullet.lastX + (bullet.x - bullet.lastX) * blend
        const y = bullet.lastY + (bullet.y - bullet.lastY) * blend
        const isEnemy = bullet.owner !== playerId
        context.lineCap = 'round'
        const streak = (color, width, length) => {
            context.strokeStyle = color
            context.lineWidth = width
            context.beginPath()
            context.moveTo(x - bullet.dx * length, y - bullet.dy * length)
            context.lineTo(x, y)
            context.stroke()
        }
        streak(isEnemy ? 'rgba(190, 30, 20, .35)' : 'rgba(255, 180, 40, .45)', 5, 2.6)
        streak(isEnemy ? '#b91c1c' : bullet.isFury ? '#ff5a00' : '#5b3a00', bullet.isCrit ? 5 : 3.5, 0.9)
    }

    /** Dấu cảnh báo ở mép sân, nơi xe địch sắp chạy vào. */
    const drawWarning = ({ x, y, angle }, now) => {
        const [edgeX, edgeY] = [Math.min(Math.max(x, 26), WIDTH - 26), Math.min(Math.max(y, 26), HEIGHT - 26)]
        context.save()
        context.translate(edgeX, edgeY)
        context.rotate(radians(angle))
        context.globalAlpha = reduceMotion ? 0.9 : 0.55 + 0.45 * Math.sin(now / 90)
        context.fillStyle = '#dc2626'
        context.beginPath()
        context.moveTo(16, 0)
        context.lineTo(-12, -14)
        context.lineTo(-5, 0)
        context.lineTo(-12, 14)
        context.fill()
        context.restore()
    }

    const drawBurst = (x, y, t, radius) => {
        const size = radius * (0.35 + t * 0.65)
        const fire = context.createRadialGradient(x, y, 0, x, y, size)
        fire.addColorStop(0, `rgba(255, 250, 200, ${1 - t})`)
        fire.addColorStop(0.35, `rgba(255, 160, 20, ${1 - t})`)
        fire.addColorStop(0.75, `rgba(190, 50, 0, ${(1 - t) * 0.7})`)
        fire.addColorStop(1, 'rgba(40, 40, 40, 0)')
        context.fillStyle = fire
        circle(x, y, size)
        context.fill()
    }

    const DRAW_EFFECT = {
        shot: ({ x, y }, t) => drawBurst(x, y, t, 13),
        hit: ({ x, y, isCrit }, t) => drawBurst(x, y, t, isCrit ? 26 : 15),
        blast: ({ x, y }, t) => {
            drawBurst(x, y, t, 34)
            context.strokeStyle = `rgba(90, 70, 40, ${(1 - t) * 0.35})`
            context.lineWidth = 2
            circle(x, y, 20 + t * 32)
            context.stroke()
        },
        kill: ({ x, y, shards }, t) => {
            drawBurst(x, y, t, 85)
            context.fillStyle = `rgba(50, 40, 30, ${1 - t})`
            shards.forEach(([dx, dy, size]) => context.fillRect(x + dx * t, y + dy * t, size, size))
        },
        fury: ({ x, y }, t) => {
            context.strokeStyle = `rgba(255, 90, 0, ${1 - t})`
            context.lineWidth = 8 * (1 - t) + 1
            circle(x, y, 25 + t * 80)
            context.stroke()
        },
        blocked: ({ x, y }, t) => {
            context.strokeStyle = `rgba(124, 58, 237, ${1 - t})`
            context.lineWidth = 4
            circle(x, y, TANK_RADIUS + 12 + t * 8)
            context.stroke()
        },
        text: ({ x, y, text, color, size }, t) => {
            context.globalAlpha = 1 - t * t
            context.font = `700 ${size}px Inter, sans-serif`
            context.textAlign = 'center'
            context.lineWidth = 3
            context.strokeStyle = 'rgba(255, 255, 255, .9)'
            const top = y - 34 - (reduceMotion ? 0 : t * 26)
            context.strokeText(text, x, top)
            context.fillStyle = color
            context.fillText(text, x, top)
            context.globalAlpha = 1
        },
    }

    const add = (kind, effect, now) => effects.push({ kind, since: now, ...effect })
    const jitter = (range) => (Math.random() - 0.5) * range

    return {
        /** Đổi những gì vừa xảy ra trong ván thành hiệu ứng. */
        show: (events, playerId, now) => {
            for (const event of events) {
                if (event.type === 'damage') {
                    const amount = Math.round(event.amount)
                    if (!amount) continue
                    const color = event.isArmor ? '#0369a1' : event.id === playerId ? '#b91c1c' : event.isCrit ? '#c2410c' : '#334155'
                    add('text', { x: event.x + jitter(26), y: event.y + jitter(10), text: event.isCrit ? `${amount}!` : `${amount}`, color, size: event.isCrit ? 24 : event.isSplash ? 13 : 16 }, now)
                } else if (event.type === 'pickup') {
                    add('text', { x: event.x, y: event.y, text: ITEMS[event.item].name, color: ITEMS[event.item].color, size: 20 }, now)
                } else if (event.type === 'kill') {
                    add('kill', { x: event.x, y: event.y, shards: Array.from({ length: 14 }, () => [jitter(170), jitter(170), 3 + Math.random() * 5]) }, now)
                } else if (DRAW_EFFECT[event.type]) add(event.type, event, now)
            }
        },
        clear: () => { effects = [] },
        isAnimating: () => effects.length > 0,
        resize: (game) => {
            const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
            canvas.width = Math.max(Math.round(canvas.clientWidth * ratio), 1)
            canvas.height = Math.max(Math.round((canvas.width * HEIGHT) / WIDTH), 1)
            scale = canvas.width / WIDTH
            background.width = canvas.width
            background.height = canvas.height
            const ctx = background.getContext('2d', { alpha: false })
            ctx.setTransform(scale, 0, 0, scale, 0, 0)
            drawGround(ctx, game.obstacles)
            makeSprites()
        },
        /** `blend` từ 0 đến 1 là vị trí giữa lượt trước và lượt này. */
        draw: (game, blend, now) => {
            context.setTransform(1, 0, 0, 1, 0, 0)
            context.drawImage(background, 0, 0)
            context.setTransform(scale, 0, 0, scale, 0, 0)
            game.items.forEach((item) => drawItem(item, game, now))
            game.tanks.forEach((tank) => { if (tank.hp > 0) drawTank(tank, blend, now, game.playerId) })
            game.bullets.forEach((bullet) => drawBullet(bullet, blend, game.playerId))
            effects = effects.filter(({ kind, since }) => now - since < LIFE[kind])
            effects.forEach((effect) => DRAW_EFFECT[effect.kind](effect, Math.min(Math.max((now - effect.since) / LIFE[effect.kind], 0), 1)))
            game.incoming?.forEach((entry) => drawWarning(entry, now))
        },
    }
}
