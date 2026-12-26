import { STEPS, headOf } from './engine'

const COLORS = {
    boardA: '#f4f7f2',
    boardB: '#eaf0e6',
    wall: '#64748b',
    wallTop: '#94a3b8',
    border: '#475569',
    edge: '#c3cfba',
    outline: '#007A3E',
    body: '#00CF6A',
    stripe: 'rgba(255, 255, 255, .28)',
    deadOutline: '#64748b',
    deadBody: '#94a3b8',
    eye: '#ffffff',
    pupil: '#0f172a',
    food: '#ef4444',
    leaf: '#007A3E',
    bonus: '#0033C9'
}
const MAX_PIXEL_RATIO = 3
const EFFECT_MS = 550
const SHAKE_MS = 320
const POP_MS = 180

const easeOut = (t) => 1 - (1 - t) ** 3

/**
 * Vẽ ván chơi lên canvas. Nền và tường vẽ sẵn một lần, mỗi khung hình chỉ chép lại rồi vẽ rắn, mồi và hiệu ứng.
 * Mọi số đo đều theo điểm ảnh thật của màn hình để nét luôn sắc.
 */
export const createRenderer = (canvas) => {
    const context = canvas.getContext('2d', { alpha: false })
    const background = document.createElement('canvas')
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let cell = 0
    let effects = []
    let food = { cell: -1, since: 0 }

    const drawBackground = (game) => {
        const { size, walls, mode } = game
        background.width = canvas.width
        background.height = canvas.height
        const ctx = background.getContext('2d', { alpha: false })
        // Làm tròn mép từng ô để không hở vệt giữa các ô
        const edge = (i) => Math.round(i * cell)
        const fill = (index, inset, bottom) => {
            const [r, c] = [Math.floor(index / size), index % size]
            ctx.fillRect(edge(c) + inset, edge(r) + inset, edge(c + 1) - edge(c) - inset * 2, edge(r + 1) - edge(r) - inset - bottom)
        }
        for (let i = 0; i < size * size; i += 1) {
            ctx.fillStyle = (Math.floor(i / size) + (i % size)) % 2 ? COLORS.boardB : COLORS.boardA
            fill(i, 0, 0)
        }
        walls.forEach((isWall, i) => {
            if (!isWall) return
            ctx.fillStyle = COLORS.wall
            fill(i, 0, 0)
            ctx.fillStyle = COLORS.wallTop
            fill(i, 0, walls[i + size] ? 0 : Math.round(cell * 0.22))
        })
        const isBorder = mode === 'border'
        const width = Math.max(isBorder ? cell * 0.18 : cell * 0.06, 1)
        ctx.strokeStyle = isBorder ? COLORS.border : COLORS.edge
        ctx.lineWidth = width
        if (!isBorder) ctx.setLineDash([cell * 0.5, cell * 0.5])
        ctx.strokeRect(width / 2, width / 2, canvas.width - width, canvas.height - width)
    }

    /** Khớp canvas với kích thước đang hiển thị. */
    const resize = (game) => {
        const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
        const pixels = Math.max(Math.round(canvas.clientWidth * ratio), 1)
        if (canvas.width !== pixels) {
            canvas.width = pixels
            canvas.height = pixels
        }
        cell = pixels / game.size
        drawBackground(game)
    }

    /** Hướng [hàng, cột] từ ô a sang ô b kề nhau, kể cả khi đi xuyên mép. */
    const linkOf = (size, a, b) => {
        const unwrap = (d) => (Math.abs(d) > 1 ? -Math.sign(d) : d)
        return [unwrap(Math.floor(b / size) - Math.floor(a / size)), unwrap((b % size) - (a % size))]
    }

    const at = (size, index, [dr, dc], t) => [
        ((index % size) + 0.5 + dc * t) * cell,
        (Math.floor(index / size) + 0.5 + dr * t) * cell
    ]

    const isWrapped = (size, a, b) => Math.abs(Math.floor(a / size) - Math.floor(b / size)) + Math.abs((a % size) - (b % size)) > 1

    /**
     * Thân rắn là một đường liền qua tâm các ô. Đoạn đầu dài dần ra còn đoạn đuôi ngắn dần lại theo `progress`,
     * nên rắn trườn liên tục thay vì nhảy từng ô.
     */
    const traceBody = ({ body, tail, size, vacated }, progress) => {
        const last = body.length - 1
        context.beginPath()

        const link = (a, b, from, to, isStart) => {
            const direction = linkOf(size, a, b)
            if (isStart) context.moveTo(...at(size, a, direction, from))
            context.lineTo(...at(size, a, direction, to))
            // Đi xuyên mép: phần này nằm ngoài bàn ở phía ô a, và hiện ra ở phía ô b
            if (isWrapped(size, a, b)) {
                context.moveTo(...at(size, b, direction, from - 1))
                context.lineTo(...at(size, b, direction, to - 1))
            }
        }

        if (vacated !== null) link(vacated, body[tail], progress, 1, true)
        else context.moveTo(...at(size, body[tail], [0, 0], 0))
        for (let i = tail + 1; i <= last; i += 1) {
            // Đoạn thẳng chỉ cần điểm cuối: rắn dài mấy trăm ô cũng chỉ còn vài chục điểm phải vẽ
            const step = body[i] - body[i - 1]
            const isStraight = i < last - 1 && step === body[i + 1] - body[i] && !isWrapped(size, body[i - 1], body[i]) && !isWrapped(size, body[i], body[i + 1])
            if (!isStraight) link(body[i - 1], body[i], 0, i === last ? progress : 1, false)
        }
    }

    const drawHead = (x, y, angle, isDead) => {
        const radius = cell * 0.47
        context.save()
        context.translate(x, y)
        context.rotate(angle)
        context.fillStyle = isDead ? COLORS.deadOutline : COLORS.outline
        context.beginPath()
        context.ellipse(cell * 0.04, 0, radius * 1.08, radius, 0, 0, Math.PI * 2)
        context.fill()
        for (const side of [-1, 1]) {
            const [ex, ey] = [cell * 0.14, side * cell * 0.21]
            if (isDead) {
                context.strokeStyle = COLORS.eye
                context.lineWidth = Math.max(cell * 0.07, 1)
                context.beginPath()
                for (const slope of [-1, 1]) {
                    context.moveTo(ex - cell * 0.09, ey - slope * cell * 0.09)
                    context.lineTo(ex + cell * 0.09, ey + slope * cell * 0.09)
                }
                context.stroke()
                continue
            }
            context.fillStyle = COLORS.eye
            context.beginPath()
            context.arc(ex, ey, cell * 0.13, 0, Math.PI * 2)
            context.fill()
            context.fillStyle = COLORS.pupil
            context.beginPath()
            context.arc(ex + cell * 0.045, ey, cell * 0.065, 0, Math.PI * 2)
            context.fill()
        }
        context.restore()
    }

    const drawSnake = (game, progress) => {
        const { body, size } = game
        const isDead = game.over && game.over !== 'full'
        traceBody(game, progress)
        context.lineCap = 'round'
        context.lineJoin = 'round'
        for (const [color, width] of [
            [isDead ? COLORS.deadOutline : COLORS.outline, 0.84],
            [isDead ? COLORS.deadBody : COLORS.body, 0.68],
            [COLORS.stripe, 0.16]
        ]) {
            context.strokeStyle = color
            context.lineWidth = cell * width
            context.stroke()
        }

        const head = headOf(game)
        const neck = body[body.length - 2]
        const direction = linkOf(size, neck, head)
        const before = linkOf(size, body[body.length - 3], neck)
        // Quay đầu dần trong nửa đầu của bước thay vì đổi hướng tức thì
        const from = Math.atan2(before[0], before[1])
        const turn = Math.atan2(Math.sin(Math.atan2(direction[0], direction[1]) - from), Math.cos(Math.atan2(direction[0], direction[1]) - from))
        const angle = from + turn * Math.min(progress * 2, 1)
        drawHead(...at(size, neck, direction, progress), angle, isDead)
        if (isWrapped(size, neck, head)) drawHead(...at(size, head, direction, progress - 1), angle, isDead)
    }

    const drawFood = ({ food: current, size }, now) => {
        if (!current) return
        if (food.cell !== current.cell) food = { cell: current.cell, since: now }
        const grow = reduceMotion ? 1 : easeOut(Math.min((now - food.since) / POP_MS, 1))
        const pulse = reduceMotion ? 1 : 1 + 0.06 * Math.sin(now / (current.isBonus ? 110 : 220))
        const [x, y] = at(size, current.cell, [0, 0], 0)
        const radius = cell * 0.36 * grow * pulse

        if (current.isBonus) {
            context.fillStyle = 'rgba(0, 51, 201, .22)'
            context.beginPath()
            context.arc(x, y, radius * 1.6, 0, Math.PI * 2)
            context.fill()
            context.fillStyle = COLORS.bonus
            context.beginPath()
            for (let i = 0; i < 10; i += 1) {
                const r = i % 2 ? radius * 0.55 : radius * 1.25
                const a = -Math.PI / 2 + (i * Math.PI) / 5
                context.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
            }
            context.fill()
            return
        }
        context.fillStyle = COLORS.food
        context.beginPath()
        context.arc(x, y, radius, 0, Math.PI * 2)
        context.fill()
        context.fillStyle = 'rgba(255, 255, 255, .5)'
        context.beginPath()
        context.arc(x - radius * 0.35, y - radius * 0.35, radius * 0.24, 0, Math.PI * 2)
        context.fill()
        context.fillStyle = COLORS.leaf
        context.beginPath()
        context.ellipse(x + radius * 0.28, y - radius * 1.05, radius * 0.4, radius * 0.18, -0.6, 0, Math.PI * 2)
        context.fill()
    }

    const drawEffects = (now) => {
        effects = effects.filter(({ since, duration }) => now - since < duration)
        for (const { kind, since, duration, x, y, text, color } of effects) {
            if (kind !== 'eat') continue
            const t = Math.max(now - since, 0) / duration
            const [px, py] = [x * canvas.width, y * canvas.height]
            context.globalAlpha = 1 - t
            context.fillStyle = color
            if (!reduceMotion) {
                for (let i = 0; i < 8; i += 1) {
                    const a = (i * Math.PI) / 4
                    const distance = cell * (0.4 + 1.1 * easeOut(t))
                    context.beginPath()
                    context.arc(px + Math.cos(a) * distance, py + Math.sin(a) * distance, cell * 0.1 * (1 - t), 0, Math.PI * 2)
                    context.fill()
                }
            }
            const fontSize = Math.max(cell * 0.8, 14 * (canvas.width / canvas.clientWidth))
            context.font = `700 ${fontSize}px system-ui, sans-serif`
            context.textAlign = 'center'
            // Giữ chữ trong bàn khi ăn mồi sát mép
            context.fillText(text, Math.min(Math.max(px, fontSize), canvas.width - fontSize), Math.max(py - cell * (0.6 + t), fontSize))
            context.globalAlpha = 1
        }
    }

    const draw = (game, progress, now) => {
        const shake = reduceMotion ? null : effects.find(({ kind }) => kind === 'die')
        context.setTransform(1, 0, 0, 1, 0, 0)
        if (shake) {
            const t = Math.max(now - shake.since, 0) / shake.duration
            if (t < 1) context.translate(Math.sin(t * 40) * cell * 0.18 * (1 - t), 0)
        }
        context.drawImage(background, 0, 0)
        drawFood(game, now)
        drawSnake(game, progress)
        drawEffects(now)
    }

    return {
        resize,
        draw,
        eat: (game, text, isBonus, now) => {
            const [x, y] = at(game.size, headOf(game), [0, 0], 0)
            // Lưu theo tỉ lệ để xoay máy giữa chừng vẫn đúng chỗ
            effects.push({ kind: 'eat', since: now, duration: EFFECT_MS, x: x / canvas.width, y: y / canvas.height, text, color: isBonus ? COLORS.bonus : COLORS.food })
        },
        die: (now) => effects.push({ kind: 'die', since: now, duration: SHAKE_MS }),
        clear: () => { effects = [] },
        isAnimating: () => effects.length > 0
    }
}

/** Góc trên của mũi tên theo hướng, dùng cho các nút điều khiển. */
export const angleOf = (direction) => Math.atan2(STEPS[direction][0], STEPS[direction][1]) * (180 / Math.PI)
