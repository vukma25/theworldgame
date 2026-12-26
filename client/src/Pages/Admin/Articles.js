import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { Add } from '@mui/icons-material'
import { adminApi } from './adminApi'
import { formatTime } from './labels'
import { ListFoot, Tag } from './parts'
import { useList } from './useList'

export default function Articles() {
    const [status, setStatus] = useState('all')
    const list = useList(adminApi.articles, 'articles', { status: status === 'all' ? undefined : status })

    return (
        <section className="app-card admin-card">
            <div className="admin-lines__head admin-bar">
                <ToggleButtonGroup exclusive size="small" color="primary" value={status} aria-label="Trạng thái bài viết" onChange={(event, next) => next && setStatus(next)}>
                    <ToggleButton value="all">Tất cả</ToggleButton>
                    <ToggleButton value="published">Đang đăng</ToggleButton>
                    <ToggleButton value="draft">Bản nháp</ToggleButton>
                </ToggleButtonGroup>
                <Button component={Link} to="/admin/articles/new" variant="contained" startIcon={<Add />}>Viết bài</Button>
            </div>
            {list.rows && <p className="admin-count">{list.total.toLocaleString('vi-VN')} bài</p>}
            {list.rows?.length > 0 && (
                <ul className="admin-lines" aria-busy={list.busy}>
                    {list.rows.map((article) => (
                        <li key={article._id}>
                            <span className="admin-lines__head">
                                <Link to={`/admin/articles/${article._id}`}>{article.title || 'Chưa có tiêu đề'}</Link>
                                {article.status === 'published' ? <Tag tone="green">Đang đăng</Tag> : <Tag>Bản nháp</Tag>}
                            </span>
                            <small>{article.author?.username ?? 'Tài khoản đã xóa'}, {article.status === 'published' ? `đăng ${formatTime(article.publishedAt)}` : `sửa lần cuối ${formatTime(article.updatedAt)}`}</small>
                        </li>
                    ))}
                </ul>
            )}
            <ListFoot list={list} empty="Chưa có bài viết nào." />
        </section>
    )
}
