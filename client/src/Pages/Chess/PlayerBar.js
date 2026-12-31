import { useEffect, useState } from 'react'
import { Avatar, CircularProgress } from '@mui/material'
import AvatarFrame from '../../Components/AvatarFrame/AvatarFrame'
import stringAvatar from '../../lib/avatar'
import images from './pieceImages'
import { opponentOf, remainingOf } from './rules'

const format = (ms) => {
    if (ms < 20_000) return `0:${(Math.floor(ms / 100) / 10).toFixed(1).padStart(4, '0')}`
    const seconds = Math.ceil(ms / 1000)
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Đồng hồ tự cập nhật, để mỗi giây trôi qua không phải vẽ lại cả bàn cờ. */
function Clock({ clock, color }) {
    const isRunning = clock.running === color
    const [, tick] = useState(0)
    useEffect(() => {
        if (!isRunning) return
        const timer = setInterval(() => tick((count) => count + 1), 100)
        return () => clearInterval(timer)
    }, [isRunning])
    const left = remainingOf(clock, color)
    return <div className={`chess-clock${isRunning ? ' is-running' : ''}${left < 20_000 ? ' is-low' : ''}`} role="timer">{format(left)}</div>
}

/** Thanh của một người chơi: tên, quân đã ăn, đồng hồ. `lead` là số điểm lực lượng đang hơn. */
export default function PlayerBar({ player, color, taken, lead, clock, isThinking }) {
    const { sx, children } = stringAvatar(player.name) ?? {}
    return (
        <div className="chess-player">
            <AvatarFrame frame={player.frame}>{player.avatar
                ? <Avatar src={player.avatar} alt="" sx={{ width: 40, height: 40, bgcolor: 'var(--white)' }} />
                : <Avatar sx={{ ...sx, width: 40, height: 40, fontSize: 'var(--fs-md)' }}>{children}</Avatar>}</AvatarFrame>
            <div className="chess-player__info">
                <div className="chess-player__name">
                    <strong title={player.name}>{player.name}</strong>{player.elo && <span>({player.elo})</span>}
                    {isThinking && <CircularProgress size={14} aria-label="Đang nghĩ" />}
                </div>
                <div className="chess-player__taken">
                    {taken.map((type, index) => (
                        <img key={index} className={type === taken[index - 1] ? 'is-same' : undefined} src={images[opponentOf(color) + type]} alt="" draggable={false} />
                    ))}
                    {lead > 0 && <span>+{lead}</span>}
                </div>
            </div>
            {clock && <Clock clock={clock} color={color} />}
        </div>
    )
}
