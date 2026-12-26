import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { errorMessage } from '../features/auth/authApi'
import api from '../lib/api'

const IDLE = { status: 'idle', users: [], games: [], hasMoreUsers: false, error: null }

/** Tìm người chơi và game. Giữ kết quả cũ trong lúc tải kết quả mới để danh sách không nhấp nháy. */
export function useSearch(query, { limit = 5, delay = 250 } = {}) {
    const userId = useSelector((state) => state.auth.user?._id)
    const [state, setState] = useState(IDLE)
    const [attempt, setAttempt] = useState(0)
    const q = query.trim()

    useEffect(() => {
        if (!q) {
            setState(IDLE)
            return
        }
        // Hủy yêu cầu cũ khi gõ tiếp, để câu trả lời đến muộn không đè lên kết quả mới.
        const controller = new AbortController()
        setState((current) => ({ ...current, status: 'loading', error: null }))
        const timer = setTimeout(() => {
            api.get('/search', { params: { q, limit }, signal: controller.signal }).then(
                ({ data }) => setState({ ...data, status: 'ready', error: null }),
                (reason) => { if (!controller.signal.aborted) setState({ ...IDLE, status: 'error', error: errorMessage(reason) }) }
            )
        }, delay)
        return () => {
            clearTimeout(timer)
            controller.abort()
        }
    }, [q, limit, delay, userId, attempt])

    return { ...state, retry: () => setAttempt((n) => n + 1) }
}
