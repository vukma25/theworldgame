import { Link, useSearchParams } from 'react-router-dom'
import { Button, ToggleButton, ToggleButtonGroup } from '@mui/material'
import BadgeAvatar from '../../Components/BadgeAvatar/BadgeAvatar'
import { CATEGORIES } from '../../Components/ReportDialog/categories'
import { useAdmin } from './AdminGate'
import { adminApi } from './adminApi'
import { OUTCOMES, REPORT_KINDS, formatTime } from './labels'
import { ListFoot, Tag } from './parts'
import { useList } from './useList'

/** Hàng chờ báo cáo, vụ cũ nhất trước. Bộ lọc nằm trên URL nên xem xong quay lại vẫn còn. */
export default function Reports() {
    const { me } = useAdmin()
    const [params, setParams] = useSearchParams()
    const status = params.get('status') === 'closed' ? 'closed' : 'open'
    const target = params.get('target') || undefined
    const list = useList(adminApi.reports, 'reports', { status, target })
    const show = (next) => setParams({ ...(next === 'closed' && { status: next }), ...(target && { target }) }, { replace: true })

    return (
        <section className="app-card admin-card">
            <div className="admin-lines__head">
                <ToggleButtonGroup exclusive size="small" color="primary" value={status} aria-label="Trạng thái báo cáo" onChange={(event, next) => next && show(next)}>
                    <ToggleButton value="open">Đang chờ</ToggleButton>
                    <ToggleButton value="closed">Đã xử lý</ToggleButton>
                </ToggleButtonGroup>
                {target && <Button size="small" onClick={() => setParams({}, { replace: true })}>Bỏ lọc theo người dùng</Button>}
            </div>
            <p className="admin-hint">
                Báo cáo về chính bạn không hiện ở đây, phải do admin khác xử lý.
                {me.role !== 'admin' && ' Báo cáo về người ngang hoặc cao hơn vai trò của bạn cũng vậy.'}
            </p>
            {list.rows && <p className="admin-count">{list.total.toLocaleString('vi-VN')} vụ</p>}
            {list.rows?.length > 0 && (
                <ul className="admin-list" aria-busy={list.busy}>
                    {list.rows.map((report) => (
                        <li key={report._id}>
                            <Link to={`/admin/reports/${report._id}`} className="admin-user">
                                <BadgeAvatar username={report.target?.username ?? '?'} src={report.target?.avatar} sx={{ width: 36, height: 36, fontSize: 'var(--fs-sm)' }} />
                                <span className="admin-user__name">
                                    <strong>{report.target?.username ?? 'Tài khoản đã xóa'}</strong>
                                    <small>{REPORT_KINDS[report.kind]}{report.excerpt && `: ${report.excerpt}`}</small>
                                </span>
                                <span className="admin-user__tags">
                                    {report.outcome && <Tag tone={report.outcome === 'violation' ? 'red' : 'green'}>{OUTCOMES[report.outcome]}</Tag>}
                                    {report.categories.map((name) => <Tag key={name}>{CATEGORIES[name]}</Tag>)}
                                    {report.count > 1 && <Tag tone="amber">{report.count} người báo</Tag>}
                                </span>
                                <small className="admin-user__date">{formatTime(report.createdAt)}</small>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            <ListFoot list={list} empty={status === 'open' ? 'Không có báo cáo nào đang chờ.' : 'Chưa xử lý báo cáo nào.'} />
        </section>
    )
}
