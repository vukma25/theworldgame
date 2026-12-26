import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Button } from '@mui/material'
import { ArticleOutlined, BarChartOutlined, CampaignOutlined, FlagOutlined, HistoryOutlined, LockOutlined, PeopleAltOutlined } from '@mui/icons-material'
import AdminGate, { useAdmin } from './AdminGate'
import { adminApi } from './adminApi'
import '../../assets/styles/Admin.css'

function Layout() {
    const { me, lock } = useAdmin()
    const { pathname } = useLocation()
    const [waiting, setWaiting] = useState(0)

    // Đếm lại khi chuyển trang và sau khi đóng một vụ. Lỗi thì giữ số cũ, trang đang mở sẽ tự báo.
    const recount = useCallback(() => { adminApi.openReports().then(setWaiting).catch(() => null) }, [])
    useEffect(() => { recount() }, [recount, pathname])

    return (
        <div className="admin">
            <aside className="admin__side app-card">
                <nav aria-label="Quản trị">
                    <NavLink to="/admin/overview"><BarChartOutlined />Tổng quan</NavLink>
                    <NavLink to="/admin/users"><PeopleAltOutlined />Người dùng</NavLink>
                    <NavLink to="/admin/reports"><FlagOutlined />Báo cáo{waiting > 0 && <span className="admin__count" aria-label={`${waiting} đang chờ`}>{waiting > 99 ? '99+' : waiting}</span>}</NavLink>
                    {me.permissions.includes('article') && <NavLink to="/admin/articles"><ArticleOutlined />Bài viết</NavLink>}
                    {me.permissions.includes('site') && <NavLink to="/admin/site"><CampaignOutlined />Trang web</NavLink>}
                    {me.permissions.includes('audit') && <NavLink to="/admin/audit"><HistoryOutlined />Nhật ký</NavLink>}
                </nav>
                <Button size="small" startIcon={<LockOutlined />} onClick={() => lock().catch(() => null)}>Khóa lại</Button>
            </aside>
            <main className="admin__main"><Outlet context={recount} /></main>
        </div>
    )
}

export default function Admin() {
    return <AdminGate><Layout /></AdminGate>
}
