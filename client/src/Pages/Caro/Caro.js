import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Alert, Button, CircularProgress, IconButton } from '@mui/material'
import {
    ChevronLeftRounded, ChevronRightRounded, CloseRounded, FlagRounded, LightbulbOutlined, LooksOneOutlined, UndoRounded, VolumeOffRounded, VolumeUpRounded
} from '@mui/icons-material'
import Choice from '../../Components/Choice/Choice'
import { findGame } from '../../Components/Navbar/Static/Links'
import Finding from '../../Components/Online/Finding'
import Logger from '../../Components/Logger/Logger'
import PlayOnline from '../../Components/Online/PlayOnline'
import { useOnlineMatch } from '../../Components/Online/useOnlineMatch'
import Board from './Board'
import OnlineCaro from './OnlineCaro'
import History from './History'
import { LEVELS } from './bot'
import { createBot } from './botClient'
import { IDLE, O, SIZES, X, needOf, opponentOf, reducer, sideAt } from './game'
import { Mark, MARKS, Tool, playSound } from './parts'
import '../../assets/styles/Caro.css'

const ONLINE = { pool: 'caro:15', size: 15 }
const SETUP_KEY = 'caro_setup'
const DEFAULT_SETUP = { type: 'bot', size: 15, level: 'medium', side: X, sound: true, numbers: false }
// Bot nghĩ rất nhanh, đợi thêm để kịp thấy nước của mình vừa đánh
const BOT_MIN_MS = 350
const RESULT_DELAY_MS = 900

const readSetup = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(SETUP_KEY))
        return saved && SIZES[saved.size] && LEVELS[saved.level] ? { ...DEFAULT_SETUP, ...saved } : DEFAULT_SETUP
    } catch {
        return DEFAULT_SETUP
    }
}

