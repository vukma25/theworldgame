import api from '../../lib/api'
import { errorMessage } from '../../features/auth/authApi'
import { open } from '../../redux/features/modal'
import { newGame, rankedAnswered, rankedFailed, rankedFilled, start } from '../../redux/features/sudoku'
import SUDOKU_VARIANTS from './Variant'

/**
 * Ván của người đã đăng nhập: server giữ lời giải và thời gian, client gửi từng số điền vào.
 * Đề chỉ được phát khi bấm Start, để không ai xem trước đề lúc đồng hồ chưa chạy.
 */
const toRows = (cells, size) => Array.from({ length: size }, (_, row) => cells.slice(row * size, (row + 1) * size))

/** Bàn trống trong lúc chờ bấm Start. */
export const showBlank = (size) => newGame({ puzzle: toRows(Array(size * size).fill(0), size), answers: [], ranked: true })

/** Trả về thông báo lỗi, hoặc null. */
export const startRanked = (size, level) => async (dispatch) => {
    try {
        const difficulty = SUDOKU_VARIANTS[size].difficulties[level].name.toLowerCase()
        const { data } = await api.post('/game/sudoku/start', { size, difficulty })
        dispatch(newGame({ puzzle: toRows(data.puzzle, size), answers: [], ranked: true, gameId: data.gameId, remaining: data.remaining }))
        dispatch(start())
        return null
    } catch (error) {
        return errorMessage(error)
    }
}

/** Số hiện lên bàn ngay, đúng hay sai thì đợi server trả lời. Trả về thông báo lỗi, hoặc null. */
export const fillRanked = (row, col, value) => async (dispatch, getState) => {
    const { gameId, puzzle } = getState().sudoku
    dispatch(rankedFilled({ row, col, value }))
    try {
        const { data } = await api.post(`/game/sudoku/${gameId}/fill`, { index: row * puzzle.length + col, value })
        const isCurrent = getState().sudoku.gameId === gameId && !getState().sudoku.gameOver
        dispatch(rankedAnswered({ gameId, row, col, ...data }))
        if (isCurrent && data.result) dispatch(open())
        return null
    } catch (error) {
        dispatch(rankedFailed({ gameId, row, col }))
        return getState().sudoku.gameId === gameId ? errorMessage(error) : null
    }
}
