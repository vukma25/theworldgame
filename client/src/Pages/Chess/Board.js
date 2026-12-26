import { memo, useEffect, useMemo, useRef, useState } from 'react'
import Arrows from './Arrows'
import images from './pieceImages'
import { fromScreen, toScreen, trackPieces } from './position'

const NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7]
const NO_SHAPES = []
const DARK_SQUARES = NUMBERS.flatMap((y) => NUMBERS.filter((x) => (x + y) % 2).map((x) => `M${x} ${y}h1v1h-1z`)).join('')
// Nhích tay dưới mức này vẫn tính là chạm để chọn quân
const DRAG_PX = 4

const placeOf = (square, orientation) => {
    const [x, y] = toScreen(square, orientation)
    return `translate(${x * 100}%, ${y * 100}%)`
}

const Piece = memo(function Piece({ id, piece, square, orientation }) {
    return <div className="chess-piece" data-id={id} style={{ transform: placeOf(square, orientation), backgroundImage: `url(${images[piece]})` }} />
})

const Mark = ({ square, orientation, kind }) => <div className={`chess-mark chess-mark--${kind}`} style={{ transform: placeOf(square, orientation) }} />

const colorOf = ({ shiftKey, altKey, ctrlKey, metaKey }) => (shiftKey && 'green') || (altKey && 'blue') || ((ctrlKey || metaKey) && 'red') || 'orange'

const toggleShape = (shapes, shape) => {
    const isSame = ({ from, to }) => from === shape.from && to === shape.to
    const existing = shapes.find(isSame)
    const others = shapes.filter((item) => !isSame(item))
    return existing?.color === shape.color ? others : [...others, shape]
}

/**
 * Bàn cờ. Lúc kéo quân chỉ sửa thẳng style của đúng một phần tử, React không vẽ lại gì cho tới khi thả tay.
 *
 * placement: thế cờ cần vẽ; movable: màu quân được cầm (null là chỉ xem); targetsOf(ô): các ô đi tới được;
 * onMove(từ, đến): trả về true nếu nhận nước đi; hints: hình do máy vẽ; isDrawing: chế độ vẽ bằng ngón tay.
 */
