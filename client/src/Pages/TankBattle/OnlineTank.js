import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Button } from '@mui/material'
import { FlagRounded } from '@mui/icons-material'
import { formatTime, useSecondsSince } from '../../Components/Online/useSecondsSince'
import { useTankKeys } from './keys'
import { createOnlineController } from './onlineController'
import { HealthMeter, Help, MuteButton, RageMeter, useMute } from './parts'
import '../../assets/styles/TankBattle.css'

// Đủ để kịp thấy xe cuối cùng nổ
const RESULT_DELAY_MS = 1200
const LOW_TIME_SEC = 30
const EMPTY = { hp: 0, maxHp: 1, armor: 0, rage: 0, fury: 0, rivalHp: 0, rivalArmor: 0, mine: 0, theirs: 0, seconds: 0, countdown: 0, isWaiting: true }

const describe = ({ winner, reason }, mySeat) => {
    if (reason === 'aborted') return ['Trận bị hủy', 'Trận dừng quá sớm hoặc máy chủ gặp sự cố, nên không tính điểm.']
    if (winner === null) return ['Hòa', 'Hết giờ với tỉ số bằng nhau']
    const isMine = winner === mySeat
    const how = {
        score: isMine ? 'Bạn đã hạ đối thủ đủ số lần' : 'Đối thủ đã hạ bạn đủ số lần',
        time: 'Hết giờ, tính theo tỉ số',
        resign: isMine ? 'Đối thủ đầu hàng' : 'Bạn đã đầu hàng',
        left: isMine ? 'Đối thủ rời trận' : 'Bạn mất kết nối quá lâu',
    }
    return [isMine ? 'Bạn thắng!' : 'Bạn thua', how[reason]]
}

/** Đối thủ đang mất mạng, còn bao lâu thì bị xử thua. */
function LeaveNotice({ endsAt, clockOffset }) {
    const left = Math.max(Math.ceil(-useSecondsSince(endsAt, clockOffset)), 0)
    return <div className="tank-banner" role="status">Đối thủ mất kết nối, còn {left} giây</div>
}

/** Trận 1vs1. Server tính mọi thứ, ở đây chỉ gửi phím và vẽ (xem onlineController). */
export default function OnlineTank({ online }) {
    const { game, send, isBusy, isConnected, find, close } = online
    const { matchId, players, result, leaveEnds, scores } = game
    const userId = useSelector((state) => state.auth.user?._id)
    const socket = useSelector((state) => state.socket.socket)
    const clockOffset = useSelector((state) => state.onlineGame.clockOffset)
    const seat = players.findIndex(({ _id }) => _id === userId)
    const [stats, setStats] = useState(EMPTY)
    const [isReplaced, setIsReplaced] = useState(false)
    const [isConfirming, setIsConfirming] = useState(false)
    const [isResultOpen, setIsResultOpen] = useState(false)
    const [isMuted, setIsMuted] = useMute()
    const canvas = useRef(null)
    const controller = useRef(null)

    useEffect(() => {
        if (!socket) return undefined
        controller.current = createOnlineController(canvas.current, { socket, matchId, seat, onProgress: setStats, onReplaced: () => setIsReplaced(true) })
        return () => {
            controller.current.destroy()
            controller.current = null
        }
    }, [socket, matchId, seat])
    useEffect(() => { controller.current?.mute(isMuted) }, [isMuted, socket])

    useEffect(() => {
        if (!result) return undefined
        controller.current?.stop()
        const timer = setTimeout(() => setIsResultOpen(true), RESULT_DELAY_MS)
        return () => clearTimeout(timer)
    }, [result, socket])

    useEffect(() => {
        if (!isConfirming) return undefined
        const timer = setTimeout(() => setIsConfirming(false), 4000)
        return () => clearTimeout(timer)
    }, [isConfirming])

    useTankKeys({
        isPlaying: () => !result && !isReplaced,
        press: (buttons) => controller.current?.press(buttons),
    })

    const resign = () => {
        if (isConfirming) send('game:resign', { matchId })
        setIsConfirming(!isConfirming)
    }
    const takeOver = () => {
        setIsReplaced(false)
        controller.current?.join()
    }

    const rival = players[1 - seat]
    const [title, detail] = result ? describe(result, seat) : []
    const points = result?.ratings?.[seat]
    const change = points && points.after - points.before
    const [mine, theirs] = scores ? [scores[seat], scores[1 - seat]] : [stats.mine, stats.theirs]
    const rivalLeaveEnds = leaveEnds[1 - seat]

    return (
        <main className="tank-page">
            <header className="tank-hud">
                <HealthMeter label={<><i className="tank-legend" /> Bạn</>} hp={stats.hp} maxHp={stats.maxHp} armor={stats.armor} />
                <RageMeter rage={stats.rage} fury={stats.fury} />
                <div className="tank-duel__score">
                    <strong aria-label={`Tỉ số ${mine} ${theirs}`}>{mine} – {theirs}</strong>
                    <span className={stats.seconds <= LOW_TIME_SEC && !stats.isWaiting ? 'is-low' : undefined}>{formatTime(stats.seconds)}</span>
                </div>
                <HealthMeter label={<><i className="tank-legend tank-legend--rival" /> {rival.username} · {rival.rating}</>} hp={stats.rivalHp} maxHp={stats.maxHp} armor={stats.rivalArmor} />
                <div className="tank-hud__actions">
                    <MuteButton isMuted={isMuted} onChange={setIsMuted} />
                    <Button color="error" variant={isConfirming ? 'contained' : 'text'} startIcon={<FlagRounded />} disabled={isBusy || Boolean(result)} onClick={resign}>
                        {isConfirming ? 'Bấm lần nữa' : 'Đầu hàng'}
                    </Button>
                </div>
            </header>

            <div className="tank-stage">
                <canvas ref={canvas} className="tank-canvas" role="img" aria-label="Sân đấu xe tăng" />
                {!result && !isReplaced && <>
                    {(stats.isWaiting || !isConnected) && <div className="tank-banner" role="status">Đang kết nối…</div>}
                    {!stats.isWaiting && isConnected && rivalLeaveEnds !== null && <LeaveNotice endsAt={rivalLeaveEnds} clockOffset={clockOffset} />}
                    {!stats.isWaiting && stats.countdown > 0 && <div className="tank-countdown" aria-hidden="true">{stats.countdown}</div>}
                </>}
                {!result && isReplaced && (
                    <div className="tank-overlay">
                        <div className="tank-card">
                            <h2>Trận đang mở ở tab khác</h2>
                            <Button variant="contained" onClick={takeOver}>Chơi ở đây</Button>
                        </div>
                    </div>
                )}
                {isResultOpen && result && (
                    <div className="tank-overlay">
                        <div className="tank-card" role="dialog" aria-label={title}>
                            <h2>{title}</h2>
                            {result.reason !== 'aborted' && <div className="tank-card__score">{mine} – {theirs}</div>}
                            <p>{detail}</p>
                            {points && <p><strong>{points.after}</strong> điểm ({(change > 0 && `+${change}`) || (change < 0 && `−${-change}`) || 'không đổi'})</p>}
                            <Button variant="contained" disabled={isBusy || !isConnected} onClick={() => find(game.pool)}>Đối thủ mới</Button>
                            <Button onClick={close}>Về menu</Button>
                        </div>
                    </div>
                )}
            </div>
            <Help />
        </main>
    )
}
