import { FURY_TICKS, step } from './engine'
import { createRenderer } from './renderer'
import { createSounds } from './sounds'
import { TICKS_PER_PACKET, createMirror, unpack } from './wire'
import { TICK_RATE } from './world'

const TICK_MS = 1000 / TICK_RATE
const MAX_FRAME_MS = 100
/** Server im lặng quá ngần này lượt thì ngừng đoán, xe đứng lại chờ. */
const MAX_PENDING = 45
const REJOIN_MS = 1000
/** Đoán sai thì xe trượt dần về đúng chỗ thay vì nhảy. Sai xa hơn mức này là đã sang lượt mới, đặt thẳng về chỗ mới. */
const SHIFT_KEEP = 0.85
const MAX_SHIFT = 120
/** Những gì client tự thấy ngay. Sát thương, hạ xe, nhặt đồ thì đợi server báo. */
const LOCAL_EVENTS = new Set(['shot', 'hit', 'blast'])

/**
 * Trận online. Server tính mọi thứ, nhưng tin đi về mất một lúc, nên client chạy trước chính luật chơi đó: phím của mình có
 * tác dụng ngay, đối thủ thì coi như vẫn giữ phím cũ. Mỗi gói tin tới là quay về trạng thái của server rồi chạy lại các lượt
 * server chưa kịp xử lý, nhờ đó mọi thứ trên màn hình cùng nằm ở một thời điểm và né đạn đúng như mắt thấy.
 */
export const createOnlineController = (canvas, { socket, matchId, seat, onProgress, onReplaced }) => {
    const renderer = createRenderer(canvas)
    const sounds = createSounds()
    const game = createMirror()
    const [me, rival] = [game.tanks[seat], game.tanks[1 - seat]]
    game.playerId = me.id
    rival.look = 'rival'
    canvas.style.visibility = 'hidden'

    let isStarted = false // đã có gói tin đầu tiên
    let isStopped = false
    let isReplaced = false
    let frame = 0
    let last = 0
    let waited = 0
    let buttons = 0
    let rivalKeys = 0
    let seq = 0
    let batch = []
    let pending = [] // { seq, keys } của các lượt server chưa xác nhận
    let retry = null
    let reported = ''

    const report = () => {
        const isWaiting = !isStarted || pending.length >= MAX_PENDING
        const summary = {
            hp: Math.ceil(me.hp), maxHp: me.maxHp, armor: Math.ceil(me.armor), rage: Math.floor(me.rage), fury: Math.ceil((me.fury / FURY_TICKS) * 100),
            rivalHp: Math.ceil(rival.hp), rivalArmor: Math.ceil(rival.armor),
            mine: game.scores[seat], theirs: game.scores[1 - seat],
            seconds: Math.max(Math.ceil(game.clock / TICK_RATE), 0),
            countdown: game.resetAt === null ? Math.max(Math.ceil((game.frozenUntil - game.tick) / TICK_RATE), 0) : 0,
            isWaiting,
        }
        const key = Object.values(summary).join()
        if (key === reported) return
        reported = key
        onProgress(summary)
    }

    const run = (keys) => step(game, { [me.id]: keys, [rival.id]: rivalKeys })

    const advance = (now) => {
        seq += 1
        pending.push({ seq, keys: buttons })
        batch.push(buttons)
        if (batch.length === TICKS_PER_PACKET) {
            socket.emit('tank:input', { seq: seq - batch.length + 1, buttons: batch })
            batch = []
        }
        run(buttons)
        game.tanks.forEach((tank) => { tank.shift = tank.shift?.map((value) => value * SHIFT_KEEP) })
        const seen = game.events.filter(({ type }) => LOCAL_EVENTS.has(type))
        renderer.show(seen, me.id, now)
        sounds.play(seen, me.id)
    }

    const onPacket = (data) => {
        const now = performance.now()
        const shown = game.tanks.map(({ x, y, shift = [0, 0] }) => [x + shift[0], y + shift[1]])
        unpack(game, data)
        rivalKeys = data.keys[1 - seat]
        pending = pending.filter((item) => item.seq > data.ack)
        pending.forEach(({ keys }) => run(keys))
        game.tanks.forEach((tank, index) => {
            const shift = [shown[index][0] - tank.x, shown[index][1] - tank.y]
            tank.shift = isStarted && Math.abs(shift[0]) + Math.abs(shift[1]) < MAX_SHIFT ? shift : [0, 0]
        })
        if (!isStarted) {
            isStarted = true
            last = now
            renderer.resize(game)
            canvas.style.visibility = ''
        }
        renderer.show(data.events, me.id, now)
        sounds.play(data.events, me.id)
        schedule()
    }

    const schedule = () => { if (!frame) frame = requestAnimationFrame(loop) }
    const loop = (now) => {
        frame = 0
        const isRunning = isStarted && !isStopped && !isReplaced
        if (isRunning) {
            waited += Math.min(Math.max(now - last, 0), MAX_FRAME_MS)
            last = now
            for (; waited >= TICK_MS; waited -= TICK_MS) {
                if (pending.length < MAX_PENDING) advance(now)
            }
        }
        report()
        sounds.drive(isRunning && Math.abs(me.forward) + Math.abs(me.strafe) > 20)
        // Chưa biết đang ở bản đồ nào thì chưa vẽ
        if (!isStarted) return
        renderer.draw(game, isRunning && pending.length < MAX_PENDING ? waited / TICK_MS : 1, now)
        if (isRunning || renderer.isAnimating()) schedule()
    }

    const join = () => {
        clearTimeout(retry)
        if (isStopped) return
        Object.assign(game, { bullets: [] })
        seq = 0
        batch = []
        pending = []
        isReplaced = false
        // Sân có thể chưa kịp mở, hoặc server vừa khởi động lại
        socket.timeout(REJOIN_MS * 5).emit('tank:join', { matchId }, (error, reply) => {
            if ((error || !reply.ok) && !isStopped) retry = setTimeout(join, REJOIN_MS)
        })
        schedule()
    }
    const onTaken = () => {
        isReplaced = true
        onReplaced()
    }

    socket.on('tank:state', onPacket)
    socket.on('tank:replaced', onTaken)
    // Có mạng lại thì vào sân lại
    socket.on('connect', join)
    const observer = new ResizeObserver(() => {
        if (!isStarted) return
        renderer.resize(game)
        renderer.draw(game, 1, performance.now())
    })
    observer.observe(canvas)
    if (socket.connected) join()

    const stop = () => {
        isStopped = true
        clearTimeout(retry)
        sounds.drive(false)
    }
    return {
        press: (next) => { buttons = next },
        mute: sounds.mute,
        /** Giành lại quyền điều khiển từ tab khác. */
        join,
        /** Trận đã xong: để nguyên cảnh cuối trên màn hình. */
        stop,
        destroy: () => {
            stop()
            cancelAnimationFrame(frame)
            observer.disconnect()
            socket.off('tank:state', onPacket)
            socket.off('tank:replaced', onTaken)
            socket.off('connect', join)
            socket.emit('tank:leave')
        },
    }
}
