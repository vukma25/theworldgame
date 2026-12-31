import { useCallback, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Chess } from 'chess.js'
import { COLORS, fromUci, pgnOf, playOn, readResult, remainingOf, targetsFrom } from './rules'

/**
 * Ván online với cùng giao diện như useMatch, để trang cờ dùng chung một bàn. Server giữ luật và đồng hồ;
 * ở đây chỉ giữ một ván chess.js đi theo danh sách nước server gửi, cộng tối đa một nước vừa đi chưa được trả lời.
 */
export default function useOnlineChess({ game, send }) {
    const userId = useSelector((state) => state.auth.user?._id)
    const clockOffset = useSelector((state) => state.onlineGame.clockOffset)
    const [draft, setDraft] = useState(null) // { turn, uci, clock }
    const board = useRef(null)
    board.current ??= { chess: new Chess(), plies: [] }

    const { matchId, pool, players, moves, result: ended, left, turnStartedAt } = game
    const pending = draft && !ended && draft.turn === moves.length ? draft : null

    const plies = useMemo(() => {
        const wanted = pending ? [...moves, pending.uci] : moves
        const { chess } = board.current
        const kept = [...board.current.plies]
        const same = kept.findIndex(({ uci }, index) => uci !== wanted[index])
        while (same >= 0 && kept.length > same) {
            chess.undo()
            kept.pop()
        }
        // Giữ nguyên mảng cũ khi không có gì đổi, để bàn cờ không vẽ lại
        if (same < 0 && kept.length === wanted.length) return board.current.plies
        for (const uci of wanted.slice(kept.length)) kept.push(playOn(chess, fromUci(uci)))
        board.current.plies = kept
        return kept
    }, [moves, pending])

    const side = COLORS[Math.max(players.findIndex(({ _id }) => _id === userId), 0)]
    const config = useMemo(() => ({
        type: 'online', side, players: Object.fromEntries(players.map((player, seat) => [COLORS[seat], {
            name: player.username || 'Người chơi', avatar: player.avatar, frame: player.frame, elo: ended?.ratings?.[seat].after ?? player.rating
        }]))
    }), [side, players, ended])
    const result = useMemo(() => ended && readResult(ended), [ended])
    const clock = useMemo(() => {
        if (pending) return pending.clock
        if (!left) return null
        // Hai nước đầu chưa tính giờ
        const running = !ended && moves.length >= 2 ? COLORS[moves.length % 2] : null
        // Đổi mốc giờ của server sang đồng hồ đơn điệu của máy này
        return { left: { w: left[0], b: left[1] }, running, since: performance.now() - (Date.now() - clockOffset - turnStartedAt) }
    }, [pending, left, ended, moves.length, clockOffset, turnStartedAt])

    const latest = useRef(null)
    latest.current = { plies, clock, result, pending }

    const move = useCallback((wanted) => {
        const { plies: current, clock: now, result: over, pending: waiting } = latest.current
        if (over || waiting || COLORS[current.length % 2] !== side) return null
        const ply = playOn(board.current.chess, wanted)
        if (!ply) return null
        // Chỉ thử cho biết hợp lệ. Danh sách nước ở trên mới là chỗ duy nhất làm thay đổi ván
        board.current.chess.undo()
        const turn = current.length
        const mine = { turn, uci: ply.uci, clock: now && { left: { w: remainingOf(now, 'w'), b: remainingOf(now, 'b') }, running: null, since: 0 } }
        latest.current.pending = mine // chặn đi hai nước trước khi kịp vẽ lại
        setDraft(mine)
        send('game:play', { matchId, move: ply.uci, turn }).then((isAccepted) => {
            if (isAccepted) return
            if (latest.current.pending === mine) latest.current.pending = null
            setDraft((other) => (other === mine ? null : other))
            // Có thể nước đã tới nơi mà mất câu trả lời, nên hỏi lại cho chắc
            send('game:sync', { matchId })
        })
        return ply
    }, [matchId, send, side])

    const movesFrom = useCallback((square) => targetsFrom(board.current.chess, square), [])
    const pgn = useCallback((names) => pgnOf(board.current.chess, { event: `Online ${pool.split(':')[1]}`, names, result: latest.current.result }), [pool])
    const end = useCallback(({ winner }) => send(winner ? 'game:resign' : 'game:draw', { matchId }), [matchId, send])

    return { id: matchId, config, plies, result, clock, move, movesFrom, pgn, end }
}
