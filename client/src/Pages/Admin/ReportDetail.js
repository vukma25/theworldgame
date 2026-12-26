import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { Alert, Button, CircularProgress } from '@mui/material'
import BadgeAvatar from '../../Components/BadgeAvatar/BadgeAvatar'
import { CATEGORIES } from '../../Components/ReportDialog/categories'
import { errorMessage } from '../../features/auth/authApi'
import { isOwnMedia, thumbnail, videoPoster } from '../../lib/media'
import { useAdmin } from './AdminGate'
import CloseReport from './CloseReport'
import { adminApi } from './adminApi'
import { ACTIONS, OUTCOMES, REMOVALS, REPORT_KINDS, formatTime } from './labels'
import { RoleTag, StateTags, Tag } from './parts'

const actionText = (name) => (name.startsWith('remove_') ? `Gỡ ${REMOVALS[name.slice(7)]?.toLowerCase()}` : ACTIONS[name])

/** Link trong bằng chứng chỉ hiện dạng chữ, để người xử lý không lỡ tay mở link độc hại. */
function Content({ contentType, content }) {
    if (contentType !== 'image' && contentType !== 'video') return <span className="admin-chat__text">{content}</span>
    if (!isOwnMedia(content)) return <span>[Không hiển thị được file]</span>
    return (
        <a href={content} target="_blank" rel="noreferrer">
            <img src={contentType === 'image' ? thumbnail(content) : videoPoster(content)} alt={contentType === 'image' ? 'Ảnh bị báo cáo' : 'Video bị báo cáo, bấm để xem'} loading="lazy" />
        </a>
    )
}

function MessageEvidence({ evidence: { conversation, messages, messageId } }) {
    return <>
        <p className="admin-hint">
            {conversation.type === 'private' ? 'Trò chuyện riêng.' : `Nhóm ${conversation.name ?? ''}.`} Chỉ có tin bị báo cáo và vài tin quanh nó, chụp lại lúc có người báo.
        </p>
        <ol className="admin-chat">
            {messages.map((message) => (
                <li key={message._id} className={message._id === messageId ? 'is-reported' : undefined}>
                    <span className="admin-lines__head">
                        <strong>{message.sender?.username ?? 'Tài khoản đã xóa'}</strong>
                        <small>{formatTime(message.sentAt)}{message.edited && ', đã sửa'}</small>
                        {message._id === messageId && <Tag tone="red">Bị báo cáo</Tag>}
                    </span>
                    <Content {...message} />
                </li>
            ))}
        </ol>
    </>
}

function ProfileEvidence({ evidence: { username, avatar, bio, socialLinks } }) {
    return <>
        <p className="admin-hint">Hồ sơ lúc có người báo. Người này có thể đã sửa sau đó.</p>
        <dl className="admin-info">
            <div><dt>Tên hiển thị</dt><dd>{username}</dd></div>
            <div><dt>Ảnh đại diện</dt><dd>{avatar ? <BadgeAvatar username={username} src={avatar} sx={{ width: 72, height: 72 }} /> : 'Không có'}</dd></div>
            <div><dt>Giới thiệu</dt><dd>{bio || 'Trống'}</dd></div>
            <div><dt>Liên kết</dt><dd>{socialLinks.length ? socialLinks.map((link) => <div key={link}>{link}</div>) : 'Không có'}</dd></div>
        </dl>
    </>
}

export default function ReportDetail() {
    const { id } = useParams()
    const { call } = useAdmin()
    const recount = useOutletContext()
    const [data, setData] = useState(null)
    const [error, setError] = useState('')
    const [isDone, setIsDone] = useState(false)

    const load = useCallback(async () => {
        setError('')
        try {
            setData(await call(() => adminApi.report(id)))
        } catch (failure) {
            setError(errorMessage(failure))
        }
    }, [call, id])
    useEffect(() => { load() }, [load])

    const back = <Link to="/admin/reports" className="admin-back">← Danh sách báo cáo</Link>
    if (error) return <>{back}<p className="admin-note" role="alert">{error} <Button size="small" onClick={load}>Thử lại</Button></p></>
    if (!data) return <p className="admin-note"><CircularProgress aria-label="Đang tải" /></p>
    const { report, user, history, actions, removable, canClose } = data

    async function submit(body) {
        setData(await call(() => adminApi.closeReport(id, body)))
        setIsDone(true)
        recount()
    }

    return (
        <>
            {back}
            {isDone && <Alert severity="success">Đã đóng báo cáo và báo cho những người liên quan.</Alert>}
            <section className="app-card admin-card">
                <div className="admin-head">
                    <BadgeAvatar username={user.username} src={user.avatar} sx={{ width: 56, height: 56, fontSize: 'var(--fs-lg)' }} />
                    <div>
                        <h2>{user.username}</h2>
                        <span className="admin-user__tags"><RoleTag role={user.role} /><StateTags user={user} /></span>
                    </div>
                    <div className="admin-head__links">
                        <Button component={Link} to={`/admin/users/${user._id}/scores`} size="small">Thành tích</Button>
                        <Button component={Link} to={`/admin/users/${user._id}`} size="small">Xem tài khoản</Button>
                    </div>
                </div>
                <p className="admin-hint">Trước đây: {history.violations} báo cáo khác có vi phạm, {history.sanctions} lần bị xử lý.</p>
            </section>

            <div className="admin-columns admin-columns--wide">
                <div className="admin__main">
                    <section className="app-card admin-card">
                        <h3>{REPORT_KINDS[report.kind]} bị báo cáo</h3>
                        {report.kind === 'message' ? <MessageEvidence evidence={report.evidence} /> : <ProfileEvidence evidence={report.evidence} />}
                    </section>
                    <section className="app-card admin-card">
                        <h3>Người báo cáo ({report.reports.length})</h3>
                        <ul className="admin-lines">{report.reports.map(({ by, category, detail, at }, index) => (
                            <li key={by?._id ?? index}>
                                <span className="admin-lines__head"><strong>{CATEGORIES[category]}</strong></span>
                                {detail && <span>{detail}</span>}
                                <small>{by?.username ?? 'Tài khoản đã xóa'}, {formatTime(at)}</small>
                            </li>
                        ))}</ul>
                    </section>
                </div>
                {report.status === 'closed' ? (
                    <section className="app-card admin-card">
                        <h3>Kết luận</h3>
                        <span><Tag tone={report.outcome === 'violation' ? 'red' : 'green'}>{OUTCOMES[report.outcome]}</Tag></span>
                        {report.actions?.length > 0 && <p>{report.actions.map(actionText).join(', ')}</p>}
                        <p>{report.note}</p>
                        <p className="admin-hint">{report.closedBy?.username ?? 'Tài khoản đã xóa'}, {formatTime(report.closedAt)}</p>
                    </section>
                ) : canClose ? <CloseReport actions={actions} removable={removable} onSubmit={submit} /> : (
                    <section className="app-card admin-card"><h3>Kết luận</h3><p className="admin-hint">Vai trò của bạn chỉ xem được, cần Kiểm duyệt trở lên để kết luận.</p></section>
                )}
            </div>
        </>
    )
}
