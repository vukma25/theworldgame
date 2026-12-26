import { useEffect, useReducer } from 'react'

/** Số giây đã qua (hoặc còn lại nếu âm) so với một mốc giờ của server, tự vẽ lại theo thời gian. */
export const useSecondsSince = (time, clockOffset) => {
    const [, redraw] = useReducer((count) => count + 1, 0)
    useEffect(() => {
        if (!time) return
        const timer = setInterval(redraw, 250)
        return () => clearInterval(timer)
    }, [time])
    return time ? (Date.now() - clockOffset - time) / 1000 : 0
}
export const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