function LocalCaro({ online }) {
    const user = useSelector((state) => state.auth.user)
    const [{ config, moves, result }, dispatch] = useReducer(reducer, IDLE)
    const [setup, setSetup] = useState(readSetup)
    const [viewed, setViewed] = useState(null) // số nước đang xem lại, null là theo ván
    const [wins, setWins] = useState({ [X]: 0, [O]: 0 })
    const [isHinting, setIsHinting] = useState(false)
    const [hint, setHint] = useState(null)
    const [isResultOpen, setIsResultOpen] = useState(false)
    const [isConfirming, setIsConfirming] = useState(false)
    const [log, setLog] = useState({ message: '', type: 'error' })

    const bot = useRef(null)
    const getBot = useCallback(() => (bot.current ??= createBot()), [])
    useEffect(() => () => {
        bot.current?.destroy()
        bot.current = null
    }, [])

    const change = (patch) => setSetup((current) => {
        const next = { ...current, ...patch }
        localStorage.setItem(SETUP_KEY, JSON.stringify(next))
        return next
    })

    const count = moves.length
    const turn = sideAt(count)
    const isBot = config?.type === 'bot'
    const isBotTurn = isBot && !result && turn !== config.side
    const isOnline = setup.type === 'online'
    const size = config?.size ?? (isOnline ? ONLINE.size : setup.size)
    const shownCount = viewed ?? count
    const isLive = shownCount === count
    const shownMoves = useMemo(() => (isLive ? moves : moves.slice(0, shownCount)), [isLive, moves, shownCount])

    const play = useCallback((cell) => {
        setViewed(null)
        dispatch({ type: 'play', cell, turn: count })
    }, [count])

    // --- Bot ---
    useEffect(() => {
        if (!isBotTurn) return
        let isCurrent = true
        const startedAt = performance.now()
        let timer = null
        getBot().think({ size: config.size, moves, level: config.level }).then((cell) => {
            if (!isCurrent) return
            timer = setTimeout(() => play(cell), Math.max(BOT_MIN_MS - (performance.now() - startedAt), 0))
        }, (error) => { if (isCurrent) setLog({ message: error.message, type: 'error' }) })
        return () => {
            isCurrent = false
            clearTimeout(timer)
            bot.current?.cancel()
        }
    }, [isBotTurn, config, moves, play, getBot])

    const askHint = async () => {
        setViewed(null)
        setIsHinting(true)
        try {
            const cell = await getBot().think({ size, moves, level: 'hard' })
            setHint({ moves, cell })
        } catch (error) {
            setLog({ message: error.message, type: 'error' })
        } finally {
            setIsHinting(false)
        }
    }
    // Đã đi nước khác thì gợi ý cũ không còn đúng
    const stopHint = () => {
        if (!isHinting) return
        bot.current?.cancel()
        setIsHinting(false)
    }

    // --- Âm thanh và kết quả ---
    const { sound } = setup
    const heard = useRef(0)
    useEffect(() => {
        if (count > heard.current && sound) playSound(result ? 'end' : 'place')
        heard.current = count
    }, [count, result, sound])

    useEffect(() => {
        setIsResultOpen(false)
        setIsConfirming(false)
        if (!result) return
        if (result.winner) setWins((current) => ({ ...current, [result.winner]: current[result.winner] + 1 }))
        const timer = setTimeout(() => setIsResultOpen(true), RESULT_DELAY_MS)
        return () => clearTimeout(timer)
    }, [result])

    useEffect(() => {
        if (!isConfirming) return
        const timer = setTimeout(() => setIsConfirming(false), 4000)
        return () => clearTimeout(timer)
    }, [isConfirming])

    const reset = () => {
        stopHint()
        setViewed(null)
        setHint(null)
    }
    const start = (next) => {
        reset()
        dispatch({ type: 'start', config: next })
    }
    const startFresh = () => {
        setWins({ [X]: 0, [O]: 0 })
        const { type, size: chosen, level, side } = setup
        start({ type, size: chosen, level, side })
    }
    const undoSide = isBot ? config.side : opponentOf(turn)
    const canUndo = Boolean(config) && !result && moves.some((cell, index) => sideAt(index) === undoSide)
    const undo = () => {
        reset()
        dispatch({ type: 'undo', side: undoSide })
    }
    const resign = () => {
        if (isConfirming) dispatch({ type: 'resign', side: isBot ? config.side : turn })
        setIsConfirming(!isConfirming)
    }
    const view = (next) => setViewed(next >= count ? null : Math.max(next, 0))

    const onPlay = useCallback((cell) => {
        bot.current?.cancel()
        setIsHinting(false)
        play(cell)
    }, [play])

    const me = user?.username || 'Người chơi 1'
    const nameOf = (side) => {
        if (isBot) return side === config.side ? me : `Máy · ${LEVELS[config.level].label}`
        return side === X ? me : 'Người chơi 2'
    }
    const title = result && ((!result.winner && 'Hòa') || (isBot ? (result.winner === config.side ? 'Bạn thắng!' : 'Bạn thua') : `${MARKS[result.winner]} thắng`))
    const detail = result && { line: `${needOf(size)} quân thẳng hàng`, full: 'Bàn đã kín', resign: 'do đầu hàng' }[result.reason]
    const hintCell = hint?.moves === moves && isLive && !result ? hint.cell : null

    return (
        <main className={`caro-page${config ? ' caro-page--playing' : ''}`}>
            <div className="caro-main">
                {config && (
                    <div className="caro-score">
                        {[X, O].map((side) => (
                            <div key={side} className={!result && turn === side ? 'is-turn' : undefined}>
                                <Mark side={side} />
                                <span>{nameOf(side)}</span>
                                {isBotTurn && turn === side && <CircularProgress size={14} aria-label="Đang nghĩ" />}
                                <strong>{wins[side]}</strong>
                            </div>
                        ))}
                    </div>
                )}
                <Board
                    size={size} moves={shownMoves} line={isLive ? result?.line : null} showNumbers={setup.numbers}
                    canPlay={Boolean(config) && !result && isLive && !isBotTurn} onPlay={onPlay}
                >
                    {hintCell !== null && <div className="caro-hint" style={{ '--x': hintCell % size, '--y': Math.floor(hintCell / size), '--size': size }} />}
                    {isResultOpen && result && (
                        <div className="caro-result">
                            <div role="dialog" aria-label={title}>
                                <IconButton aria-label="Đóng" onClick={() => setIsResultOpen(false)}><CloseRounded sx={{ fontSize: 24 }} /></IconButton>
                                <h2>{title}</h2>
                                <p>{detail}</p>
                                <Button variant="contained" onClick={() => start(config)}>Chơi lại</Button>
                                {isBot && <Button variant="outlined" onClick={() => { setWins({ [X]: wins[O], [O]: wins[X] }); start({ ...config, side: opponentOf(config.side) }) }}>Đổi bên</Button>}
                                <Button onClick={() => { reset(); dispatch({ type: 'leave' }) }}>Ván mới</Button>
                            </div>
                        </div>
                    )}
                </Board>
            </div>

            <section className="caro-panel">
                {config ? <>
                    <div className="caro-tools">
                        <Tool label="Đi lại" icon={UndoRounded} disabled={!canUndo} onClick={undo} />
                        <Tool label="Gợi ý" icon={LightbulbOutlined} disabled={Boolean(result) || isBotTurn || isHinting} onClick={askHint} />
                        <Tool label="Nước trước" icon={ChevronLeftRounded} disabled={shownCount === 0} onClick={() => view(shownCount - 1)} />
                        <Tool label="Nước sau" icon={ChevronRightRounded} disabled={isLive} onClick={() => view(shownCount + 1)} />
                        <Tool label="Số thứ tự nước" icon={LooksOneOutlined} aria-pressed={setup.numbers} onClick={() => change({ numbers: !setup.numbers })} />
                        <Tool label="Âm thanh" icon={sound ? VolumeUpRounded : VolumeOffRounded} aria-pressed={sound} onClick={() => change({ sound: !sound })} />
                    </div>
                    <p className="caro-status" role="status">
                        {(!isLive && `Nước ${shownCount}/${count}`) || (result && `${title} · ${detail}`) || (isBotTurn && 'Máy đang nghĩ…') || (isHinting && 'Đang tìm nước hay…') || `Lượt của ${MARKS[turn]}`}
                    </p>
                    <div className="caro-actions">
                        {result ? <>
                            <Button variant="contained" onClick={() => start(config)}>Chơi lại</Button>
                            <Button variant="outlined" onClick={() => { reset(); dispatch({ type: 'leave' }) }}>Ván mới</Button>
                        </> : (
                            <Button variant={isConfirming ? 'contained' : 'outlined'} color="error" startIcon={<FlagRounded />} onClick={resign}>
                                {isConfirming ? 'Bấm lần nữa' : 'Đầu hàng'}
                            </Button>
                        )}
                    </div>
                </> : <>
                    <Choice label="Chế độ" value={setup.type} onChange={(type) => change({ type })} options={[['bot', 'Với máy'], ['local', '2 người'], ['online', 'Trực tuyến']]} />
                    {!isOnline && <Choice label="Bàn cờ" value={setup.size} onChange={(next) => change({ size: next })} options={Object.keys(SIZES).map((key) => [Number(key), `${key} × ${key}`])} />}
                    {setup.type === 'bot' && <>
                        <Choice label="Độ khó" value={setup.level} onChange={(level) => change({ level })} options={Object.entries(LEVELS).map(([key, { label }]) => [key, label])} />
                        <Choice label="Bạn cầm quân" value={setup.side} onChange={(side) => change({ side })} options={[[X, 'X · đi trước'], [O, 'O · đi sau']]} />
                    </>}
                    <p className="caro-status">Đủ {needOf(size)} quân thẳng hàng ngang, dọc hoặc chéo là thắng.{isOnline && ' Mỗi nước 30 giây.'}</p>
                    {isOnline && online.notice && <Alert severity="info" sx={{ fontSize: 'var(--fs-base)' }}>{online.notice}</Alert>}
                    {isOnline ? <PlayOnline online={online} pool={ONLINE.pool} /> : <Button variant="contained" size="large" onClick={startFresh}>Chơi</Button>}
                    {isOnline && user && <History pool={ONLINE.pool} />}
                </>}
            </section>
            <Logger log={log} setLog={setLog} />
        </main>
    )
}

export default function Caro() {
    const online = useOnlineMatch('caro')
    return <>
        {online.stage === 'none' && <LocalCaro online={online} />}
        {online.stage === 'finding' && <Finding online={online} name="Caro 15 × 15" icon={findGame('/caro').icon} />}
        {online.stage === 'game' && <OnlineCaro key={online.game.matchId} online={online} />}
        <Logger log={online.log} setLog={online.setLog} />
    </>
}
