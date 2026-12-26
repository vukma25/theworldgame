import api from '../../lib/api'
import { errorMessage } from '../../features/auth/authApi'
import { newGame, setStatus, submitted, submitting } from '../../redux/features/fastfinger'
import { renderParagraph } from '../../VocabResource/typing'

/**
 * Người đã đăng nhập: server tạo đoạn văn, đo thời gian và chấm điểm. Khách: tất cả tính tại máy.
 * Gõ lại đoạn cũ không được xếp hạng, vì đã biết trước nội dung.
 */
const begin = (game) => (dispatch) => {
    dispatch(newGame(game))
    dispatch(setStatus('playing'))
}

/** Trả về thông báo lỗi nếu bài đáng lẽ được xếp hạng lại phải chơi tại máy. */
export const startNew = () => async (dispatch, getState) => {
    const { auth: { user }, fastfinger: { options } } = getState()
    if (!user) {
        dispatch(begin({ paragraph: renderParagraph(options) }))
        return null
    }
    try {
        dispatch(begin((await api.post('/game/fastfinger/start', options)).data))
        return null
    } catch (error) {
        dispatch(begin({ paragraph: renderParagraph(options) }))
        return `${errorMessage(error)} Bài này không được ghi nhận.`
    }
}

export const startAgain = () => (dispatch, getState) => {
    dispatch(begin({ paragraph: getState().fastfinger.targetParagraph }))
}

const MAX_WORD = 64 // giới hạn của server
const isRetryable = (error) => !error.response || error.response.status >= 500

/** Hết giờ hoặc gõ hết đoạn. Trả về thông báo lỗi, hoặc null. */
export const finish = () => async (dispatch, getState) => {
    const { status, gameId, userInput } = getState().fastfinger
    if (status !== 'playing') return null
    dispatch(setStatus('finished'))
    if (!gameId) return null

    dispatch(submitting())
    const words = userInput.map((word) => word.slice(0, MAX_WORD))
    const send = () => api.post(`/game/fastfinger/${gameId}/finish`, { words })
    try {
        // Nộp lại cùng một bài thì server chỉ chấm một lần, nên mạng lỗi có thể gửi lại ngay
        const { data } = await send().catch((error) => { if (isRetryable(error)) return send(); throw error })
        dispatch(submitted({ gameId, result: data }))
        return null
    } catch (error) {
        dispatch(submitted({ gameId, result: null }))
        return errorMessage(error)
    }
}
