import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { gameClosed } from '../../redux/features/onlineGame'

const ACK_TIMEOUT_MS = 8000
const NOTICES = {
    'opponent-left': 'Đối thủ đã rời đi.',
    'opponent-absent': 'Đối thủ không vào trận. Đang tìm người khác cho bạn.',
    'not-ready': 'Bạn không vào kịp nên trận đã bị hủy.'
}

/**
 * Phần online của một trang game ("caro", "chess"). `stage` cho biết trang cần hiện gì:
 * 'none' (chơi trên máy như thường), 'finding' (đang ghép trận) hoặc 'game' (bàn online).
 */
export const useOnlineMatch = (gameName) => {
    const dispatch = useDispatch()
    const socket = useSelector((state) => state.socket.socket)
    const match = useSelector((state) => state.matchmaking)
    const onlineGame = useSelector((state) => state.onlineGame.game)
    const [isBusy, setIsBusy] = useState(false)
    const [log, setLog] = useState({ message: '', type: 'error' })

    const belongs = (pool) => Boolean(pool?.startsWith(`${gameName}:`))
    const { status, matchId } = match
    const isFinding = belongs(match.pool) && ['searching', 'matched'].includes(status)
    const isPlaying = belongs(match.pool) && status === 'playing'
    // Ván đã xong vẫn hiện cho tới khi người chơi đóng hoặc tìm trận mới
    const game = belongs(onlineGame?.pool) && !isFinding && !(isPlaying && matchId !== onlineGame.matchId) ? onlineGame : null
    const stage = (game && 'game') || (isFinding || isPlaying ? 'finding' : 'none')

    /** Trả về true nếu server đã nhận. */
    const send = useCallback(async (event, payload = {}) => {
        setIsBusy(true)
        try {
            const reply = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck(event, payload)
            if (!reply.ok) setLog({ message: reply.message, type: 'error' })
            return reply.ok
        } catch {
            setLog({ message: 'Máy chủ không phản hồi. Hãy kiểm tra kết nối mạng.', type: 'error' })
            return false
        } finally {
            setIsBusy(false)
        }
    }, [socket])

    // Đang ở trang này nghĩa là đã sẵn sàng, không bắt bấm thêm nút nào
    useEffect(() => {
        if (isFinding && status === 'matched') socket?.emit('match:ready', { matchId })
    }, [isFinding, status, matchId, socket])

    const current = useRef(null)
    current.current = { isFinding, socket }
    useEffect(() => {
        // Ván xong từ trước khi vào trang (nhận ở trang khác) thì không hiện lại
        dispatch(gameClosed({ onlyFinished: true }))
        return () => {
            // Rời trang thì thôi tìm, để không bị ghép trận lúc đang làm việc khác
            if (current.current.isFinding) current.current.socket?.emit('queue:leave')
            dispatch(gameClosed({ onlyFinished: true }))
        }
    }, [dispatch])

    return {
        stage, match, game, isBusy, send, log, setLog,
        isConnected: status !== 'loading',
        notice: NOTICES[match.notice],
        find: (pool) => send('queue:join', { pool }),
        cancel: () => send('queue:leave'),
        close: () => dispatch(gameClosed())
    }
}
