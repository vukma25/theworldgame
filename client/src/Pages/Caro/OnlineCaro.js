import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Avatar, Button, IconButton } from '@mui/material'
import {
    ChevronLeftRounded, ChevronRightRounded, CloseRounded, FlagRounded, HandshakeOutlined, LooksOneOutlined, VolumeOffRounded, VolumeUpRounded
} from '@mui/icons-material'
import AvatarFrame from '../../Components/AvatarFrame/AvatarFrame'
import stringAvatar from '../../lib/avatar'
import Board from './Board'
import { findLine, sideAt, stonesOf } from './game'
import { Mark, MARKS, Tool, playSound } from './parts'
import { useSecondsSince } from '../../Components/Online/useSecondsSince'
import '../../assets/styles/Caro.css'

const RESULT_DELAY_MS = 900
const LOW_TIME_SEC = 10

/** Tách riêng để mỗi nhịp đồng hồ chỉ vẽ lại con số này. */
function TurnClock({ endsAt, clockOffset }) {
    const left = Math.max(Math.ceil(-useSecondsSince(endsAt, clockOffset)), 0)
    return <strong className={left <= LOW_TIME_SEC ? 'is-low' : undefined} role="timer" aria-label={`Còn ${left} giây`}>{left}</strong>
}

const describe = ({ winner, reason }, mySeat) => {
    if (reason === 'aborted') return ['Trận bị hủy', 'Trận kết thúc khi hai bên chưa đi đủ nước đầu, nên không tính điểm.']
    if (winner === null) return ['Hòa', reason === 'agreed' ? 'hai bên đồng ý' : 'Bàn đã kín']
    const isMine = winner === mySeat
    const how = {
        line: '5 in a row',
        resign: isMine ? 'Đối thủ đầu hàng' : 'Bạn đã đầu hàng',
        timeout: isMine ? 'Đối thủ hết giờ' : 'Bạn hết giờ'
    }
    return [isMine ? 'Bạn thắng!' : 'Bạn thua', how[reason]]
}

