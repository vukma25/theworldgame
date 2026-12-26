import { useSelector } from 'react-redux'
import { Alert, Avatar, Button } from '@mui/material'
import stringAvatar from '../../lib/avatar'
import { formatTime, useSecondsSince } from './useSecondsSince'
import '../../assets/styles/Online.css'

const BOT_AFTER_SEC = 60

const Player = ({ name, avatar, rating, note }) => (
    <div className="online-player">
        <Avatar {...stringAvatar(name || '?', { width: 72, height: 72, fontSize: 28 })} src={avatar || undefined} alt={name} />
        <strong>{name}</strong>
        <span>{rating} · {note}</span>
    </div>
)

/** Màn hình từ lúc bấm tìm trận tới khi bàn mở. `online` lấy từ useOnlineMatch. */
export default function Finding({ online, name, icon }) {
    const user = useSelector((state) => state.auth.user)
    const { match, notice, isBusy, cancel } = online
    const { status, clockOffset, opponent, isFirst, rating } = match
    const waited = Math.max(useSecondsSince(status === 'searching' ? match.joinedAt : null, clockOffset), 0)
    const left = Math.max(Math.ceil(-useSecondsSince(status === 'matched' ? match.deadline : null, clockOffset)), 0)

    return (
        <main className="online-page">
            <section className="online-card" aria-live="polite">
                {notice && <Alert severity="info" sx={{ fontSize: 'var(--fs-base)', textAlign: 'left' }}>{notice}</Alert>}
                {status === 'searching' ? <>
                    <div className="online-radar" aria-hidden="true">{icon}</div>
                    <h1>Đang tìm đối thủ</h1>
                    <p>{name} · {rating} points</p>
                    <p className="online-time" aria-live="off">{formatTime(waited)}</p>
                    {waited >= BOT_AFTER_SEC && <p>Hiện ít người chơi. Bạn có thể chờ thêm, hoặc hủy để chơi với máy.</p>}
                    <Button variant="outlined" disabled={isBusy} onClick={cancel}>Hủy</Button>
                </> : <>
                    <h1>{status === 'matched' ? 'Đã tìm thấy đối thủ' : 'Đang xếp bàn'}</h1>
                    <p>{name}</p>
                    <div className="online-versus">
                        <Player name={user?.username} avatar={user?.avatar} rating={rating} note={isFirst ? 'đi trước' : 'đi sau'} />
                        <span>đấu</span>
                        <Player name={opponent.username} avatar={opponent.avatar} rating={opponent.rating} note={isFirst ? 'đi sau' : 'đi trước'} />
                    </div>
                    {status === 'matched' && <p>Đang chờ cả hai vào trận… <span aria-live="off">{left}</span></p>}
                </>}
            </section>
        </main>
    )
}
