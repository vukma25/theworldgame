const createWorker = () => new Worker(new URL('./bot.worker.js', import.meta.url))

/** Bot chạy trong một worker dùng lại cho mọi nước. Hỏi câu mới thì câu cũ bị bỏ, promise cũ không bao giờ trả về. */
export const createBot = () => {
    let worker = null
    let pending = null
    let lastId = 0

    const drop = () => {
        // Worker đang bận tính không nghe được lệnh dừng, chỉ có cách thay cái mới
        if (pending) {
            worker.terminate()
            worker = null
        }
        pending = null
    }

    return {
        think: (question) => {
            drop()
            worker ??= createWorker()
            lastId += 1
            const id = lastId
            return new Promise((resolve, reject) => {
                pending = id
                worker.onmessage = ({ data }) => {
                    if (data.id !== id) return
                    pending = null
                    resolve(data.cell)
                }
                worker.onerror = (event) => {
                    event.preventDefault()
                    drop()
                    reject(new Error('Không khởi động được máy chơi cờ. Hãy kiểm tra kết nối mạng.'))
                }
                worker.postMessage({ id, ...question })
            })
        },
        cancel: drop,
        destroy: () => {
            worker?.terminate()
            worker = null
            pending = null
        }
    }
}
