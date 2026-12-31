import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert, Button, CircularProgress } from '@mui/material'
import BadgeAvatar from '../../Components/BadgeAvatar/BadgeAvatar'
import { errorMessage } from '../../features/auth/authApi'
import ActionDialog from './ActionDialog'
import { useAdmin } from './AdminGate'
import { adminApi } from './adminApi'
import { ACTIONS, deviceName, formatTime, untilText } from './labels'
import { RoleTag, StateTags, Tag } from './parts'

const SEND = {
    warn: (id, body) => adminApi.sanction(id, { type: 'warn', ...body }),
    mute: (id, body) => adminApi.sanction(id, { type: 'mute', ...body }),
    ban: (id, body) => adminApi.sanction(id, { type: 'ban', ...body }),
    unmute: (id, body) => adminApi.lift(id, { type: 'mute', ...body }),
    unban: (id, body) => adminApi.lift(id, { type: 'ban', ...body }),
    revoke_sessions: adminApi.revokeSessions,
    role: adminApi.changeRole,
}
const DANGER = ['ban', 'mute']
const PROVIDERS = { google: 'Google', facebook: 'Facebook' }
const POOLS = { 'chess:blitz': 'Cờ chớp', 'chess:rapid': 'Cờ nhanh', 'caro:15': 'Cờ caro', 'tank-battle:duel': 'Đấu xe tăng' }

const sanctionState = ({ type, expiresAt, liftedAt }) => {
    if (type === 'warn') return null
    if (liftedAt) return <Tag>Đã gỡ</Tag>
    if (expiresAt && new Date(expiresAt) <= new Date()) return <Tag>Hết hạn</Tag>
    return <Tag tone="red">Đang áp dụng</Tag>
}

export default function UserDetail() {
    const { id } = useParams()
    const { call } = useAdmin()
    const [data, setData] = useState(null)
    const [error, setError] = useState('')
    const [action, setAction] = useState(null)
    const [done, setDone] = useState('')

    const load = useCallback(async () => {
        setError('')
        try {
            setData(await call(() => adminApi.user(id)))
        } catch (failure) {
            setError(errorMessage(failure))
        }
    }, [call, id])
    useEffect(() => { load() }, [load])

    const back = <Link to="/admin/users" className="admin-back">← Danh sách người dùng</Link>
    if (error) return <>{back}<p className="admin-note" role="alert">{error} <Button size="small" onClick={load}>Thử lại</Button></p></>
    if (!data) return <p className="admin-note"><CircularProgress aria-label="Đang tải" /></p>

    const { user, sanctions, sessions, stats, actions } = data
    const info = [
        ['Email', user.email ? `${user.email}${user.emailVerified ? '' : ' (chưa xác minh)'}` : 'Chưa có'],
        ['Đăng nhập bằng', user.providers.map((name) => PROVIDERS[name]).join(', ') || 'Email và mật khẩu'],
        ['Xác thực hai lớp', user.totpEnabled ? 'Đang bật' : 'Đang tắt'],
        ['Tham gia', formatTime(user.createdAt)],
        ['Bạn bè', user.friends],
        ['Ván đã chơi', `${stats.games} ván đơn, ${stats.matches} trận online`],
        ...stats.ratings.map(({ pool, rating, games }) => [`Điểm ${POOLS[pool] ?? pool}`, `${Math.round(rating)} (${games} trận)`]),
        ['Báo cáo có vi phạm', stats.violations],
        ['Giới thiệu', user.bio || 'Trống'],
    ]

    async function submit(body) {
        setData(await call(() => SEND[action](id, body)))
        setDone(`Đã xong: ${ACTIONS[action].toLowerCase()}.`)
        setAction(null)
    }

    return (
        <>
            {back}
            {done && <Alert severity="success" onClose={() => setDone('')}>{done}</Alert>}
            <section className="app-card admin-card">
                <div className="admin-head">
                    <BadgeAvatar username={user.username} src={user.avatar} sx={{ width: 56, height: 56, fontSize: 'var(--fs-lg)' }} />
                    <div>
                        <h2>{user.username}</h2>
                        <span className="admin-user__tags"><RoleTag role={user.role} /><StateTags user={user} /></span>
                    </div>
                    <div className="admin-head__links">
                        <Button component={Link} to={`/admin/users/${user._id}/scores`} size="small">Thành tích</Button>
                        <Button component={Link} to={`/admin/reports?target=${user._id}`} size="small">Xem báo cáo</Button>
                        <Button component={Link} to={`/profile/${user._id}`} size="small">Xem hồ sơ</Button>
                    </div>
                </div>
                {user.ban && <Alert severity="error">Bị khóa {untilText(user.ban.until)}.{user.ban.reason && ` Lý do: ${user.ban.reason}`}</Alert>}
                {user.mute && <Alert severity="warning">Bị cấm chat {untilText(user.mute.until)}. Lý do: {user.mute.reason}</Alert>}
                {actions.length > 0 ? (
                    <div className="admin-actions">
                        {actions.filter((name) => ACTIONS[name]).map((name) => (
                            <Button key={name} variant="outlined" size="small" color={DANGER.includes(name) ? 'error' : 'primary'} onClick={() => { setDone(''); setAction(name) }}>{ACTIONS[name]}</Button>
                        ))}
                    </div>
                ) : <p className="admin-hint">Bạn không xử lý được tài khoản này vì vai trò của họ ngang hoặc cao hơn bạn.</p>}
            </section>

            <div className="admin-columns">
                <section className="app-card admin-card">
                    <h3>Thông tin</h3>
                    <dl className="admin-info">{info.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                </section>
                <section className="app-card admin-card">
                    <h3>Thiết bị đang đăng nhập</h3>
                    {sessions.length ? <ul className="admin-lines">{sessions.map(({ _id, userAgent, rotatedAt }) => (
                        <li key={_id}><strong>{deviceName(userAgent)}</strong><small>Hoạt động gần nhất {formatTime(rotatedAt)}</small></li>
                    ))}</ul> : <p className="admin-hint">Không có thiết bị nào.</p>}
                </section>
            </div>

            <section className="app-card admin-card">
                <h3>Lịch sử xử lý</h3>
                {sanctions.length ? <ul className="admin-lines">{sanctions.map((item) => (
                    <li key={item._id}>
                        <span className="admin-lines__head">
                            <strong>{ACTIONS[item.type]}{item.type !== 'warn' && ` ${untilText(item.expiresAt)}`}</strong>{sanctionState(item)}
                        </span>
                        <span>{item.reason}</span>
                        <small>{item.by?.username ?? 'Tài khoản đã xóa'}, {formatTime(item.createdAt)}</small>
                        {item.liftedAt && <small>{item.liftedBy?.username ?? 'Tài khoản đã xóa'} gỡ lúc {formatTime(item.liftedAt)}: {item.liftReason}</small>}
                    </li>
                ))}</ul> : <p className="admin-hint">Chưa từng bị xử lý.</p>}
            </section>

            {action && <ActionDialog action={action} user={user} canBanForever={actions.includes('ban_forever')} onSubmit={submit} onClose={() => setAction(null)} />}
        </>
    )
}
