import { Button, CircularProgress } from '@mui/material'
import { ROLES, untilText } from './labels'

export const Tag = ({ tone, children, title }) => <span className={`admin-tag${tone ? ` admin-tag--${tone}` : ''}`} title={title}>{children}</span>

export const RoleTag = ({ role }) => <Tag tone={role === 'user' ? undefined : 'blue'}>{ROLES[role]}</Tag>

export function StateTags({ user: { ban, mute } }) {
    if (!ban && !mute) return <Tag tone="green">Bình thường</Tag>
    return <>
        {ban && <Tag tone="red" title={untilText(ban.until)}>{ban.until ? 'Đang khóa' : 'Khóa vĩnh viễn'}</Tag>}
        {mute && <Tag tone="amber" title={untilText(mute.until)}>Cấm chat</Tag>}
    </>
}

/** Phần cuối của danh sách: đang tải, lỗi, trống, hoặc nút tải thêm. */
export function ListFoot({ list, empty }) {
    const { rows, busy, error, hasMore, loadMore, reload } = list
    if (error) return <p className="admin-note" role="alert">{error} <Button size="small" onClick={rows ? loadMore : reload}>Thử lại</Button></p>
    if (busy) return <p className="admin-note"><CircularProgress size={24} aria-label="Đang tải" /></p>
    if (rows && !rows.length) return <p className="admin-note">{empty}</p>
    return hasMore ? <p className="admin-note"><Button variant="outlined" onClick={loadMore}>Tải thêm</Button></p> : null
}
