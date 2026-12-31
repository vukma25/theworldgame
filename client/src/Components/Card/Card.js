import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { findGame } from '../Navbar/Static/Links'
import { useIsMobile } from '../../hook/useIsMobile'
import { isClosed } from '../../redux/features/site'
import '../../assets/styles/Site.css'
import '../../assets/styles/Card.css'

/** Thẻ giới thiệu một trò chơi, bấm vào đâu cũng mở trang chơi. */
export default function Card({ title, tags = [], description, source, path }) {
    const closed = useSelector((state) => isClosed(state, path))
    const { icon, keyboardOnly } = findGame(path) ?? {}
    const desktopOnly = useIsMobile() && keyboardOnly
    // Trò chơi nào cũng có logo riêng; ảnh trong dữ liệu chỉ dùng cho trò chưa có trong danh sách
    const cover = !icon && source

    return (
        <Link to={path} className="card">
            <div className="card-image" style={cover ? { backgroundImage: `url(${cover})` } : undefined}>{icon}</div>
            <div className="card-detail">
                <h2 className="card-detail-title">{title}</h2>
                <p className="card-detail-description">{description}</p>
                <div className="card-detail-foot">
                    <div className="card-detail-tags">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                    {closed || desktopOnly ? <span className="site-closed-tag">{closed ? 'Tạm đóng' : 'Chỉ trên máy tính'}</span> : <span className="card-detail-btn">Chơi</span>}
                </div>
            </div>
        </Link>
    )
}
