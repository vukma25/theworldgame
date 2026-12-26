import { useEffect, useRef, useState } from 'react'
import { SearchCancelled } from './engine'

const SEARCH = { options: { UCI_LimitStrength: false, MultiPV: 1 }, go: 'depth 18 movetime 900' }
// Lướt nhanh qua các nước thì chỉ tính thế cờ dừng lại
const SETTLE_MS = 150

const toShape = (move) => ({ from: move.slice(0, 2), to: move.slice(2, 4), color: 'hint' })
const turnAfter = (count) => (count % 2 ? 'b' : 'w')

/** Hỏi nước tốt nhất và điểm của thế cờ sau `moves`. Điểm luôn tính theo phía Trắng. */
export const evaluate = async (engine, moves) => {
    const { best, lines: [line] } = await engine.search({ moves, ...SEARCH })
    const sign = turnAfter(moves.length) === 'w' ? 1 : -1
    return {
        shape: best && toShape(best),
        cp: line && line.mate === null ? line.cp * sign : null,
        mate: line && line.mate !== null ? line.mate * sign : null
    }
}

/** Phân tích thế cờ đang xem khi `isActive`. Kết quả được nhớ lại theo từng nước của ván. */
export default function useAnalysis({ isActive, matchId, moves, getEngine, onError }) {
    const cache = useRef(new Map())
    const [, refresh] = useState(0)
    const key = `${matchId}:${moves.join(' ')}`

    useEffect(() => {
        if (!isActive || cache.current.has(key)) return
        let isCurrent = true
        const timer = setTimeout(() => {
            evaluate(getEngine(), moves).then((value) => {
                cache.current.set(key, value)
                if (isCurrent) refresh((count) => count + 1)
            }, (error) => { if (isCurrent && !(error instanceof SearchCancelled)) onError(error) })
        }, SETTLE_MS)
        return () => {
            isCurrent = false
            clearTimeout(timer)
        }
        // moves đã nằm trong key
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isActive, key, getEngine, onError])

    return isActive ? cache.current.get(key) ?? null : null
}
