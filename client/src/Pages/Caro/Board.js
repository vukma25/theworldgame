import { memo, useEffect, useRef, useState } from 'react'
import { Button } from '@mui/material'
import { X, sideAt } from './game'

// Ô nhỏ hơn mức này thì ngón tay che mất, nên chạm chỉ để ngắm rồi mới xác nhận
const MIN_TOUCH_PX = 34
const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

export const Grid = memo(function Grid({ size }) {
    const lines = Array.from({ length: size - 1 }, (_, i) => `M${i + 1} 0V${size}M0 ${i + 1}H${size}`).join('')
    return <path className="caro-grid" d={lines} />
})

export const Stone = memo(function Stone({ cell, size, side, number }) {
    const [x, y] = [(cell % size) + 0.5, Math.floor(cell / size) + 0.5]
    return (
        <g transform={`translate(${x} ${y})`}>
            <g className={`caro-stone caro-stone--${side === X ? 'x' : 'o'}${number ? ' is-numbered' : ''}`}>
                {side === X ? <path d="M-.27-.27 .27 .27M.27-.27-.27 .27" /> : <circle r=".29" />}
            </g>
            {number && <text className="caro-number">{number}</text>}
        </g>
    )
})

/**
 * Bàn caro vẽ bằng một SVG: lưới là một nét duy nhất và chỉ những ô có quân mới có phần tử, nên bàn 25×25 vẫn nhẹ.
 * canPlay: đang tới lượt người chơi; onPlay(ô); showNumbers: hiện thứ tự nước đi.
 */
export default memo(function Board({ size, moves, line, canPlay, onPlay, showNumbers, children }) {
    const surface = useRef(null)
    const press = useRef(null)
    const [aim, setAim] = useState(null) // { cell, isPending }: ô đang ngắm
    const side = sideAt(moves.length)
    const isOpen = (cell) => cell !== null && !moves.includes(cell)
    const shown = canPlay && aim && isOpen(aim.cell) ? aim : null

    useEffect(() => setAim(null), [size, moves.length])

    const cellAt = ({ clientX, clientY }) => {
        const { left, top, width } = surface.current.getBoundingClientRect()
        const [col, row] = [Math.floor(((clientX - left) / width) * size), Math.floor(((clientY - top) / width) * size)]
        return row >= 0 && col >= 0 && row < size && col < size ? row * size + col : null
    }
    const point = (cell, isPending) => setAim((current) => {
        if (cell === null) return isPending ? current : null
        return current?.cell === cell && current.isPending === isPending ? current : { cell, isPending }
    })
    const place = (cell) => {
        if (!canPlay || !isOpen(cell)) return
        setAim(null)
        onPlay(cell)
    }

    const isCareful = ({ pointerType }) => pointerType !== 'mouse' && surface.current.clientWidth / size < MIN_TOUCH_PX
    const onPointerDown = (event) => {
        if (!canPlay || event.button !== 0 || press.current) return
        const cell = cellAt(event)
        press.current = { id: event.pointerId, cell, wasAimed: shown?.isPending && shown.cell === cell }
        event.currentTarget.setPointerCapture(event.pointerId)
        point(cell, isCareful(event))
    }
    const onPointerMove = (event) => {
        if (!canPlay || (press.current ? press.current.id !== event.pointerId : event.pointerType !== 'mouse')) return
        const cell = cellAt(event)
        if (press.current && cell !== press.current.cell) press.current.wasAimed = false
        point(cell, isCareful(event))
    }
    const onPointerUp = (event) => {
        if (press.current?.id !== event.pointerId) return
        const { cell, wasAimed } = press.current
        press.current = null
        if (event.type === 'pointercancel') return
        const target = cellAt(event)
        if (isCareful(event) ? wasAimed : target === cell) place(target)
    }
    const onKeyDown = (event) => {
        if (!canPlay) return
        if (ARROWS[event.key]) {
            event.preventDefault()
            const cell = shown?.cell ?? moves[moves.length - 1] ?? Math.floor((size * size) / 2)
            const [dr, dc] = ARROWS[event.key]
            const clamp = (value) => Math.min(Math.max(value, 0), size - 1)
            setAim({ cell: clamp(Math.floor(cell / size) + dr) * size + clamp((cell % size) + dc), isPending: true })
        } else if ((event.key === 'Enter' || event.key === ' ') && aim) {
            event.preventDefault()
            place(aim.cell)
        }
    }

    const center = (cell) => [(cell % size) + 0.5, Math.floor(cell / size) + 0.5]
    const lastCell = moves[moves.length - 1]
    // Ô đang ngắm bằng bàn phím có thể đã có quân, vẫn phải thấy con trỏ ở đâu
    const cursor = canPlay && aim?.isPending ? aim.cell : null

    return (
        <div className="caro-board">
            <svg
                ref={surface} className={`caro-surface${canPlay ? ' is-active' : ''}`} viewBox={`0 0 ${size} ${size}`} tabIndex={0}
                role="application" aria-label={`Bàn caro ${size} × ${size}. Dùng phím mũi tên để chọn ô, Enter để đánh.`}
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
                onPointerLeave={() => { if (!press.current && !aim?.isPending) setAim(null) }} onKeyDown={onKeyDown}
            >
                {lastCell !== undefined && <rect className="caro-last" x={lastCell % size} y={Math.floor(lastCell / size)} width="1" height="1" />}
                {cursor !== null && <path className="caro-cross" d={`M${center(cursor)[0]} 0V${size}M0 ${center(cursor)[1]}H${size}`} />}
                <Grid size={size} />
                {moves.map((cell, index) => <Stone key={cell} cell={cell} size={size} side={sideAt(index)} number={showNumbers ? index + 1 : undefined} />)}
                {shown && <g className="caro-ghost"><Stone cell={shown.cell} size={size} side={side} /></g>}
                {line && <line className="caro-line" pathLength="1" x1={center(line[0])[0]} y1={center(line[0])[1]} x2={center(line[line.length - 1])[0]} y2={center(line[line.length - 1])[1]} />}
            </svg>
            {children}
            {shown?.isPending && (
                <Button className={`caro-place${Math.floor(shown.cell / size) > size / 2 ? ' caro-place--top' : ''}`} variant="contained" onClick={() => place(shown.cell)}>
                    Place {side === X ? 'X' : 'O'} here
                </Button>
            )}
        </div>
    )
})
