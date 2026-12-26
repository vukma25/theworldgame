import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Badge, Menu, MenuItem } from '@mui/material'
import { ExpandMore } from '@mui/icons-material'
import { useUnreadChats } from '../../../hook/useUnreadChats'
import { findGame, games, pageOf } from '../Static/Links'

export default function Links() {
    const [anchor, setAnchor] = useState(null)
    const page = pageOf(useLocation().pathname)
    const unread = useUnreadChats()
    const close = () => setAnchor(null)

    return (
        <nav className="nav-links" aria-label="Trang chính">
            <NavLink to="/" end className="nav-link">Trang chủ</NavLink>
            <button
                type="button" className={`nav-link${page === '/games' || findGame(page) ? ' active' : ''}`}
                aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={(event) => setAnchor(event.currentTarget)}
            >Trò chơi <ExpandMore sx={{ fontSize: 18 }} /></button>
            <Menu
                anchorEl={anchor} open={Boolean(anchor)} onClose={close} onClick={close} disableScrollLock
                slotProps={{ list: { className: 'games-menu' }, paper: { sx: { mt: 1, borderRadius: 3 } } }}
            >
                {games.map(({ path, name, short, icon }) => (
                    <MenuItem key={path} component={Link} to={path} selected={path === page} className="games-menu__item">
                        <span className="games-menu__icon">{icon}</span>
                        <span><strong>{name}</strong><small>{short}</small></span>
                    </MenuItem>
                ))}
                <MenuItem component={Link} to="/games" className="games-menu__all">Xem tất cả trò chơi</MenuItem>
            </Menu>
            <NavLink to="/leaderboard" className="nav-link">Xếp hạng</NavLink>
            <NavLink to="/news" className="nav-link">Tin tức</NavLink>
            <NavLink to="/chat" className="nav-link"><Badge color="error" badgeContent={unread} max={99}>Trò chuyện</Badge></NavLink>
        </nav>
    )
}
