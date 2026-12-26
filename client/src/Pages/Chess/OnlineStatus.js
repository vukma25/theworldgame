import { Button } from '@mui/material'
import { useSecondsSince } from '../../Components/Online/useSecondsSince'

function Countdown({ endsAt, clockOffset }) {
    const seconds = Math.max(Math.ceil(-useSecondsSince(endsAt, clockOffset)), 0)
    return <span aria-live="off">{seconds}s</span>
}

/** Những điều chỉ có khi chơi online: mất kết nối, đối thủ rời đi, lời xin hòa, hạn đi nước đầu. */
export default function OnlineStatus({ online, clockOffset, seat, isMyTurn }) {
    const { game, send, isBusy, isConnected } = online
    const { matchId, moves, drawOffer, leaveEnds, turnEndsAt } = game
    const rival = 1 - seat
    if (!isConnected) return <p className="chess-status" role="status">Đang kết nối lại… đồng hồ của bạn vẫn chạy.</p>
    if (drawOffer === rival) {
        return (
            <div className="chess-status" role="alert">
                <span>Đối thủ xin hòa</span>
                <Button variant="contained" disabled={isBusy} onClick={() => send('game:draw', { matchId })}>Đồng ý</Button>
                <Button disabled={isBusy} onClick={() => send('game:decline', { matchId })}>Từ chối</Button>
            </div>
        )
    }
    if (leaveEnds?.[rival]) {
        return <p className="chess-status" role="status">Đối thủ mất kết nối. Họ bị xử thua sau <Countdown endsAt={leaveEnds[rival]} clockOffset={clockOffset} /></p>
    }
    if (drawOffer === seat) return <p className="chess-status" role="status">Bạn đã xin hòa</p>
    if (moves.length < 2) {
        return (
            <p className="chess-status" role="status">
                {isMyTurn ? 'Hãy đi nước đầu tiên' : 'Đang chờ đối thủ đi nước đầu'} · <Countdown endsAt={turnEndsAt} clockOffset={clockOffset} />
            </p>
        )
    }
    return null
}
