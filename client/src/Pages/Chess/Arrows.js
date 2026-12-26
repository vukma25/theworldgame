import { memo } from 'react'
import { toScreen } from './position'

export const ARROW_COLORS = { orange: '#f59e0b', green: '#22c55e', blue: '#3b82f6', red: '#ef4444', hint: '#0ea5e9' }
const WIDTH = 0.2
const HEAD = 0.42

const centerOf = (square, orientation) => toScreen(square, orientation).map((value) => value + 0.5)

/** Đường của mũi tên. Nước của mã vẽ hình chữ L cho dễ đọc, các nước khác là đường thẳng. */
const arrowShape = (from, to, orientation) => {
    const [x1, y1] = centerOf(from, orientation)
    const [x2, y2] = centerOf(to, orientation)
    const [dx, dy] = [Math.abs(x2 - x1), Math.abs(y2 - y1)]
    const isKnight = dx * dy === 2
    const corner = dy > dx ? [x1, y2] : [x2, y1]
    const [bx, by] = isKnight ? corner : [x1, y1]
    const length = Math.hypot(x2 - bx, y2 - by)
    const [ux, uy] = [(x2 - bx) / length, (y2 - by) / length]
    // Thân dừng ở gốc của đầu mũi tên để hai phần không chồng lên nhau
    const [ex, ey] = [x2 - ux * HEAD, y2 - uy * HEAD]
    const first = isKnight ? corner : [ex, ey]
    const startLength = Math.hypot(first[0] - x1, first[1] - y1) || 1
    const start = [x1 + ((first[0] - x1) / startLength) * 0.3, y1 + ((first[1] - y1) / startLength) * 0.3]
    return {
        line: `M${start}${isKnight ? `L${corner}` : ''}L${[ex, ey]}`,
        head: `${[x2, y2]} ${[ex - uy * WIDTH * 1.25, ey + ux * WIDTH * 1.25]} ${[ex + uy * WIDTH * 1.25, ey - ux * WIDTH * 1.25]}`
    }
}

/** Mũi tên và vòng tròn để phân tích. Mỗi hình: { from, to, color }, from trùng to là vòng tròn. */
export default memo(function Arrows({ shapes, orientation }) {
    return (
        <svg className="chess-arrows" viewBox="0 0 8 8" aria-hidden="true">
            {shapes.map(({ from, to, color }) => {
                const key = `${from}${to}${color}`
                if (from === to) {
                    const [cx, cy] = centerOf(from, orientation)
                    return <circle key={key} cx={cx} cy={cy} r="0.45" fill="none" stroke={ARROW_COLORS[color]} strokeWidth="0.08" />
                }
                const { line, head } = arrowShape(from, to, orientation)
                return (
                    <g key={key}>
                        <path d={line} fill="none" stroke={ARROW_COLORS[color]} strokeWidth={WIDTH} strokeLinejoin="round" />
                        <polygon points={head} fill={ARROW_COLORS[color]} />
                    </g>
                )
            })}
        </svg>
    )
})