/** Bàn caro online. Server giữ luật và đồng hồ, ở đây chỉ hiện ván và gửi nước đi. */
export default function OnlineCaro({ online }) {
    const { game, send, isBusy, isConnected, find, close: onClose } = online
    const onNext = () => find(game.pool)
    const userId = useSelector((state) => state.auth.user?._id)
    const clockOffset = useSelector((state) => state.onlineGame.clockOffset)
    const [draft, setDraft] = useState(null) // nước vừa đánh, server chưa kịp trả lời
    const [viewed, setViewed] = useState(null)
    const [showNumbers, setShowNumbers] = useState(false)
    const [hasSound, setHasSound] = useState(true)
    const [isConfirming, setIsConfirming] = useState(false)
    const [isResultOpen, setIsResultOpen] = useState(false)

    const { matchId, players, result, drawOffer } = game
    const size = Number(game.pool.split(':')[1])
    const mySeat = players.findIndex(({ _id }) => _id === userId)
    const pending = draft && !result && draft.turn === game.moves.length ? draft.cell : null
    const moves = useMemo(() => (pending === null ? game.moves : [...game.moves, pending]), [game.moves, pending])
    const count = moves.length
    const shownCount = viewed ?? count
    const isLive = shownCount >= count
    const shownMoves = useMemo(() => (isLive ? moves : moves.slice(0, shownCount)), [isLive, moves, shownCount])
    const line = useMemo(
        () => (result?.reason === 'line' ? findLine(stonesOf(moves, size), size, moves[moves.length - 1]) : null), [result, moves, size]
    )
    const isMyTurn = !result && count % 2 === mySeat
    const myPoints = result?.ratings?.[mySeat]

    const onPlay = useCallback(async (cell) => {
        const turn = game.moves.length
        setViewed(null)
        setDraft({ turn, cell })
        if (!await send('game:play', { matchId, move: cell, turn })) {
            setDraft(null)
            // Có thể nước đã tới nơi mà mất câu trả lời, nên hỏi lại cho chắc
            send('game:sync', { matchId })
        }
    }, [game.moves.length, matchId, send])

    const heard = useRef({ count, isOver: Boolean(result) })
    useEffect(() => {
        if (hasSound && result && !heard.current.isOver) playSound('end')
        else if (hasSound && count > heard.current.count) playSound('place')
        heard.current = { count, isOver: Boolean(result) }
    }, [count, result, hasSound])

    useEffect(() => {
        setIsResultOpen(false)
        if (!result) return
        const timer = setTimeout(() => setIsResultOpen(true), RESULT_DELAY_MS)
        return () => clearTimeout(timer)
    }, [result])

    useEffect(() => {
        if (!isConfirming) return
        const timer = setTimeout(() => setIsConfirming(false), 4000)
        return () => clearTimeout(timer)
    }, [isConfirming])

    const resign = () => {
        if (isConfirming) send('game:resign', { matchId })
        setIsConfirming(!isConfirming)
    }
    const view = (next) => setViewed(next >= count ? null : Math.max(next, 0))

    const [title, detail] = result ? describe(result, mySeat) : []
    const change = myPoints && myPoints.after - myPoints.before
    const isAsked = drawOffer === 1 - mySeat
    const status = (!isConnected && 'Đang kết nối lại…') || (!isLive && `Nước ${shownCount}/${count}`) || (result && `${title} · ${detail}`)
        || (drawOffer === mySeat && 'Bạn đã xin hòa') || (isMyTurn ? `Lượt của bạn · bạn cầm ${MARKS[mySeat + 1]}` : 'Lượt đối thủ')

    return (
        <main className="caro-page caro-page--playing">
            <div className="caro-main">
                <div className="caro-score">
                    {players.map((player, seat) => (
                        <div key={player._id ?? seat} className={!result && count % 2 === seat ? 'is-turn' : undefined}>
                            <Mark side={sideAt(seat)} />
                            <AvatarFrame frame={player.frame}><Avatar {...stringAvatar(player.username || '?', { width: 28, height: 28, fontSize: 'var(--fs-sm)' })} src={player.avatar || undefined} alt="" /></AvatarFrame>
                            <span>{player.username}<small>{result?.ratings?.[seat].after ?? player.rating}</small></span>
                            {!result && count % 2 === seat && pending === null && <TurnClock endsAt={game.turnEndsAt} clockOffset={clockOffset} />}
                        </div>
                    ))}
                </div>
                <Board
                    size={size} moves={shownMoves} line={isLive ? line : null} showNumbers={showNumbers}
                    canPlay={isMyTurn && isLive && isConnected && pending === null} onPlay={onPlay}
                >
                    {isResultOpen && result && (
                        <div className="caro-result">
                            <div role="dialog" aria-label={title}>
                                <IconButton aria-label="Đóng" onClick={() => setIsResultOpen(false)}><CloseRounded sx={{ fontSize: 24 }} /></IconButton>
                                <h2>{title}</h2>
                                <p>{detail}</p>
                                {myPoints && <p className="caro-points"><strong>{myPoints.after}</strong> điểm ({(change > 0 && `+${change}`) || (change < 0 && `−${-change}`) || 'không đổi'})</p>}
                                <Button variant="contained" disabled={isBusy || !isConnected} onClick={onNext}>Đối thủ mới</Button>
                                <Button onClick={onClose}>Về menu</Button>
                            </div>
                        </div>
                    )}
                </Board>
            </div>

            <section className="caro-panel">
                <div className="caro-tools">
                    <Tool label="Nước trước" icon={ChevronLeftRounded} disabled={shownCount === 0} onClick={() => view(shownCount - 1)} />
                    <Tool label="Nước sau" icon={ChevronRightRounded} disabled={isLive} onClick={() => view(shownCount + 1)} />
                    <Tool label="Số thứ tự nước" icon={LooksOneOutlined} aria-pressed={showNumbers} onClick={() => setShowNumbers(!showNumbers)} />
                    <Tool label="Âm thanh" icon={hasSound ? VolumeUpRounded : VolumeOffRounded} aria-pressed={hasSound} onClick={() => setHasSound(!hasSound)} />
                </div>
                <p className="caro-status" role="status">{status}</p>
                {isAsked && (
                    <div className="caro-offer" role="alert">
                        <span>Đối thủ xin hòa</span>
                        <Button variant="contained" disabled={isBusy} onClick={() => send('game:draw', { matchId })}>Đồng ý</Button>
                        <Button disabled={isBusy} onClick={() => send('game:decline', { matchId })}>Từ chối</Button>
                    </div>
                )}
                <div className="caro-actions">
                    {result ? <>
                        <Button variant="contained" disabled={isBusy || !isConnected} onClick={onNext}>Đối thủ mới</Button>
                        <Button variant="outlined" onClick={onClose}>Về menu</Button>
                    </> : <>
                        <Button variant="outlined" startIcon={<HandshakeOutlined />} disabled={isBusy || count < 2 || drawOffer !== null} onClick={() => send('game:draw', { matchId })}>Xin hòa</Button>
                        <Button variant={isConfirming ? 'contained' : 'outlined'} color="error" startIcon={<FlagRounded />} disabled={isBusy} onClick={resign}>
                            {isConfirming ? 'Bấm lần nữa' : 'Đầu hàng'}
                        </Button>
                    </>}
                </div>
            </section>
        </main>
    )
}
