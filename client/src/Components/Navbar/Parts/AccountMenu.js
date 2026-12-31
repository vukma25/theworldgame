import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Divider, IconButton, ListItemIcon, Menu, MenuItem } from '@mui/material'
import { Logout, PersonOutline, SettingsOutlined, ShieldOutlined, StorefrontOutlined } from '@mui/icons-material'
import { logoutUser } from '../../../redux/features/auth'
import { isStaff } from '../../../Pages/Admin/labels'
import { useOnline } from '../../../hook/useOnline'
import BadgeAvatar from '../../BadgeAvatar/BadgeAvatar'

export default function AccountMenu() {
    const user = useSelector((state) => state.auth.user)
    const { username, _id, avatar, frame } = user
    const dispatch = useDispatch()
    const isOnline = useOnline()
    const [anchor, setAnchor] = useState(null)
    const close = () => setAnchor(null)

    return (
        <div className="navbar__desktop-only">
            <IconButton size="small" aria-label="Tài khoản" aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={(event) => setAnchor(event.currentTarget)}>
                <BadgeAvatar username={username} src={avatar} frame={frame} online={isOnline(_id)} sx={{ width: 36, height: 36, fontSize: 'var(--fs-base)' }} />
            </IconButton>
            <Menu
                anchorEl={anchor} open={Boolean(anchor)} onClose={close} onClick={close} disableScrollLock
                transformOrigin={{ horizontal: 'right', vertical: 'top' }} anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                slotProps={{ paper: { sx: { mt: 1, minWidth: 200, maxWidth: 280, borderRadius: 3 } } }}
            >
                <MenuItem component={Link} to="/profile"><ListItemIcon><PersonOutline /></ListItemIcon><span className="navbar__username">{username}</span></MenuItem>
                <MenuItem component={Link} to="/shop"><ListItemIcon><StorefrontOutlined /></ListItemIcon>Cửa hàng</MenuItem>
                <MenuItem component={Link} to="/settings"><ListItemIcon><SettingsOutlined /></ListItemIcon>Cài đặt</MenuItem>
                {isStaff(user) && <MenuItem component={Link} to="/admin"><ListItemIcon><ShieldOutlined /></ListItemIcon>Quản trị</MenuItem>}
                <Divider />
                <MenuItem onClick={() => dispatch(logoutUser())}><ListItemIcon><Logout /></ListItemIcon>Đăng xuất</MenuItem>
            </Menu>
        </div>
    )
}
