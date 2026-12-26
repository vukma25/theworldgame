import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MenuItem, TextField } from '@mui/material'
import { adminApi } from './adminApi'
import { findGame } from '../../Components/Navbar/Static/Links'
import { ACTIONS, OUTCOMES, ROLES, SITE_ACTIONS, formatTime, untilText } from './labels'
import { ListFoot, Tag } from './parts'
import { useList } from './useList'

const detail = ({ action, before, after }) => {
    if (action === 'role') return `${ROLES[before?.role]} → ${ROLES[after?.role]}`
    if (action === 'close_report') return <Link to={`/admin/reports/${after?.report}`}>{OUTCOMES[after?.outcome]}</Link>
    if (action === 'reset_rating') return `${after?.board}, từ ${before?.rating} điểm${after?.refund ? ', trả điểm cho đối thủ' : ''}`
    if (action === 'announce') return after?.until ? untilText(after.until) : 'tới khi gỡ'
    if (after?.game) return findGame(`/${after.game}`)?.name ?? after.game
    if (after?.board) return `${after.board}, ${after.ids ? `${after.ids.length} kết quả` : 'mọi ván thắng'}`
    return after && 'until' in after ? untilText(after.until) : ''
}

export default function Audit() {
    const [action, setAction] = useState('')
    const list = useList(adminApi.audit, 'entries', { action: action || undefined })

    return (
        <section className="app-card admin-card">
            <div className="admin-filters">
                <TextField select size="small" label="Thao tác" value={action} onChange={(event) => setAction(event.target.value)}>
                    <MenuItem value="">Tất cả</MenuItem>
                    {Object.entries(ACTIONS).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
                </TextField>
            </div>
            {list.rows?.length > 0 && (
                <ul className="admin-lines" aria-busy={list.busy}>
                    {list.rows.map((entry) => (
                        <li key={entry._id}>
                            <span className="admin-lines__head">
                                <strong>{ACTIONS[entry.action] ?? entry.action}</strong>
                                {entry.target && <Link to={`/admin/users/${entry.target._id}`}>{entry.target.username}</Link>}
                                {!entry.target && !SITE_ACTIONS.includes(entry.action) && <span>Tài khoản đã xóa</span>}
                                <span>{detail(entry)}</span>
                                {entry.status !== 'done' && <Tag tone="red">{entry.status === 'failed' ? 'Không thành công' : 'Chưa rõ kết quả'}</Tag>}
                            </span>
                            <span>{entry.reason}</span>
                            <small>{entry.actor?.username ?? (entry.actorRole === 'server' ? 'Lệnh trên server' : 'Tài khoản đã xóa')}, {formatTime(entry.createdAt)}{entry.ip && `, IP ${entry.ip}`}</small>
                        </li>
                    ))}
                </ul>
            )}
            <ListFoot list={list} empty="Chưa có thao tác nào." />
        </section>
    )
}
