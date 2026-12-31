import { useEffect, useState } from 'react'
import { Button } from '@mui/material'
import moment from 'moment/moment'
import api from '../../lib/api'
import '../../assets/styles/Online.css'

const CHART = { width: 320, height: 96, pad: 10, label: 40 }
const signed = (value) => (value > 0 ? `+${value}` : String(value).replace('-', '−'))

/** Đường điểm sau từng ván. Rê chuột, chạm hoặc dùng phím mũi tên để xem điểm ở từng ván. */
function Trend({ points }) {
    const [index, setIndex] = useState(null)
    const { width, height, pad, label } = CHART
    const [low, high] = [Math.min(...points), Math.max(...points)]
    const x = (i) => pad + (i / (points.length - 1)) * (width - pad - label)
    const y = (value) => (high === low ? height / 2 : height - pad - ((value - low) / (high - low)) * (height - pad * 2))
    const last = points.length - 1
    const shown = index ?? last
    const pick = ({ currentTarget, clientX }) => {
        const { left, width: real } = currentTarget.getBoundingClientRect()
        const ratio = (((clientX - left) / real) * width - pad) / (width - pad - label)
        setIndex(Math.min(Math.max(Math.round(ratio * last), 0), last))
    }
    const onKeyDown = ({ key }) => {
        if (key === 'ArrowLeft') setIndex(Math.max(shown - 1, 0))
        if (key === 'ArrowRight') setIndex(Math.min(shown + 1, last))
    }
    return (
        <figure className="online-trend">
            <figcaption>Điểm qua {last} ván gần nhất</figcaption>
            <svg
                viewBox={`0 0 ${width} ${height}`} tabIndex={0} role="img"
                aria-label={`Điểm đi từ ${points[0]} tới ${points[last]}, thấp nhất ${low}, cao nhất ${high}. ${index === null ? '' : `Sau ván ${shown}: ${points[shown]}`}`}
                onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setIndex(null)} onBlur={() => setIndex(null)} onKeyDown={onKeyDown}
            >
                <line className="online-trend__base" x1={pad} x2={width - label} y1={y(points[0])} y2={y(points[0])} />
                {index !== null && <line className="online-trend__cross" x1={x(shown)} x2={x(shown)} y1="0" y2={height} />}
                <polyline points={points.map((value, i) => `${x(i)},${y(value)}`).join(' ')} />
                <circle cx={x(shown)} cy={y(points[shown])} r="4.5" />
                <text x={width - label + 8} y={y(points[last])}>{points[last]}</text>
            </svg>
            <small aria-hidden="true">{index === null ? `Bắt đầu từ ${points[0]}` : `${shown ? `Sau ván ${shown}` : 'Ban đầu'}: ${points[shown]} điểm`}</small>
        </figure>
    )
}

const RESULTS = { W: ['var(--success-soft)', 'var(--success-text)', 'Thắng'], L: ['var(--danger-soft)', 'var(--danger-text)', 'Thua'], D: ['var(--ink-100)', 'var(--ink-600)', 'Hòa'] }

/** Một chữ W, L hoặc D trong ô màu. */
function Result({ value }) {
    const [background, color, title] = RESULTS[value]
    return <span className="online-result" style={{ background, color }} title={title}>{value}</span>
}

const resultOf = ({ winner, seat }) => (winner === null && 'D') || (winner === seat ? 'W' : 'L')

/** Điểm, tỉ lệ thắng và các ván gần đây của người chơi ở một hàng đợi. Mỗi game tự vẽ hình thu nhỏ và tự mở ván ra xem (không có `onOpen` thì chỉ hiện danh sách). Thiếu phần này vẫn chơi được nên lỗi tải thì chỉ báo nhẹ. */
export default function Summary({ pool, Thumbnail, onOpen, emptyNote }) {
    const [data, setData] = useState(null)
    const [hasFailed, setHasFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        let isCurrent = true
        setHasFailed(false)
        api.get(`/match/${pool}/summary`).then(
            (response) => { if (isCurrent) setData(response.data) },
            () => { if (isCurrent) setHasFailed(true) }
        )
        return () => { isCurrent = false }
    }, [pool, attempt])

    if (hasFailed) return <p>Không tải được thống kê của bạn. <Button size="small" onClick={() => setAttempt(attempt + 1)}>Thử lại</Button></p>
    if (!data) return null
    const { rating, games, wins, losses, draws, peak, weekChange, trend, recent } = data
    return (
        <section className="online-summary">
            <dl>
                <div><dt>Điểm</dt><dd>{rating}</dd><small>Cao nhất {peak}</small></div>
                <div><dt>Tỉ lệ thắng</dt><dd>{games ? `${Math.round((wins / games) * 100)}%` : '–'}</dd><small aria-label={`${wins} thắng, ${losses} thua, ${draws} hòa`}>{wins} thắng · {losses} thua · {draws} hòa</small></div>
                <div><dt>7 ngày qua</dt><dd>{signed(weekChange)}</dd><small>điểm</small></div>
            </dl>
            {trend.length > 1 && <Trend points={trend} />}
            {recent.length > 0 ? (
                <ul>
                    {recent.map((match) => {
                        const content = <>
                            <Thumbnail match={match} />
                            <span>
                                <strong><Result value={resultOf(match)} /> {signed(match.change)}</strong>
                                <small>{match.opponent.username} · {moment(match.endedAt).fromNow()}</small>
                            </span>
                        </>
                        return (
                            <li key={match.matchId}>
                                {onOpen ? (
                                    <button type="button" onClick={() => onOpen(match)} aria-label={`Xem lại: ${RESULTS[resultOf(match)][2]} trước ${match.opponent.username}`}>{content}</button>
                                ) : <div>{content}</div>}
                            </li>
                        )
                    })}
                </ul>
            ) : <p>Bạn chưa chơi ván trực tuyến nào. Ai cũng bắt đầu từ {rating} điểm. {emptyNote}</p>}
        </section>
    )
}