export default memo(function Board({ placement, positionKey, orientation, movable, targetsOf, onMove, lastMove, checkSquare, premoves, onCancelPremoves, settings, hints, isDrawing, children }) {
    const board = useRef(null)
    const hover = useRef(null)
    const gesture = useRef(null)
    const [selected, setSelected] = useState(null)
    const [shapes, setShapes] = useState(NO_SHAPES)
    const [draft, setDraft] = useState(null)
    const [pieces, setPieces] = useState(() => trackPieces([], placement))
    const [shown, setShown] = useState({ placement, positionKey })

    // Tính ngay trong lúc render để quân và các ô tô màu đổi cùng một khung hình
    if (shown.placement !== placement || shown.positionKey !== positionKey) {
        setShown({ placement, positionKey })
        if (shown.placement !== placement) setPieces((current) => trackPieces(current, placement))
        if (shown.positionKey !== positionKey && shapes.length) setShapes(NO_SHAPES)
    }
    const active = selected && movable && placement[selected]?.[0] === movable ? selected : null
    const targets = useMemo(() => (active ? targetsOf(active) : []), [active, targetsOf])

    // Đang kéo mà đối thủ đi xong thì lúc thả phải dùng luật của lượt mới
    const latest = useRef(null)
    latest.current = { placement, movable, targetsOf, onMove, orientation, active, targets }

    const squareAt = ({ clientX, clientY }, { left, top, width }) => {
        const [x, y] = [Math.floor(((clientX - left) / width) * 8), Math.floor(((clientY - top) / width) * 8)]
        return x >= 0 && x < 8 && y >= 0 && y < 8 ? fromScreen(x, y, latest.current.orientation) : null
    }

    const moveDragged = (event) => {
        const { rect, element, square, isTouch } = gesture.current
        const cell = rect.width / 8
        // Trên điện thoại, nhấc quân lên phía trên để ngón tay không che mất
        const lift = isTouch ? 0.9 : 0.5
        const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width) - cell / 2
        const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.width) - cell * lift
        element.style.transform = `translate(${x}px, ${y}px)${isTouch ? ' scale(1.6)' : ''}`
        const over = squareAt(event, rect)
        hover.current.style.display = over && over !== square ? 'block' : 'none'
        if (over) hover.current.style.transform = placeOf(over, latest.current.orientation)
    }

    /** Trả quân về đúng chỗ. `isInstant` khi quân đã nằm sẵn dưới con trỏ, không cần trượt nữa. */
    const releaseDragged = (isInstant) => {
        const { element, id } = gesture.current
        hover.current.style.display = 'none'
        if (!element?.isConnected) return
        element.classList.remove('chess-piece--dragging')
        if (isInstant) {
            element.style.transition = 'none'
            requestAnimationFrame(() => requestAnimationFrame(() => { element.style.transition = '' }))
        }
        const square = pieceSquares.current.get(id)
        if (square) element.style.transform = placeOf(square, latest.current.orientation)
    }

    const pieceSquares = useRef(new Map())
    useEffect(() => { pieceSquares.current = new Map(pieces.map(({ id, square }) => [id, square])) }, [pieces])

    const tryMove = (from, to) => latest.current.targetsOf(from).includes(to) && latest.current.onMove(from, to)

    const onPointerDown = (event) => {
        if (gesture.current) return
        const rect = board.current.getBoundingClientRect()
        const square = squareAt(event, rect)
        if (!square) return
        if (event.button === 2 || (isDrawing && event.button === 0)) {
            if (event.button === 2 && premoves.length) {
                onCancelPremoves()
                return
            }
            board.current.setPointerCapture(event.pointerId)
            gesture.current = { kind: 'draw', pointerId: event.pointerId, rect, from: square, to: square, color: colorOf(event) }
            setSelected(null)
            return
        }
        if (event.button !== 0) return
        if (shapes.length) setShapes(NO_SHAPES)
        const { active: current, targets: open } = latest.current
        if (current && square !== current && open.includes(square)) {
            setSelected(null)
            onMove(current, square)
            return
        }
        if (!movable || placement[square]?.[0] !== movable) {
            setSelected(null)
            return
        }
        const item = pieces.find((piece) => piece.square === square)
        const element = board.current.querySelector(`[data-id="${item.id}"]`)
        board.current.setPointerCapture(event.pointerId)
        gesture.current = {
            kind: 'drag', pointerId: event.pointerId, rect, square, element, id: item.id, isMoving: false,
            isTouch: event.pointerType === 'touch', x: event.clientX, y: event.clientY, wasSelected: current === square
        }
        setSelected(square)
    }

    const onPointerMove = (event) => {
        const state = gesture.current
        if (!state || state.pointerId !== event.pointerId) return
        if (state.kind === 'draw') {
            const to = squareAt(event, state.rect) ?? state.to
            if (to === state.to) return
            state.to = to
            setDraft(to === state.from ? null : { from: state.from, to, color: state.color })
            return
        }
        if (!state.isMoving) {
            if (Math.hypot(event.clientX - state.x, event.clientY - state.y) < DRAG_PX) return
            state.isMoving = true
            state.element.classList.add('chess-piece--dragging')
        }
        moveDragged(event)
    }

    const onPointerUp = (event) => {
        const state = gesture.current
        if (!state || state.pointerId !== event.pointerId) return
        const isCancelled = event.type !== 'pointerup'
        if (state.kind === 'draw') {
            gesture.current = null
            setDraft(null)
            if (!isCancelled) setShapes((current) => toggleShape(current, { from: state.from, to: state.to, color: state.color }))
            return
        }
        const to = squareAt(event, state.rect)
        // Quân đang cầm có thể vừa bị ăn mất
        const isAlive = pieceSquares.current.get(state.id) === state.square
        const isMoved = !isCancelled && state.isMoving && isAlive && to && to !== state.square && tryMove(state.square, to)
        if (state.isMoving) {
            // React đã biết ô mới nhưng chưa vẽ xong, nên ghi trước vị trí ấy
            if (isMoved) pieceSquares.current.set(state.id, to)
            releaseDragged(isMoved)
        }
        gesture.current = null
        if (isMoved || (state.wasSelected && !state.isMoving)) setSelected(null)
    }

    const isPremove = premoves.length > 0
    const style = {
        '--light': settings.lightSquareColor,
        '--dark': settings.darkSquareColor
    }

    return (
        <div className={`chess-board${settings.showBorder ? ' chess-board--border' : ''}${settings.animation ? ' chess-board--animated' : ''}${movable ? ' chess-board--active' : ''}`} style={style}>
            <div
                ref={board} className="chess-board__surface" role="img" aria-label="Bàn cờ vua"
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
                onContextMenu={(event) => event.preventDefault()}
            >
                <svg className="chess-board__squares" viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true"><path d={DARK_SQUARES} /></svg>
                {settings.showCoordinates && NUMBERS.map((index) => (
                    <span key={index}>
                        <span className="chess-coordinate chess-coordinate--rank" data-dark={index % 2} style={{ top: `${index * 12.5}%` }}>{orientation === 'w' ? 8 - index : index + 1}</span>
                        <span className="chess-coordinate chess-coordinate--file" data-dark={(index + 1) % 2} style={{ left: `${index * 12.5}%` }}>{'abcdefgh'[orientation === 'w' ? index : 7 - index]}</span>
                    </span>
                ))}
                {lastMove && [lastMove.from, lastMove.to].map((square) => <Mark key={`last-${square}`} square={square} orientation={orientation} kind="last" />)}
                {premoves.map(({ from, to }, index) => [from, to].map((square) => <Mark key={`pre-${index}-${square}`} square={square} orientation={orientation} kind="premove" />))}
                {checkSquare && <Mark square={checkSquare} orientation={orientation} kind="check" />}
                {active && <Mark square={active} orientation={orientation} kind="selected" />}
                <div ref={hover} className="chess-mark chess-mark--hover" />
                {/* Xoay bàn thì dựng lại cả lớp quân, để 32 quân không bay chéo qua nhau */}
                <div key={orientation} className="chess-pieces">
                    {pieces.map(({ id, piece, square }) => <Piece key={id} id={id} piece={piece} square={square} orientation={orientation} />)}
                </div>
                {settings.showHints && targets.map((square) => (
                    <Mark key={`target-${square}`} square={square} orientation={orientation} kind={`${placement[square] ? 'capture' : 'target'}${isPremove ? ' is-premove' : ''}`} />
                ))}
                <Arrows shapes={draft ? [...hints, ...shapes, draft] : [...hints, ...shapes]} orientation={orientation} />
            </div>
            {children}
        </div>
    )
})
