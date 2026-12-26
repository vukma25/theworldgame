import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Alert, Button, Checkbox, CircularProgress, MenuItem, TextField } from '@mui/material'
import { errorMessage } from '../../features/auth/authApi'
import { DISPLAY } from '../LeadBoard/display'
import ScoreDialog from './ScoreDialog'
import { useAdmin } from './AdminGate'
import { adminApi } from './adminApi'
import { formatTime } from './labels'
import { ListFoot, Tag } from './parts'
import { useList } from './useList'

const OUTCOMES = { win: ['Thắng', 'green'], lose: ['Thua', 'red'], draw: ['Hòa'] }
const REASONS = {
    resign: 'đầu hàng', timeout: 'hết giờ', left: 'rời trận', agreed: 'thỏa thuận', line: 'đủ quân', full: 'hết ô', checkmate: 'chiếu hết',
    stalemate: 'hết nước đi', material: 'không đủ quân', repetition: 'lặp thế cờ', fifty: 'luật 50 nước',
}
const signed = (number) => (number > 0 ? `+${number}` : String(number))
const duration = (seconds) => (seconds < 60 ? `${seconds} giây` : `${Math.floor(seconds / 60)} phút ${seconds % 60} giây`)

const describe = (board, stats) => {
    const { value, unit, note, exact } = DISPLAY[board.split(':')[0]].stats(stats)
    // Bảng xếp hạng làm tròn cho gọn, còn ở đây phải thấy số chính xác
    return { main: [value, unit].filter(Boolean).join(' '), note: [exact, note].filter(Boolean).join(', ') }
}

function Result({ board, item, isPicked, onPick }) {
    const { outcome, stats, voided } = item
    const text = stats && describe(board, stats)
    const [label, tone] = OUTCOMES[outcome] ?? []
    return (
        <li className={`admin-score${voided ? ' is-voided' : ''}`}>
            {onPick && <Checkbox size="small" checked={isPicked} onChange={() => onPick(item._id)} slotProps={{ input: { 'aria-label': `Chọn kết quả lúc ${formatTime(item.playedAt)}` } }} />}
            <div>
                <span className="admin-lines__head">
                    {stats ? <strong>{text.main}</strong> : <>
                        <Tag tone={tone}>{label}</Tag>
                        <strong>{signed(item.change)} điểm</strong>
                        <span>gặp {item.opponent ? <Link to={`/admin/users/${item.opponent._id}`}>{item.opponent.username}</Link> : 'tài khoản đã xóa'}</span>
                    </>}
                    {item.isRecord && <Tag tone="blue">Kỷ lục</Tag>}
                    {voided && <Tag tone="red">Đã hủy</Tag>}
                </span>
                {stats ? text.note && <small>{text.note}</small> : <small>{item.moves} nước, {duration(item.seconds)}, {REASONS[item.reason]}</small>}
                <small>{formatTime(item.playedAt)}</small>
                {voided && <small>{voided.by?.username ?? 'Tài khoản đã xóa'} hủy lúc {formatTime(voided.at)}: {voided.reason}</small>}
            </div>
        </li>
    )
}

