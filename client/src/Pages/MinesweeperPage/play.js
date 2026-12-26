import api from '../../lib/api'
import { errorMessage } from '../../features/auth/authApi'
import { bindFlag, openCell, rankedEnded, rankedOpened, rankedPending, rankedReady } from '../../redux/features/minesweeper'
import { handleClickCell, handleToggleFlag, soundEffectExplosion, soundEffectOpen } from './Functions'

/**
 * Có hai kiểu ván:
 * - Khách và chế độ Custom: mọi thứ tính tại máy, không gọi server, không ghi kết quả.
 * - Người đã đăng nhập, ba mức có sẵn: server giữ vị trí mìn và thời gian. Client gửi ô muốn mở rồi vẽ câu trả lời.
 *   Cờ chỉ có ý nghĩa với người chơi nên vẫn ở máy, trừ lúc cắm đủ số cờ thì hỏi server đã thắng chưa.
 */
let queue = Promise.resolve()

/** Các yêu cầu của một ván phải tới server đúng thứ tự bấm. */
const enqueue = (task) => {
    queue = queue.then(task, task)
    return queue
}

const post = async (path, body) => (await api.post(`/game/minesweeper/${path}`, body)).data
const isGone = (error) => error.response?.status === 404

/** Trả về thông báo lỗi nếu không mở được ván xếp hạng; khi đó ván này chơi tại máy. */
export const startRanked = (difficulty) => (dispatch, getState) => {
    const { round } = getState().minesweeper
    return enqueue(async () => {
        if (getState().minesweeper.round !== round) return null
        try {
            const { gameId } = await post('start', { difficulty })
            dispatch(rankedReady({ round, gameId }))
            return null
        } catch (error) {
            dispatch(rankedReady({ round, gameId: null }))
            return `${errorMessage(error)} Ván này không được ghi nhận.`
        }
    })
}

/** Gửi một thao tác của ván hiện tại. Người chơi đã sang ván khác thì bỏ qua. */
const send = (action, body, { index, onLocal } = {}) => (dispatch, getState) => {
    const { round } = getState().minesweeper
    if (index !== undefined) dispatch(rankedPending({ index, pending: true }))
    return enqueue(async () => {
        const game = getState().minesweeper
        if (game.round !== round) return null
        try {
            // Server không mở được ván: chuyển sang chơi tại máy.
            if (!game.ranked) return onLocal?.() ?? null
            if (game.ranked.result) return null
            const data = await post(`${game.ranked.gameId}/${action}`, body)
            if (getState().minesweeper.round !== round) return null
            if (data.opened.length) soundEffectOpen()
            if (data.result?.reason === 'mine') soundEffectExplosion()
            dispatch(rankedOpened(data))
            return null
        } catch (error) {
            if (getState().minesweeper.round !== round) return null
            if (isGone(error)) dispatch(rankedEnded('Ván này đã kết thúc vì bạn mở ván khác hoặc để quá lâu'))
            return errorMessage(error)
        } finally {
            if (index !== undefined && getState().minesweeper.round === round) dispatch(rankedPending({ index, pending: false }))
        }
    })
}

const openLocally = (index) => (dispatch, getState) => {
    const next = handleClickCell(index, { ...getState().minesweeper, logError: '' })
    dispatch(openCell(next))
    return next.logError || null
}

/** Mở một ô. Trả về thông báo để hiện cho người chơi, hoặc null. */
export const openAt = (index) => (dispatch, getState) => {
    const { ranked, gameOver, cells } = getState().minesweeper
    if (gameOver) return null
    if (!ranked || cells[index].flag) return dispatch(openLocally(index))
    if (cells[index].opened || cells[index].pending) return null
    return dispatch(send('open', { index }, { index, onLocal: () => dispatch(openLocally(index)) }))
}

export const toggleFlagAt = (index) => (dispatch, getState) => {
    if (getState().minesweeper.gameOver) return null
    const next = handleToggleFlag(index, { ...getState().minesweeper, logError: '' })
    dispatch(bindFlag(next))
    if (next.logError) return next.logError
    if (!next.ranked || next.flag > 0 || next.firstClick) return null
    const flags = next.cells.flatMap((cell, i) => (cell.flag ? [i] : []))
    return dispatch(send('flags', { flags }))
}

/** Đồng hồ ở máy đã hết: báo server để ván được tính là thua. */
export const reportTimeout = () => send('give-up')
