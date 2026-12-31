import { FURY_TICKS, SHIELD_TICKS, createGame, playerOf, step } from './engine'
import { createRenderer } from './renderer'
import { createSounds } from './sounds'
import { TICK_RATE, secondsOf } from './world'

const TICK_MS = 1000 / TICK_RATE
// Trình duyệt khựng lâu hơn mức này thì ván chậm lại, chứ không chạy bù hàng loạt lượt.
const MAX_FRAME_MS = 100

/** Những gì React cần hiện, đã làm tròn để chỉ vẽ lại khi con số thật sự đổi. */
const summaryOf = (game) => {
    const { hp, maxHp, armor, rage, fury, shield } = playerOf(game)
    return {
        hp: Math.ceil(hp), maxHp, armor: Math.ceil(armor), rage: Math.floor(rage),
        fury: Math.ceil((fury / FURY_TICKS) * 100), shield: Math.ceil((shield / SHIELD_TICKS) * 100),
        score: game.score, kills: game.kills, wave: game.wave,
        left: game.waiting.length + game.incoming.length + game.tanks.filter(({ team }) => team === 'enemy').length,
    }
}

/** Vòng lặp của game, nằm ngoài React: mỗi khung hình chỉ vẽ lại canvas, React chỉ được báo khi số liệu đổi. */
export const createController = (canvas, { onProgress, onWave, onOver }) => {
    const renderer = createRenderer(canvas)
    const sounds = createSounds()
    let game = null
    let isRunning = false
    let frame = 0
    let last = 0
    let waited = 0
    let buttons = 0
    let reported = ''

    const report = () => {
        const summary = summaryOf(game)
        const key = Object.values(summary).join()
        if (key === reported) return
        reported = key
        onProgress(summary)
    }

    const advance = (now) => {
        step(game, { [game.playerId]: buttons })
        renderer.show(game.events, game.playerId, now)
        sounds.play(game.events, game.playerId)
        game.events.forEach(({ type, wave }) => { if (type === 'wave' || type === 'cleared') onWave({ type, wave }) })
        if (!game.isOver) return
        isRunning = false
        report()
        onOver({ score: game.score, kills: game.kills, wave: game.wave, seconds: Math.round(secondsOf(game.tick)) })
    }

    const schedule = () => { if (!frame) frame = requestAnimationFrame(loop) }

    const loop = (now) => {
        frame = 0
        if (isRunning) {
            waited += Math.min(Math.max(now - last, 0), MAX_FRAME_MS)
            last = now
            while (isRunning && waited >= TICK_MS) {
                waited -= TICK_MS
                advance(now)
            }
            report()
        }
        const { forward, strafe } = playerOf(game)
        sounds.drive(isRunning && Math.abs(forward) + Math.abs(strafe) > 20)
        renderer.draw(game, isRunning ? waited / TICK_MS : 1, now)
        // Tạm dừng hoặc hết ván thì ngừng hẳn vòng lặp để đỡ tốn pin
        if (isRunning || renderer.isAnimating()) schedule()
    }

    const reset = (seed) => {
        game = createGame(seed)
        isRunning = false
        waited = 0
        renderer.clear()
        renderer.resize(game)
        report()
        schedule()
    }

    const resume = () => {
        if (!game || game.isOver || isRunning) return
        isRunning = true
        last = performance.now()
        schedule()
    }

    const observer = new ResizeObserver(() => {
        if (!game) return
        // Đổi kích thước làm trắng canvas nên vẽ lại ngay trong cùng khung hình, tránh nháy
        renderer.resize(game)
        renderer.draw(game, 1, performance.now())
    })
    observer.observe(canvas)

    return {
        /** Bày sân chờ, chưa chạy. */
        reset,
        start: (seed) => {
            reset(seed)
            resume()
        },
        pause: () => {
            isRunning = false
            sounds.drive(false)
        },
        resume,
        /** Các phím đang giữ, gộp thành một số (xem world.js). */
        press: (next) => { buttons = next },
        mute: sounds.mute,
        destroy: () => {
            isRunning = false
            sounds.drive(false)
            cancelAnimationFrame(frame)
            observer.disconnect()
        },
    }
}
