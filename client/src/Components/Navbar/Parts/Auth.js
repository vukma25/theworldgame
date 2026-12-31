import { useSelector } from 'react-redux'
import { Link, useLocation } from 'react-router-dom'
import { Badge, Button, IconButton } from '@mui/material'
import { ChatBubbleOutline, NotificationsNone } from '@mui/icons-material'
import { saveReturnTo } from '../../../features/auth/returnTo'
import { useUnreadChats } from '../../../hook/useUnreadChats'
import { useUnreadNotifications } from '../../../hook/useUnreadNotifications'
import Coin, { formatCoins } from '../../Coin/Coin'
import AccountMenu from './AccountMenu'
import '../../../assets/styles/Shop.css'

export default function Auth() {
    const { status, user } = useSelector((state) => state.auth)
    const location = useLocation()
    const chats = useUnreadChats()
    const notifications = useUnreadNotifications()

    // Chưa biết đã đăng nhập hay chưa thì không hiện nút Login chớp qua
    if (status === 'loading') return null

    if (status === 'authenticated') return (
        <div className="navbar__account">
            <Link to="/shop" className="coin-pill navbar__desktop-only" aria-label={`${formatCoins(user.coins)} xu, mở cửa hàng`} title="Mở cửa hàng"><Coin />{formatCoins(user.coins)}</Link>
            <IconButton component={Link} to="/chat" aria-label="Trò chuyện" className="navbar__mobile-only">
                <Badge color="error" badgeContent={chats} max={99}><ChatBubbleOutline /></Badge>
            </IconButton>
            <IconButton component={Link} to="/notification" aria-label="Thông báo">
                <Badge color="error" variant="dot" invisible={!notifications}><NotificationsNone /></Badge>
            </IconButton>
            <AccountMenu />
        </div>
    )

    const remember = () => saveReturnTo(location)
    return (
        <div className="navbar__account navbar__desktop-only">
            <Button component={Link} to="/login" onClick={remember}>Đăng nhập</Button>
            <Button component={Link} to="/register" onClick={remember} variant="contained">Đăng ký</Button>
        </div>
    )
}
