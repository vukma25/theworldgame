const ENGINE_URL = '/stockfish/stockfish-19-lite-single.js'

/** Lỗi báo rằng lượt tính đã bị thay bằng lượt khác, người gọi cứ bỏ qua. */
export class SearchCancelled extends Error {}

const parseInfo = (line) => {
    const words = line.split(' ')
    const valueOf = (key) => {
        const index = words.indexOf(key)
        return index < 0 ? null : words[index + 1]
    }
    const move = valueOf('pv')
    const kind = valueOf('score')
    if (!move || !kind) return null
    const value = Number(words[words.indexOf('score') + 2])
    return {
        rank: Number(valueOf('multipv') ?? 1),
        depth: Number(valueOf('depth')),
        cp: kind === 'cp' ? value : null,
        mate: kind === 'mate' ? value : null,
        move
    }
}

/**
 * Một Stockfish chạy trong worker và sống suốt trang. Trước đây mỗi nước đi lại tạo worker mới, tức là nạp và
 * biên dịch lại cả động cơ, nên trang bị khựng.
 * Động cơ chỉ tính được một thế cờ một lúc: yêu cầu mới sẽ dừng yêu cầu cũ rồi mới chạy.
 */
export const createEngine = (createWorker = () => new Worker(ENGINE_URL)) => {
    let isReady = false
    let failure = null
    let current = null
    let queued = null
    const worker = createWorker()
    const send = (command) => worker.postMessage(command)

    const run = (job) => {
        current = job
        for (const [name, value] of Object.entries(job.options)) send(`setoption name ${name} value ${value}`)
        send(`position startpos${job.moves.length ? ` moves ${job.moves.join(' ')}` : ''}`)
        send(`go ${job.go}`)
    }

    const runQueued = () => {
        if (!queued || !isReady || current) return
        const job = queued
        queued = null
        run(job)
    }

    const cancel = () => {
        queued?.reject(new SearchCancelled())
        queued = null
        if (!current || current.isCancelled) return
        current.isCancelled = true
        current.reject(new SearchCancelled())
        send('stop')
    }

    worker.onmessage = ({ data }) => {
        const line = String(data)
        if (line.startsWith('uciok')) {
            send('setoption name Hash value 16')
            send('isready')
        } else if (line.startsWith('readyok')) {
            isReady = true
            runQueued()
        } else if (line.startsWith('info ') && current && !current.isCancelled) {
            const info = parseInfo(line)
            if (info) current.lines[info.rank - 1] = info
        } else if (line.startsWith('bestmove') && current) {
            const job = current
            current = null
            const best = line.split(' ')[1]
            if (!job.isCancelled) job.resolve({ best: best === '(none)' ? null : best, lines: job.lines.filter(Boolean) })
            runQueued()
        }
    }
    worker.onerror = (event) => {
        event.preventDefault?.()
        failure = new Error('Không khởi động được máy chơi cờ')
        current?.reject(failure)
        queued?.reject(failure)
        current = null
        queued = null
    }
    send('uci')

    return {
        /** `moves` là các nước đã đi dạng e2e4, để động cơ biết cả việc lặp lại thế cờ. */
        search: ({ moves, options, go }) => {
            cancel()
            if (failure) return Promise.reject(failure)
            return new Promise((resolve, reject) => {
                queued = { moves, options, go, resolve, reject, lines: [], isCancelled: false }
                runQueued()
            })
        },
        cancel,
        hasFailed: () => failure !== null,
        destroy: () => {
            cancel()
            worker.terminate()
        }
    }
}
