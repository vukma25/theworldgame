import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, CircularProgress, Tooltip } from '@mui/material'
import { errorMessage } from '../../features/auth/authApi'
import { useAdmin } from './AdminGate'
import { adminApi } from './adminApi'

const count = (value) => value.toLocaleString('vi-VN')
const shortDay = (day) => day.split('-').slice(1).reverse().join('/')

function Stat({ label, value, to }) {
    const content = <><span>{label}</span><strong>{count(value)}</strong></>
    return to ? <Link to={to} className="app-card admin-stat">{content}</Link> : <div className="app-card admin-stat">{content}</div>
}

/** Cột theo ngày. Chỉ ghi số ở ngày cao nhất và hôm nay, còn lại xem khi rê chuột hoặc trong bảng số liệu. */
function DayChart({ title, days, field }) {
    const values = days.map((day) => day[field])
    const max = Math.max(...values)
    const peak = values.lastIndexOf(max)
    const last = days.length - 1
    return (
        <section className="app-card admin-card">
            <h3>{title}</h3>
            <div className="admin-chart" role="img" aria-label={`${title}, 14 ngày. Cao nhất ${count(max)} vào ${shortDay(days[peak].day)}, hôm nay ${count(values[last])}.`}>
                {days.map(({ day }, i) => (
                    <Tooltip key={day} title={<><strong>{count(values[i])}</strong> · {i === last ? 'Hôm nay' : shortDay(day)}</>} placement="top" enterTouchDelay={0} arrow>
                        <div className="admin-chart__slot">
                            {values[i] > 0 && (i === peak || i === last) && <small>{count(values[i])}</small>}
                            <span className="admin-chart__bar" style={{ height: `${max ? (values[i] / max) * 100 : 0}%` }} />
                        </div>
                    </Tooltip>
                ))}
            </div>
            <div className="admin-chart__axis" aria-hidden="true"><span>{shortDay(days[0].day)}</span><span>Hôm nay</span></div>
        </section>
    )
}

export default function Overview() {
    const { call } = useAdmin()
    const [data, setData] = useState(null)
    const [busy, setBusy] = useState(true)
    const [error, setError] = useState('')

    const load = useCallback(async () => {
        setBusy(true)
        setError('')
        try {
            setData(await call(adminApi.overview))
        } catch (failure) {
            setError(errorMessage(failure))
        } finally {
            setBusy(false)
        }
    }, [call])
    useEffect(() => { load() }, [load])

    if (!data) return <p className="admin-note">{error ? <>{error} <Button size="small" onClick={load}>Thử lại</Button></> : <CircularProgress size={24} aria-label="Đang tải" />}</p>

    const { now, users, days, byGame } = data
    const top = Math.max(1, ...byGame.map((row) => row.count))
    return <>
        <div className="admin-lines__head admin-bar">
            <h2 className="admin-title">Tổng quan</h2>
            {error && <span role="alert">{error}</span>}
            <Button size="small" disabled={busy} onClick={load}>{busy ? 'Đang tải…' : 'Làm mới'}</Button>
        </div>
        <div className="admin-stats" aria-busy={busy}>
            <Stat label="Đang online" value={now.online} />
            <Stat label="Trận online đang đánh" value={now.playing} />
            <Stat label="Người dùng hôm nay" value={users.activeToday} />
            <Stat label="Tổng tài khoản" value={users.total} to="/admin/users" />
            <Stat label="Báo cáo đang chờ" value={now.openReports} to="/admin/reports" />
            <Stat label="Đang khóa" value={now.banned} />
            <Stat label="Đang cấm chat" value={now.muted} />
        </div>
        <div className="admin-columns">
            <DayChart title="Ván đã chơi mỗi ngày" days={days} field="games" />
            <DayChart title="Tài khoản mới mỗi ngày" days={days} field="signUps" />
        </div>
        <section className="app-card admin-card">
            <h3>Ván đã chơi theo trò chơi, 7 ngày gần nhất</h3>
            <ul className="admin-bars">
                {byGame.map((row) => (
                    <li key={row.game}>
                        <span>{row.name}</span>
                        <span className="admin-bars__track"><span style={{ width: `${(row.count / top) * 100}%` }} /><b>{count(row.count)}</b></span>
                    </li>
                ))}
            </ul>
            <p className="admin-hint">Chỉ tính ván của người đã đăng nhập được ghi về server. Đấu xe tăng với máy và ván của khách không có số liệu.</p>
        </section>
        <details className="app-card admin-card admin-table">
            <summary>Bảng số liệu 14 ngày</summary>
            <table>
                <thead><tr><th scope="col">Ngày</th><th scope="col">Ván đã chơi</th><th scope="col">Tài khoản mới</th></tr></thead>
                <tbody>{[...days].reverse().map(({ day, games, signUps }) => <tr key={day}><th scope="row">{shortDay(day)}</th><td>{count(games)}</td><td>{count(signUps)}</td></tr>)}</tbody>
            </table>
        </details>
    </>
}
