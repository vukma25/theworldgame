import api from '../../lib/api'

/** Người đã đăng nhập chơi đúng cấu hình chuẩn: server phát mã khởi tạo và chạy lại ván để tự tính điểm. */
export const requestRun = async (mode) => (await api.post('/game/snake/start', { mode })).data

export const submitRun = async (gameId, { turns, ticks }) => {
    const send = () => api.post(`/game/snake/${gameId}/finish`, { turns, ticks })
    // Gửi lại cùng một ván thì server chỉ ghi một lần, nên mạng lỗi có thể gửi lại ngay
    const { data } = await send().catch((error) => {
        if (!error.response || error.response.status >= 500) return send()
        throw error
    })
    return data
}

export const fetchBest = async (mode) => (await api.get(`/leaderboard/snake:${mode}`)).data.me?.stats.score ?? 0

// Kỷ lục trong máy tách theo cấu hình, vì bàn nhỏ hay tốc độ chậm không so được với nhau.
const bestKey = ({ mode, size, speed }) => `snake_best:${mode}:${size}:${speed}`
export const readLocalBest = (config) => Number(localStorage.getItem(bestKey(config))) || 0
export const saveLocalBest = (config, score) => {
    if (score > readLocalBest(config)) localStorage.setItem(bestKey(config), String(score))
}
