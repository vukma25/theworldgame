import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { games } from '../../Components/Navbar/Static/Links'

import '../../assets/styles/Site.css'

export default function Games() {
    const closedGames = useSelector((state) => state.site.closedGames)
    return (
        <section className="games">
            <div className="homepage-container">
                <div className="section-title">
                    <h2>Các trò chơi</h2>
                    <p>Chọn một trò và chơi ngay</p>
                </div>
                <div className="games-grid">
                    {games.map(({ path, icon, name, short }) => (
                        <Link key={path} to={path} className="game-card">
                            <span className="game-icon">{icon}</span>
                            <span><strong>{name}</strong><small>{short}</small></span>
                            {Object.hasOwn(closedGames, path.slice(1)) && <span className="site-closed-tag">Tạm đóng</span>}
                        </Link>
                    ))}
                </div>
            </div>
        </section>
    )
}
