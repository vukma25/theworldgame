import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { IconButton } from '@mui/material'
import { CampaignOutlined, Close, WarningAmberRounded } from '@mui/icons-material'
import '../../assets/styles/Site.css'

const KEY = 'dismissed-notices'
const readDismissed = () => {
    try {
        const ids = JSON.parse(localStorage.getItem(KEY))
        return Array.isArray(ids) ? ids : []
    } catch {
        return []
    }
}

/** Dải thông báo chung ngay dưới thanh trên. `onResize` báo chiều cao để các trang chừa đúng chỗ. */
export default function SiteNotice({ onResize }) {
    const announcements = useSelector((state) => state.site.announcements)
    const [dismissed, setDismissed] = useState(readDismissed)
    const [now, setNow] = useState(Date.now)
    const [box, setBox] = useState(null)
    const shown = announcements.filter(({ _id, endsAt }) => !dismissed.includes(_id) && !(endsAt && Date.parse(endsAt) <= now))

    // Tự mất khi hết hạn, không cần tải lại trang
    const nextEnd = Math.min(...shown.map(({ endsAt }) => (endsAt ? Date.parse(endsAt) : Infinity)))
    useEffect(() => {
        if (nextEnd === Infinity) return
        // Hẹn giờ dài quá 24 ngày thì trình duyệt chạy ngay lập tức
        const timer = setTimeout(() => setNow(Date.now()), Math.min(Math.max(nextEnd - Date.now(), 0) + 50, 2 ** 31 - 1))
        return () => clearTimeout(timer)
    }, [nextEnd, now])

    useEffect(() => {
        if (!box) return onResize(0)
        const observer = new ResizeObserver(() => onResize(box.offsetHeight))
        observer.observe(box)
        return () => observer.disconnect()
    }, [box, onResize])

    const dismiss = (id) => {
        // Chỉ giữ lại những thông báo còn đang hiện, để danh sách không dài mãi
        const next = [...dismissed.filter((old) => announcements.some(({ _id }) => _id === old)), id]
        setDismissed(next)
        try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* không lưu được thì lần sau hiện lại */ }
    }

    if (!shown.length) return null
    return (
        <div ref={setBox} className="site-notices" role="region" aria-label="Thông báo chung">
            {shown.map(({ _id, content, level }) => (
                <div key={_id} className={`site-notice site-notice--${level}`} role="status">
                    {level === 'warning' ? <WarningAmberRounded /> : <CampaignOutlined />}
                    <p>{content}</p>
                    <IconButton size="small" color="inherit" aria-label="Ẩn thông báo" onClick={() => dismiss(_id)}><Close fontSize="small" /></IconButton>
                </div>
            ))}
        </div>
    )
}
