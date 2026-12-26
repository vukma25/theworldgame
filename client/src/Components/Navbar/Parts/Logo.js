import { Link } from 'react-router'

export default function Logo({ compact = false }) {
    return (
        <Link to="/" className={`logo-wrap${compact ? ' logo-wrap--compact' : ''}`} aria-label="TheWorldGame, về trang chủ">
            <span className="logo-badge">TWG</span>
            {!compact && <span className="logo-name">TheWorldGame</span>}
        </Link>
    )
}
