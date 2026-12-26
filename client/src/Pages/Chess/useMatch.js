import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { fromUci, opponentOf, pgnOf, playOn, remainingOf, targetsFrom } from './rules'

const IDLE = { id: 0, config: null, plies: [], result: null, clock: null }

const resultOf = (chess) => {
    if (chess.isCheckmate()) return { winner: opponentOf(chess.turn()), reason: 'checkmate' }
    if (chess.isStalemate()) return { winner: null, reason: 'stalemate' }
    if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient material' }
    if (chess.isThreefoldRepetition()) return { winner: null, reason: 'threefold repetition' }
    if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'the 50-move rule' }
    return null
}

/**
 * Một ván cờ. Luật do chess.js giữ; React chỉ nhận bản chụp là danh sách nước đi, nên không phải chép cả ván cờ
 * mỗi lần đổi. Mọi thao tác đều đọc trạng thái mới nhất qua ref, vì bot và đồng hồ gọi vào từ ngoài React.
 */
export default function useMatch() {
    const chess = useRef(null)
    chess.current ??= new Chess()
    const [match, setMatch] = useState(IDLE)
    const latest = useRef(match)

    const commit = useCallback((patch) => {
        latest.current = { ...latest.current, ...patch }
        setMatch(latest.current)
    }, [])

    const stopClock = () => {
        const { clock } = latest.current
        return clock && { left: { w: remainingOf(clock, 'w'), b: remainingOf(clock, 'b') }, running: null, since: 0 }
    }

    const end = useCallback((result) => {
        const { config, result: ended } = latest.current
        if (config && !ended) commit({ result, clock: stopClock() })
    }, [commit])

    const flag = useCallback((color) => {
        const winner = opponentOf(color)
        // Đối thủ chỉ còn vua thì không thể thắng dù mình hết giờ
        const canWin = chess.current.board().flat().some((piece) => piece?.color === winner && piece.type !== 'k')
        end({ winner: canWin ? winner : null, reason: canWin ? 'timeout' : 'timeout vs insufficient material' })
    }, [end])

    /** config: { type: 'bot' | 'local', bot, side, minutes } */
    const start = useCallback((config) => {
        chess.current.reset()
        const ms = config.minutes * 60_000
        commit({ id: latest.current.id + 1, config, plies: [], result: null, clock: ms ? { left: { w: ms, b: ms }, running: null, since: 0 } : null })
    }, [commit])

    /** Mở một ván online đã xong ra xem lại. moves: danh sách nước dạng "e2e4". */
    const review = useCallback((config, moves, result) => {
        chess.current.reset()
        commit({ id: latest.current.id + 1, config: { ...config, type: 'review' }, plies: moves.map((uci) => playOn(chess.current, fromUci(uci))), result, clock: null })
    }, [commit])

    const leave = useCallback(() => {
        chess.current.reset()
        commit({ ...IDLE, id: latest.current.id + 1 })
    }, [commit])

    /** Đi một nước. Trả về nước vừa đi, hoặc null nếu không hợp lệ. */
    const move = useCallback((wanted) => {
        const { config, result, plies, clock } = latest.current
        if (!config || result) return null
        if (clock?.running && remainingOf(clock, clock.running) === 0) {
            flag(clock.running)
            return null
        }
        const ply = playOn(chess.current, wanted)
        if (!ply) return null
        const next = resultOf(chess.current)
        const left = stopClock()
        commit({
            plies: [...plies, ply],
            result: next,
            // Đồng hồ bắt đầu chạy sau nước đầu tiên của Trắng
            clock: next || !left ? left : { ...left, running: opponentOf(ply.color), since: performance.now() }
        })
        return ply
    }, [commit, flag])

    /** Lùi lại cho tới lượt của `color`, ít nhất một nước. */
    const undo = useCallback((color) => {
        const { plies, clock } = latest.current
        const kept = [...plies]
        do {
            chess.current.undo()
            kept.pop()
        } while (kept.length && chess.current.turn() !== color)
        const left = stopClock()
        commit({ plies: kept, result: null, clock: clock && { ...left, running: kept.length ? chess.current.turn() : null, since: performance.now() } })
    }, [commit])

    const { clock } = match
    useEffect(() => {
        if (!clock?.running) return
        const timer = setTimeout(() => flag(clock.running), remainingOf(clock, clock.running))
        return () => clearTimeout(timer)
    }, [clock, flag])

    const movesFrom = useCallback((square) => targetsFrom(chess.current, square), [])

    const pgn = useCallback((names) => {
        const { result, config } = latest.current
        const event = { bot: 'Ván với máy', local: 'Ván 2 người', review: 'Ván trực tuyến' }[config.type]
        return pgnOf(chess.current, { event, names, result })
    }, [])

    return useMemo(() => ({ ...match, start, review, leave, move, undo, end, movesFrom, pgn }), [match, start, review, leave, move, undo, end, movesFrom, pgn])
}