function Board({ userId, info, canVoid, canReset, onChange }) {
    const { board, label, isRated, best } = info
    const { call } = useAdmin()
    const request = useCallback((params) => adminApi.results(userId, params), [userId])
    const [record, setRecord] = useState(null)
    // Kỷ lục chỉ đi kèm trang đầu, nên giữ riêng để tải thêm không làm mất
    const load = useCallback(async (params) => {
        const data = await request(params)
        if (!params.before) setRecord(data.record)
        return data
    }, [request])
    const list = useList(load, 'results', { board })
    const [picked, setPicked] = useState([])
    const [action, setAction] = useState(null)

    const pick = (id) => setPicked((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]))
    const rows = list.rows ?? []
    // Kỷ lục nằm sâu trong lịch sử thì hiện thêm ở đầu danh sách
    const shown = record && !rows.some(({ _id }) => _id === record._id) ? [record, ...rows] : rows
    const chosen = shown.filter(({ _id }) => picked.includes(_id))
    const toVoid = chosen.filter(({ voided }) => !voided).map(({ _id }) => _id)
    const toRestore = chosen.filter(({ voided }) => voided).map(({ _id }) => _id)

    const open = (setup) => setAction({
        ...setup,
        run: async (body) => {
            const data = await call(() => setup.run({ board, ...body }))
            setAction(null)
            setPicked([])
            list.reload()
            onChange(data, setup.done)
        },
    })
    const voidPicked = () => open({
        title: `Hủy ${toVoid.length} kết quả ${label}`, submit: 'Hủy kết quả', danger: true, done: 'Đã hủy kết quả.',
        text: isRated ? 'Điểm của cả hai bên trong các trận này được tính lại như chưa từng đánh.' : 'Kỷ lục lùi về ván tốt nhất còn lại.',
        run: (body) => adminApi.voidResults(userId, { ...body, ids: toVoid }),
    })
    const restorePicked = () => open({
        title: `Khôi phục ${toRestore.length} kết quả ${label}`, submit: 'Khôi phục', done: 'Đã khôi phục kết quả.', text: 'Kết quả được tính lại như trước khi bị hủy.',
        run: (body) => adminApi.restoreResults(userId, { ...body, ids: toRestore }),
    })
    const voidAll = () => open({
        title: `Hủy mọi ván thắng ${label}`, submit: 'Hủy tất cả', danger: true, done: 'Đã hủy mọi ván thắng.',
        text: isRated ? 'Đối thủ của các trận này được trả lại điểm.' : 'Người này không còn trên bảng xếp hạng này cho tới khi thắng ván mới.',
        run: (body) => adminApi.voidResults(userId, { ...body, ids: null }),
    })
    const reset = () => open({
        title: `Đặt lại điểm ${label}`, submit: 'Đặt lại điểm', danger: true, refund: true, done: 'Đã đặt lại điểm.',
        text: 'Điểm về mức khởi đầu, số trận đếm lại từ 0. Không hoàn tác được trên trang này.',
        run: (body) => adminApi.resetRating(userId, body),
    })

    return (
        <section className="app-card admin-card">
            <p className="admin-hint">
                {isRated
                    ? best ? `${best.rating} điểm, cao nhất ${best.peak}. ${best.wins} thắng, ${best.losses} thua, ${best.draws} hòa.` : 'Chưa có điểm.'
                    : best ? `Kỷ lục: ${describe(board, best).main}.` : 'Không còn kỷ lục nào trên bảng.'}
            </p>
            {(canVoid || (canReset && isRated)) && (
                <div className="admin-actions">
                    {canVoid && <Button size="small" variant="contained" color="error" disabled={!toVoid.length} onClick={voidPicked}>Hủy đã chọn{toVoid.length > 0 && ` (${toVoid.length})`}</Button>}
                    {toRestore.length > 0 && <Button size="small" variant="contained" onClick={restorePicked}>Khôi phục ({toRestore.length})</Button>}
                    {canVoid && <Button size="small" variant="outlined" color="error" onClick={voidAll}>Hủy mọi ván thắng</Button>}
                    {canReset && isRated && best && <Button size="small" variant="outlined" color="error" onClick={reset}>Đặt lại điểm</Button>}
                </div>
            )}
            {shown.length > 0 && (
                <ul className="admin-lines" aria-busy={list.busy}>
                    {shown.map((item) => <Result key={item._id} board={board} item={item} isPicked={picked.includes(item._id)} onPick={canVoid ? pick : undefined} />)}
                </ul>
            )}
            <ListFoot list={list} empty="Chưa có kết quả nào." />
            {action && <ScoreDialog action={action} onClose={() => setAction(null)} />}
        </section>
    )
}

/** Thành tích của một người theo từng bảng, để tìm và hủy kết quả gian lận. */
export default function Scores() {
    const { id } = useParams()
    const { call } = useAdmin()
    const [params, setParams] = useSearchParams()
    const [data, setData] = useState(null)
    const [error, setError] = useState('')
    const [done, setDone] = useState('')

    const load = useCallback(async () => {
        setError('')
        try {
            setData(await call(() => adminApi.boards(id)))
        } catch (failure) {
            setError(errorMessage(failure))
        }
    }, [call, id])
    useEffect(() => { load() }, [load])

    const back = <Link to={`/admin/users/${id}`} className="admin-back">← {data ? data.user.username : 'Tài khoản'}</Link>
    if (error) return <>{back}<p className="admin-note" role="alert">{error} <Button size="small" onClick={load}>Thử lại</Button></p></>
    if (!data) return <p className="admin-note"><CircularProgress aria-label="Đang tải" /></p>
    const current = data.boards.find(({ board }) => board === params.get('board')) ?? data.boards[0]

    return (
        <>
            {back}
            {done && <Alert severity="success" onClose={() => setDone('')}>{done}</Alert>}
            <section className="app-card admin-card">
                <h2 className="admin-title">Thành tích của {data.user.username}</h2>
                {current ? (
                    <div className="admin-filters">
                        <TextField select size="small" label="Bảng xếp hạng" value={current.board} onChange={(event) => { setDone(''); setParams({ board: event.target.value }, { replace: true }) }}>
                            {data.boards.map(({ board, label, total, voided }) => (
                                <MenuItem key={board} value={board}>{label} ({total}{voided > 0 && `, hủy ${voided}`})</MenuItem>
                            ))}
                        </TextField>
                    </div>
                ) : <p className="admin-hint">Người này chưa thắng ván nào.</p>}
                {current && !data.canVoid && <p className="admin-hint">Bạn chỉ xem được, không hủy được kết quả của tài khoản này.</p>}
            </section>
            {current && <Board
                key={`${id}:${current.board}`} userId={id} info={current} canVoid={data.canVoid} canReset={data.canReset}
                onChange={(next, message) => { setData(next); setDone(message) }}
            />}
        </>
    )
}
