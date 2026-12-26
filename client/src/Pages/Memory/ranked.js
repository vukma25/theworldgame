import api from '../../lib/api'
import { errorMessage } from '../../features/auth/authApi'
import { rankedEnded, rankedFlipped, rankedSettled, rankedWaiting, startRankedGame, startLocalGame } from '../../redux/features/memory'
import { EMOJI_POOL, shuffle } from './Function'

/** Giống CARD_COUNTS ở server/modules/memory/service.js. Bàn nhỏ hơn chỉ chơi tại máy. */
export const RANKED_CARDS = [16, 20, 24, 30, 36]

export const FLIP_BACK_MS = 700

const startLocal = () => (dispatch, getState) => {
    const chosen = shuffle(EMOJI_POOL).slice(0, getState().memory.pairs)
    dispatch(startLocalGame(shuffle([...chosen, ...chosen])))
}

/** Mở ván. Trả về thông báo lỗi nếu ván đáng lẽ được xếp hạng lại phải chơi tại máy. */
export const startPlaying = () => async (dispatch, getState) => {
    const { memory: { pairs, round }, auth: { user } } = getState()
    if (!user || !RANKED_CARDS.includes(pairs * 2)) {
        dispatch(startLocal())
        return null
    }
    try {
        const { data } = await api.post('/game/memory/start', { cards: pairs * 2 })
        if (getState().memory.round === round) dispatch(startRankedGame(data.gameId))
        return null
    } catch (error) {
        if (getState().memory.round !== round) return null
        dispatch(startLocal())
        return `${errorMessage(error)} Ván này không được ghi nhận.`
    }
}

/** Lật một thẻ của ván do server giữ. Trả về thông báo lỗi, hoặc null. */
export const flipRanked = (index) => async (dispatch, getState) => {
    const { gameId, step } = getState().memory
    const isCurrent = () => getState().memory.gameId === gameId
    dispatch(rankedWaiting(index))
    try {
        const { data } = await api.post(`/game/memory/${gameId}/flip`, { index, step })
        if (!isCurrent()) return null
        const last = data.last && {
            ...data.last,
            value: EMOJI_POOL[data.last.value],
            first: data.last.first && { ...data.last.first, value: EMOJI_POOL[data.last.first.value] }
        }
        dispatch(rankedFlipped({ ...data, last }))
        // Đủ hai thẻ: để người chơi nhìn một lúc rồi mới úp lại
        if (last?.first) setTimeout(() => { if (isCurrent()) dispatch(rankedSettled({ ...data, last })) }, FLIP_BACK_MS)
        return null
    } catch (error) {
        if (!isCurrent()) return null
        dispatch(error.response?.status === 404 ? rankedEnded() : rankedWaiting(null))
        return errorMessage(error)
    }
}

/** Đồng hồ đếm ngược đã hết: báo server để ván được tính là thua. */
export const reportTimeout = () => async (dispatch, getState) => {
    const { gameId } = getState().memory
    if (!gameId) return
    // Không báo được cũng không sao, ván chưa xong thì không lên bảng.
    await api.post(`/game/memory/${gameId}/give-up`).catch(() => {})
}
