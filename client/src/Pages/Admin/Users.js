import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { InputAdornment, MenuItem, TextField } from '@mui/material'
import { Search } from '@mui/icons-material'
import BadgeAvatar from '../../Components/BadgeAvatar/BadgeAvatar'
import { adminApi } from './adminApi'
import { ROLES, formatTime } from './labels'
import { ListFoot, RoleTag, StateTags } from './parts'
import { useList } from './useList'

const FILTERS = ['q', 'role', 'status']

/** Bộ lọc nằm trên URL nên xem hồ sơ xong quay lại vẫn còn nguyên. */
export default function Users() {
    const [params, setParams] = useSearchParams()
    const query = Object.fromEntries(FILTERS.map((name) => [name, params.get(name) || undefined]))
    const [text, setText] = useState(query.q ?? '')
    const list = useList(adminApi.users, 'users', query)

    const filter = (name, value) => setParams((current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(name, value)
        else next.delete(name)
        return next
    }, { replace: true })

    // Ngừng gõ rồi mới tìm
    useEffect(() => {
        const timer = setTimeout(() => { if (text.trim() !== (query.q ?? '')) filter('q', text.trim()) }, 350)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [text])

    return (
        <section className="app-card admin-card">
            <div className="admin-filters">
                <TextField
                    size="small" value={text} onChange={(event) => setText(event.target.value)} placeholder="Tên, email đầy đủ hoặc mã tài khoản"
                    slotProps={{ htmlInput: { 'aria-label': 'Tìm người dùng', maxLength: 254 }, input: { startAdornment: <InputAdornment position="start"><Search /></InputAdornment> } }}
                />
                <TextField select size="small" label="Vai trò" value={query.role ?? ''} onChange={(event) => filter('role', event.target.value)}>
                    <MenuItem value="">Tất cả</MenuItem>
                    {Object.entries(ROLES).map(([role, label]) => <MenuItem key={role} value={role}>{label}</MenuItem>)}
                </TextField>
                <TextField select size="small" label="Trạng thái" value={query.status ?? ''} onChange={(event) => filter('status', event.target.value)}>
                    <MenuItem value="">Tất cả</MenuItem>
                    <MenuItem value="banned">Đang khóa</MenuItem>
                    <MenuItem value="muted">Cấm chat</MenuItem>
                </TextField>
            </div>
            {list.rows && <p className="admin-count">{list.total.toLocaleString('vi-VN')} người dùng</p>}
            {list.rows?.length > 0 && (
                <ul className="admin-list" aria-busy={list.busy}>
                    {list.rows.map((user) => (
                        <li key={user._id}>
                            <Link to={`/admin/users/${user._id}`} className="admin-user">
                                <BadgeAvatar username={user.username} src={user.avatar} sx={{ width: 36, height: 36, fontSize: 'var(--fs-sm)' }} />
                                <span className="admin-user__name"><strong>{user.username}</strong><small>{user.email ?? 'Chưa có email'}</small></span>
                                <span className="admin-user__tags"><RoleTag role={user.role} /><StateTags user={user} /></span>
                                <small className="admin-user__date">Tham gia {formatTime(user.createdAt).split(' ').pop()}</small>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            <ListFoot list={list} empty="Không tìm thấy người dùng nào." />
        </section>
    )
}
