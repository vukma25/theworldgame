import { Link } from "react-router-dom"
import { useRef, useMemo } from 'react'
import {
    SportsEsports, Casino, Extension, Headphones,
    EmojiEvents, Star, Mouse, Flag, Keyboard
} from '@mui/icons-material'
import { useFestival } from '../../festival/Festival'
import { games } from '../../Components/Navbar/Static/Links'

export default function Hero() {
    const festival = useFestival()
    const icons = useRef([
        <SportsEsports />, <Casino />, <Extension />, <Headphones />,
        <EmojiEvents />, <Star />, <Mouse />, <Flag />, <Keyboard />
    ])

    const renderFloatingIcon = useMemo(() => {
        return icons.current.map((icon, index) => {
            const t = Math.random() * 100;
            const l = Math.random() * 100;

            return (<div
                key={index}
                className="hero-icon"
                style={{
                    top: `${t}%`,
                    left: `${l}%`
                }}
            >{icon}</div>)
        })
    }, [])

    return (
        <section className="hero">
            <div className="floating-icons">
                {renderFloatingIcon}
            </div>
            <div className="homepage-container">
                <div className="hero-content">
                    <div className="hero-text">
                        {festival && <span className="festival-greeting">{festival.greeting}</span>}
                        <h1>Khám phá thế giới <span>trò chơi</span></h1>
                        <p>The World Game có đủ trò chơi hấp dẫn, từ cổ điển tới hiện đại. Vào chơi ngay thôi!</p>
                        <div className="hero-buttons">
                            <Link to="/games" className="btn btn-primary btn-large">Chơi ngay</Link>
                        </div>
                    </div>
                    <div className="hero-image">
                        <div className="hero-board" aria-hidden="true">{games.map(({ path, icon }) => <span key={path}>{icon}</span>)}</div>
                    </div>
                </div>
            </div>
        </section>
    )
}