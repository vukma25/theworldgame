import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Button } from '@mui/material'
import { useIsMobile } from '../../hook/useIsMobile'
import { isClosed } from '../../redux/features/site'
import '../../assets/styles/Site.css'

/**
 * Chặn trang của game đang tạm đóng. Ai đã ở trong trang từ trước, hoặc đang có trận online chưa xong,
 * thì vẫn ở lại chơi nốt; ván mới do server chặn.
 * Game chỉ điều khiển bằng bàn phím thì không mở trên điện thoại.
 */
export default function GameGate({ game, children }) {
    const { path, name, icon, keyboardOnly } = game
    const isMobile = useIsMobile()
    const closed = useSelector((state) => isClosed(state, path))
    const loaded = useSelector((state) => state.site.loaded)
    const message = useSelector((state) => state.site.closedGames[path.slice(1)])
    const isPlaying = useSelector(({ matchmaking }) => matchmaking.status === 'playing' && matchmaking.pool.startsWith(`${path.slice(1)}:`))
    const [wasOpen, setWasOpen] = useState(false)

    useEffect(() => {
        if (loaded && (!closed || isPlaying)) setWasOpen(true)
    }, [loaded, closed, isPlaying])

    if (keyboardOnly && isMobile) return (
        <main className="app-center">
            <span className="site-closed__icon">{icon}</span>
            <h2 className="site-closed__title">{name} chỉ chơi được trên máy tính</h2>
            <p>Trò chơi này điều khiển bằng bàn phím. Bạn hãy mở lại trang này trên máy tính nhé.</p>
            <Button component={Link} to="/games" variant="contained" size="large">Trò chơi khác</Button>
        </main>
    )
    if (!closed || isPlaying || wasOpen) return <>
        {closed && <p className="site-closing" role="status">{name} sắp tạm đóng. Bạn cứ chơi nốt ván này, nhưng ván mới sẽ không được tính.</p>}
        {children}
    </>
    return (
        <main className="app-center">
            <span className="site-closed__icon">{icon}</span>
            <h1 className="site-closed__title">{name} đang tạm đóng</h1>
            <p>{message || 'Chúng tôi đang bảo trì. Bạn quay lại sau nhé.'}</p>
            <Button component={Link} to="/games" variant="contained" size="large">Trò chơi khác</Button>
        </main>
    )
}
