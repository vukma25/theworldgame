import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { IconButton } from '@mui/material'
import { Menu as MenuIcon } from '@mui/icons-material'
import BackBtn from '../BackBtn/Back'
import { Search } from '../Search/Search'
import Logo from './Parts/Logo'
import Links from './Parts/Links'
import Auth from './Parts/Auth'
import MobileMenu from './Parts/MobileMenu'
import { authPages, findGame, pageOf, titleOf } from './Static/Links'
import '../../assets/styles/Navbar.css'

/** Thanh trên dùng chung cho mọi trang: nút thoát, tên trang, đường dẫn và tài khoản. */
export default function Navbar({ children }) {
    const [menuOpen, setMenuOpen] = useState(false)
    const { pathname } = useLocation()
    const page = pageOf(pathname)
    const isHome = page === '/'
    const isAuth = authPages.includes(page)
    // Các trang này đã có tiêu đề riêng trong nội dung
    const Title = isAuth || page === '/search' || pathname.startsWith('/news/') ? 'span' : 'h1'

    return (
        <header className="navbar">
            <div className="navbar__bar">
                <div className="navbar__left">
                    {!isHome && <BackBtn />}
                    <Logo compact={!isHome} />
                    {!isHome && <Title className="navbar__title">{titleOf(page)}</Title>}
                </div>
                <Links />
                {/* Trang chơi dùng bàn phím để điều khiển nên không đặt ô tìm kiếm */}
                <div className="navbar__search">{!isAuth && !findGame(page) && <Search />}</div>
                {!isAuth && <Auth />}
                <IconButton className="navbar__menu" aria-label="Mở menu" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}><MenuIcon /></IconButton>
            </div>
            {children}
            <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
        </header>
    )
}
