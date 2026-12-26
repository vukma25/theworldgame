import { BONUS_SCORE, FOOD_SCORE, createGame, encodeTurn, isOpposite, lengthOf, scoreOf, step } from './engine'
import { createRenderer } from './renderer'

// Trình duyệt khựng lâu hơn mức này thì rắn chậm lại, chứ không nhảy vọt nhiều ô rồi đâm vào tường.
const MAX_FRAME_MS = 100
/** Nhớ trước tối đa hai lượt rẽ, đủ để quay đầu bằng hai lần bấm liền nhau. */
const MAX_QUEUE = 2

const vibrate = (pattern) => { try { navigator.vibrate?.(pattern) } catch { /* không hỗ trợ thì thôi */ } }

/**
 * Vòng lặp của game, nằm ngoài React: mỗi khung hình chỉ vẽ lại canvas, React chỉ được báo khi điểm đổi hoặc hết ván.
 */
export const createController = (canvas, { onProgress, onOver }) => {
    const renderer = createRenderer(canvas)
    let game = null
    let isRunning = false
    let frame = 0
    let last = 0
    let waited = 0 // thời gian đã trôi qua kể từ bước gần nhất
    let queue = []
    let turns = []
    let lastTurn = 0

    const progress = () => {
        if (game.over || game.tick === 0) return 1
        return Math.min(waited / game.interval, 1)
    }

    const report = () => onProgress({ score: scoreOf(game), length: lengthOf(game) })

    const advance = (now) => {
        const turn = queue.length ? queue.shift() : null
        if (turn !== null) {
            turns.push(encodeTurn(game.tick - lastTurn, turn))
            lastTurn = game.tick
        }
        const { isBonus } = game.food
        if (step(game, turn)) {
            renderer.eat(game, `+${isBonus ? BONUS_SCORE : FOOD_SCORE}`, isBonus, now)
            vibrate(isBonus ? 30 : 10)
            report()
        }
        if (!game.over) return
        isRunning = false
        if (game.over !== 'full') renderer.die(now)
        vibrate([40, 40, 80])
        onOver({ score: scoreOf(game), length: lengthOf(game), reason: game.over, turns, ticks: game.tick })
    }

    const loop = (now) => {
        frame = 0
        if (isRunning) {
            waited += Math.min(Math.max(now - last, 0), MAX_FRAME_MS)
            last = now
            while (isRunning && waited >= game.interval) {
                waited -= game.interval
                advance(now)
            }
        }
        renderer.draw(game, progress(), now)
        // Tạm dừng hoặc hết ván thì ngừng hẳn vòng lặp để đỡ tốn pin
        if (isRunning || renderer.isAnimating()) schedule()
    }

    const schedule = () => { if (!frame) frame = requestAnimationFrame(loop) }

    const reset = (config, seed) => {
        game = createGame(config, seed)
        isRunning = false
        waited = 0
        queue = []
        turns = []
        lastTurn = 0
        renderer.clear()
        renderer.resize(game)
        report()
        schedule()
    }

    const resume = () => {
        if (!game || game.over || isRunning) return
        isRunning = true
        last = performance.now()
        schedule()
    }

    const observer = new ResizeObserver(() => {
        if (!game) return
        // Đổi kích thước làm trắng canvas nên vẽ lại ngay trong cùng khung hình, tránh nháy
        renderer.resize(game)
        renderer.draw(game, progress(), performance.now())
    })
    observer.observe(canvas)

    return {
        /** Bày bàn chờ, chưa chạy. */
        reset,
        start: (config, seed) => {
            reset(config, seed)
            resume()
        },
        pause: () => { isRunning = false },
        resume,
        turn: (direction) => {
            if (!isRunning || queue.length >= MAX_QUEUE) return
            const current = queue.length ? queue[queue.length - 1] : game.direction
            if (direction !== current && !isOpposite(direction, current)) queue.push(direction)
        },
        destroy: () => {
            isRunning = false
            cancelAnimationFrame(frame)
            observer.disconnect()
        }
    }
}
