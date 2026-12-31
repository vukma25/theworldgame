import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Badge, Button, Drawer, IconButton, useMediaQuery } from '@mui/material'
import {
    ChatBubbleOutline, Close, EmojiEventsOutlined, HomeOutlined, Logout, NewspaperOutlined, NotificationsNone, SettingsOutlined, ShieldOutlined, StorefrontOutlined, SportsEsportsOutlined
} from '@mui/icons-material'
import { saveReturnTo } from '../../../features/auth/returnTo'
import { isStaff } from '../../../Pages/Admin/labels'
import { logoutUser } from '../../../redux/features/auth'
import { useIsMobile } from '../../../hook/useIsMobile'
import { useUnreadChats } from '../../../hook/useUnreadChats'
import { useUnreadNotifications } from '../../../hook/useUnreadNotifications'
import BadgeAvatar from '../../BadgeAvatar/BadgeAvatar'
import { formatCoins } from '../../Coin/Coin'
import { authPages, games, pageOf } from '../Static/Links'

/** Menu cho điện thoại và máy tính bảng, có đủ mọi đường dẫn như bản máy tính. */
export default function MobileMenu({ open, onClose }) {
    const { user, status } = useSelector((state) => state.auth)
    const dispatch = useDispatch()
    const location = useLocation()
    const chats = useUnreadChats()
    const notifications = useUnreadNotifications()
    const isWide = useMediaQuery('(min-width:900px)', { noSsr: true })
    // Không có chuột thì gần như chắc chắn không có bàn phím
    const isMobile = useIsMobile()

    useEffect(() => { if (isWide) onClose() }, [isWide, onClose])

    const remember = () => { if (!authPages.includes(pageOf(location.pathname))) saveReturnTo(location) }
    const item = (to, icon, label, badge = 0) => (
        <NavLink to={to} end={to === '/'} className="mobile-menu__link">
            {icon}<span>{label}</span>{badge > 0 && <Badge color="error" badgeContent={badge} max={99} sx={{ ml: 'auto', mr: 1.5 }} />}
        </NavLink>
    )

    return (
        <Drawer anchor="right" open={open} onClose={onClose} slotProps={{ paper: { className: 'mobile-menu', 'aria-label': 'Menu' } }}>
            <div className="mobile-menu__head">
                {user && <Link to="/profile" className="mobile-menu__user" onClick={onClose}>
                    <BadgeAvatar username={user.username} src={user.avatar} frame={user.frame} sx={{ width: 40, height: 40, fontSize: 'var(--fs-base)' }} />
                    <span><strong>{user.username}</strong><small>{formatCoins(user.coins)} xu · Xem hồ sơ</small></span>
                </Link>}
                {status === 'anonymous' && <strong>TheWorldGame</strong>}
                <IconButton aria-label="Đóng menu" onClick={onClose} sx={{ ml: 'auto' }}><Close /></IconButton>
            </div>
            <nav aria-label="Trang chính" onClick={(event) => { if (event.target.closest('a')) onClose() }}>
                {item('/', <HomeOutlined />, 'Trang chủ')}
                {item('/games', <SportsEsportsOutlined />, 'Tất cả trò chơi')}
                {item('/leaderboard', <EmojiEventsOutlined />, 'Bảng xếp hạng')}
                {item('/news', <NewspaperOutlined />, 'Tin tức')}
                {item('/chat', <ChatBubbleOutline />, 'Trò chuyện', chats)}
                {user && item('/notification', <NotificationsNone />, 'Thông báo', notifications)}
                {user && item('/shop', <StorefrontOutlined />, 'Cửa hàng')}
                {user && item('/settings', <SettingsOutlined />, 'Cài đặt')}
                {isStaff(user) && item('/admin', <ShieldOutlined />, 'Quản trị')}
                <h2 className="mobile-menu__label">Chơi ngay</h2>
                <div className="mobile-menu__games">
                    {games.filter(({ keyboardOnly }) => !keyboardOnly || !isMobile).map(({ path, name, icon }) => (
                        <NavLink key={path} to={path} className="mobile-menu__game"><span>{icon}</span>{name}</NavLink>
                    ))}
                </div>
            </nav>
            <div className="mobile-menu__foot">
                {user && <Button fullWidth color="inherit" startIcon={<Logout />} onClick={() => { onClose(); dispatch(logoutUser()) }}>Đăng xuất</Button>}
                {status === 'anonymous' && <>
                    <Button fullWidth variant="outlined" component={Link} to="/login" onClick={() => { remember(); onClose() }}>Đăng nhập</Button>
                    <Button fullWidth variant="contained" component={Link} to="/register" onClick={() => { remember(); onClose() }}>Đăng ký</Button>
                </>}
            </div>
        </Drawer>
    )
}
