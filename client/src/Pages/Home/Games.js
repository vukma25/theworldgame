import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { games } from '../../Components/Navbar/Static/Links'
import { useIsMobile } from '../../hook/useIsMobile'

import '../../assets/styles/Site.css'

export default function Games() {
    const closedGames = useSelector((state) => state.site.closedGames)
    const isMobile = useIsMobile()
    const labelOf = ({ path, keyboardOnly }) => (Object.hasOwn(closedGames, path.slice(1)) && 'Tạm đóng') || (keyboardOnly && isMobile && 'Chỉ trên máy tính')
    return (
        <section className="games">
            <div className="homepage-container">
                <div className="section-title">
                    <h2>Các trò chơi</h2>
                    <p>Chọn một trò và chơi ngay</p>
                </div>
                <div className="games-grid">
                    {games.map((game) => (
                        <Link key={game.path} to={game.path} className="game-card">
                            <span className="game-icon">{game.icon}</span>
                            <span><strong>{game.name}</strong><small>{game.short}</small></span>
                            {labelOf(game) && <span className="site-closed-tag">{labelOf(game)}</span>}
                        </Link>
                    ))}
                </div>
            </div>
        </section>
    )
}
