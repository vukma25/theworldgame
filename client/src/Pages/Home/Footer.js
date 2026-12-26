import { Link } from 'react-router-dom'
import { Email, LocalPhone, LocationOn } from '@mui/icons-material'
import { games } from '../../Components/Navbar/Static/Links'

const pages = [['/', 'Trang chủ'], ['/games', 'Tất cả trò chơi'], ['/leaderboard', 'Bảng xếp hạng'], ['/news', 'Tin tức'], ['/chat', 'Trò chuyện'], ['/profile', 'Hồ sơ'], ['/settings', 'Cài đặt']]

export default function Footer() {
    return (
        <footer>
            <div className="homepage-container">
                <div className="footer-content">
                    <div className="footer-column">
                        <h3>TheWorldGame</h3>
                        <p>Chơi các trò kinh điển, leo bảng xếp hạng và trò chuyện với bạn bè.</p>
                    </div>
                    <nav className="footer-column" aria-label="Các trang">
                        <h3>Liên kết</h3>
                        <ul className="footer-links">{pages.map(([path, name]) => <li key={path}><Link to={path}>{name}</Link></li>)}</ul>
                    </nav>
                    <nav className="footer-column" aria-label="Trò chơi">
                        <h3>Trò chơi</h3>
                        <ul className="footer-links footer-links--two">{games.map(({ path, name }) => <li key={path}><Link to={path}>{name}</Link></li>)}</ul>
                    </nav>
                    <div className="footer-column">
                        <h3>Liên hệ</h3>
                        <ul className="footer-links footer-links--contact">
                            <li><a href="tel:+84825342695"><LocalPhone />+84 825 342 695</a></li>
                            <li><a href="mailto:hoantuanvu2005@gmail.com"><Email />hoantuanvu2005@gmail.com</a></li>
                            <li><LocationOn />Dawn Continent</li>
                        </ul>
                    </div>
                </div>
                <div className="footer-bottom">
                    <p>&copy; {new Date().getFullYear()} TheWorldGame</p>
                </div>
            </div>
        </footer>
    )
}
