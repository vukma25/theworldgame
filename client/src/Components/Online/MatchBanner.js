import { useSelector } from 'react-redux'
import { Link, useLocation } from 'react-router-dom'

/** Đồng hồ vẫn chạy khi người chơi sang trang khác, nên phải nhắc quay lại. */
export default function MatchBanner() {
    const pool = useSelector(({ matchmaking }) => (matchmaking.status === 'playing' ? matchmaking.pool : null))
    const { pathname } = useLocation()
    // Tên hàng đợi là "<game>:<thể thức>", trang của game cũng mang tên đó
    const page = pool && `/${pool.split(':')[0]}`
    if (!page || pathname === page) return null
    return (
        <Link to={page} role="alert" style={{
            position: 'fixed', bottom: '2rem', left: '50%', transform: 'translateX(-50%)', zIndex: 1300, padding: '1.2rem 2rem', borderRadius: '99rem',
            background: 'var(--brand-secondary)', color: 'var(--white)', fontSize: 'var(--fs-base)', fontWeight: 600, whiteSpace: 'nowrap', boxShadow: '0 4px 16px rgb(var(--ink-rgb) / 0.25)'
        }}>
            Trận của bạn vẫn đang diễn ra · Quay lại
        </Link>
    )
}
