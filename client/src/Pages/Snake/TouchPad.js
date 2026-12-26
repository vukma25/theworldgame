import { useRef } from 'react'
import { ArrowForwardIosRounded } from '@mui/icons-material'
import { angleOf } from './renderer'
import { DOWN, LEFT, RIGHT, UP } from './engine'

// Vùng giữa không nhận, để ngón tay đặt lệch tâm một chút không thành rẽ nhầm
const DEAD_ZONE = 0.14

/** Hướng theo vị trí ngón tay so với tâm bảng, hoặc null. */
const directionAt = (element, { clientX, clientY }) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    const x = (clientX - left) / width - 0.5
    const y = (clientY - top) / height - 0.5
    if (Math.max(Math.abs(x), Math.abs(y)) < DEAD_ZONE) return null
    if (Math.abs(x) > Math.abs(y)) return x > 0 ? RIGHT : LEFT
    return y > 0 ? DOWN : UP
}

/**
 * Bảng điều hướng: chạm là rẽ ngay (không đợi nhấc tay), và có thể trượt ngón từ hướng này sang hướng khác.
 * Cả bảng nhận chạm chứ không chỉ bốn mũi tên, nên không cần nhìn xuống để bấm trúng.
 */
export default function TouchPad({ onTurn }) {
    const pad = useRef(null)
    const active = useRef(null)

    const show = (direction) => {
        active.current = direction
        if (direction === null) delete pad.current.dataset.active
        else pad.current.dataset.active = direction
    }
    const handle = (event) => {
        const direction = directionAt(pad.current, event)
        if (direction === null || direction === active.current) return
        show(direction)
        onTurn(direction)
    }

    return (
        <div
            ref={pad}
            className="snake-pad"
            role="group"
            aria-label="Bảng điều hướng"
            onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); show(null); handle(event) }}
            onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) handle(event) }}
            onPointerUp={() => show(null)}
            onPointerCancel={() => show(null)}
            onContextMenu={(event) => event.preventDefault()}
        >
            {[UP, RIGHT, DOWN, LEFT].map((direction) => (
                <span key={direction} className="snake-pad__arrow" data-direction={direction} aria-hidden="true">
                    <ArrowForwardIosRounded style={{ transform: `rotate(${angleOf(direction)}deg)` }} />
                </span>
            ))}
        </div>
    )
}
