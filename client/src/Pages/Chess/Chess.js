import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Button, IconButton } from '@mui/material'
import { CloseRounded } from '@mui/icons-material'
import { findGame } from '../../Components/Navbar/Static/Links'
import Finding from '../../Components/Online/Finding'
import Logger from '../../Components/Logger/Logger'
import { useOnlineMatch } from '../../Components/Online/useOnlineMatch'
import Board from './Board'
import GamePanel from './GamePanel'
import OnlineStatus from './OnlineStatus'
import PlayerBar from './PlayerBar'
import SettingsDialog from './SettingsDialog'
import SetupPanel, { POOLS } from './SetupPanel'
import images from './pieceImages'
import { avatarOf, botSearch, pickMove } from './bots'
import { SearchCancelled, createEngine } from './engine'
import { applyPremoves, countMaterial, isLastRank, premoveTargets, readPlacement, toScreen } from './position'
import { REASON_TEXT, COLORS, START_FEN, opponentOf, readResult, remainingOf } from './rules'
import { useSettings } from './settings'
import { playMove } from './sounds'
import useAnalysis, { evaluate } from './useAnalysis'
import useMatch from './useMatch'
import useOnlineChess from './useOnlineChess'
import '../../assets/styles/Chess.css'

const NONE = []
// Bot yếu nghĩ xong trong vài mili giây, đợi thêm để người chơi kịp thấy nước của mình
const BOT_MIN_MS = 450
const PREMOVE_DELAY_MS = 80
const ROTATE_DELAY_MS = 350
const RESULT_DELAY_MS = 700
const SIDE_NAMES = { w: 'Trắng', b: 'Đen' }

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Bàn cờ xoay theo `value` nhưng trễ một chút, để thấy quân đi xong đã. */
const useDelayed = (value, ms) => {
    const [delayed, setDelayed] = useState(value)
    useEffect(() => {
        const timer = setTimeout(() => setDelayed(value), ms)
        return () => clearTimeout(timer)
    }, [value, ms])
    return delayed
}

const describe = ({ winner, reason }, config) => {
    if (reason === 'aborted') return { title: 'Trận bị hủy', detail: 'Trận kết thúc khi hai bên chưa đi đủ nước đầu, nên không tính điểm.' }
    const title = (!winner && 'Hòa') || (config.type === 'local' && `${SIDE_NAMES[winner]} thắng`) || (winner === config.side ? 'Bạn thắng!' : 'Bạn thua')
    return { title, detail: REASON_TEXT[reason] ?? reason }
}

function EvalBar({ value }) {
    const { cp, mate } = value ?? { cp: 0, mate: null }
    const share = mate !== null ? (mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.004 * cp))
    const label = (!value && '…') || (mate !== null ? (Number.isInteger(mate) ? `M${Math.abs(mate) || ''}` : 'Chiếu hết') : `${cp > 0 ? '+' : ''}${(cp / 100).toFixed(1)}`)
    return (
        <div className="chess-eval" role="img" aria-label={`Đánh giá cho bên Trắng: ${label}`}>
            <div style={{ transform: `scaleX(${share / 100})` }} />
            <span data-side={share >= 50 ? 'w' : 'b'}>{label}</span>
        </div>
    )
}

/** Bàn cờ cùng mọi thao tác quanh nó. `match` là ván trên máy này (useMatch) hoặc ván online (useOnlineChess). */
function ChessTable({ match, online }) {
    const user = useSelector((state) => state.auth.user)
    const clockOffset = useSelector((state) => state.onlineGame.clockOffset)
    const { id, config, plies, result, clock, move, movesFrom, undo, end } = match
    const [settings, changeSettings] = useSettings()
    const [viewed, setViewed] = useState(null) // nước đang xem lại, null là theo ván
    const [premoves, setPremoves] = useState(NONE)
    const [promotion, setPromotion] = useState(null)
    const [isFlipped, setIsFlipped] = useState(false)
    const [previewSide, setPreviewSide] = useState('w')
    const [hint, setHint] = useState(null) // { index, shape }
    const [isHinting, setIsHinting] = useState(false)
    const [isDrawing, setIsDrawing] = useState(false)
    const [isAnalysing, setIsAnalysing] = useState(false)
    const [isSettingsOpen, setIsSettingsOpen] = useState(false)
    const [isResultOpen, setIsResultOpen] = useState(false)
    const [engineRetry, setEngineRetry] = useState(0)
    const [engineError, setEngineError] = useState(false)
    const [log, setLog] = useState({ message: '', type: 'error' })

    const engine = useRef(null)
    const getEngine = useCallback(() => {
        if (engine.current?.hasFailed()) {
            engine.current.destroy()
            engine.current = null
        }
        engine.current ??= createEngine()
        return engine.current
    }, [])
    useEffect(() => () => {
        engine.current?.destroy()
        engine.current = null
    }, [])
    const onEngineError = useCallback((error) => setLog({ message: error.message, type: 'error' }), [])

    const isBot = config?.type === 'bot'
    const isOnline = config?.type === 'online'
    const isReview = config?.type === 'review'
    const hasRival = isBot || isOnline
    const last = plies.length - 1
    const index = viewed === null ? last : Math.min(viewed, last)
    const isLive = index === last
    const fen = index < 0 ? START_FEN : plies[index].fen
    const turn = plies.length % 2 ? 'b' : 'w'
    const isRivalTurn = hasRival && !result && turn !== config.side
    const isBotTurn = isBot && isRivalTurn
    const isPremoving = hasRival && !result && (isRivalTurn || premoves.length > 0)

    // --- Thế cờ cần vẽ ---
    const real = useMemo(() => readPlacement(fen), [fen])
    const placement = useMemo(() => {
        if (!isLive) return real
        const next = applyPremoves(real, premoves)
        if (!promotion) return next
        const { [promotion.from]: pawn, ...rest } = next
        return { ...rest, [promotion.to]: pawn }
    }, [real, premoves, promotion, isLive])

    const canMove = config && !result && isLive && !promotion
    const movable = canMove ? (hasRival ? config.side : turn) : null
    const targetsOf = useCallback(
        (square) => (isPremoving ? premoveTargets(placement, square, fen.split(' ')[2]) : movesFrom(square)),
        [isPremoving, placement, fen, movesFrom]
    )

    // --- Đi quân ---
    const { sound } = settings
    const play = useCallback((wanted) => {
        const ply = move(wanted)
        if (!ply) return false
        setViewed(null)
        setHint(null)
        if (sound) playMove(ply)
        return true
    }, [move, sound])

    const onMove = useCallback((from, to) => {
        if (isPremoving) {
            setPremoves((current) => [...current, { from, to }])
            return true
        }
        if (placement[from]?.[1] === 'p' && isLastRank(to)) {
            setPromotion({ from, to, color: placement[from][0] })
            return true
        }
        return play({ from, to })
    }, [isPremoving, placement, play])

    const cancelPremoves = useCallback(() => setPremoves(NONE), [])

    // --- Bot ---
    useEffect(() => {
        if (!isBotTurn) return
        let isCurrent = true
        const startedAt = performance.now()
        const { elo } = config.bot
        setEngineError(false)
        getEngine().search({ moves: plies.map(({ uci }) => uci), ...botSearch(elo, clock && remainingOf(clock, turn)) })
            .then(async (found) => {
                const rest = BOT_MIN_MS - (performance.now() - startedAt)
                if (rest > 0 && !(clock && remainingOf(clock, turn) < 10_000)) await wait(rest)
                const best = isCurrent && pickMove(found, elo)
                if (best) play({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] })
            })
            .catch((error) => {
                if (!isCurrent || error instanceof SearchCancelled) return
                setEngineError(true)
                onEngineError(error)
            })
        return () => {
            isCurrent = false
            engine.current?.cancel()
        }
        // Chỉ hỏi lại khi sang nước mới; đổi cài đặt hay đồng hồ không được làm bot nghĩ lại từ đầu
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, isBotTurn, plies.length, engineRetry])

    useEffect(() => {
        if (!premoves.length) return
        if (result) {
            setPremoves(NONE)
            return
        }
        if (isRivalTurn) return
        const timer = setTimeout(() => {
            const [first, ...rest] = premoves
            setPremoves(play(first) && rest.length ? rest : NONE)
        }, PREMOVE_DELAY_MS)
        return () => clearTimeout(timer)
    }, [premoves, isRivalTurn, result, play])

    // --- Đối thủ online vừa đi ---
    const heard = useRef(plies.length)
    useEffect(() => {
        if (isOnline && plies.length > heard.current && plies.at(-1).color !== config.side && sound) playMove(plies.at(-1))
        heard.current = plies.length
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [plies])

    // --- Kết thúc ván ---
    useEffect(() => {
        setIsResultOpen(false)
        if (!result) return
        setPromotion(null)
        if (isReview) return
        const timer = setTimeout(() => setIsResultOpen(true), RESULT_DELAY_MS)
        return () => clearTimeout(timer)
    }, [result, isReview])

    const clearBoard = () => {
        setViewed(null)
        setPremoves(NONE)
        setPromotion(null)
        setHint(null)
        setIsAnalysing(false)
    }
    const start = (next) => {
        // Online thì không chọn lại được đối thủ, chỉ tìm người mới cùng thể loại
        if (isOnline) return online.find(online.game.pool)
        clearBoard()
        setIsFlipped(false)
        match.start(next)
    }
    const newGame = () => {
        if (isOnline) return online.close()
        clearBoard()
        setIsFlipped(false)
        match.leave()
    }
    const openReview = ({ seat, winner, reason, moves, opponent: rival }) => {
        const side = COLORS[seat]
        clearBoard()
        setIsFlipped(false)
        match.review({
            side, players: { [side]: { name: user.username, avatar: user.avatar, frame: user.frame }, [opponentOf(side)]: { name: rival.username || 'Người chơi', avatar: rival.avatar, frame: rival.frame } }
        }, moves, readResult({ winner, reason }))
    }
    const undoSide = isBot ? config.side : opponentOf(turn)
    const canUndo = !result && plies.some(({ color }) => color === undoSide)
    const takeBack = () => {
        clearBoard()
        undo(undoSide)
    }

    // --- Gợi ý và phân tích ---
    const askHint = async () => {
        setIsHinting(true)
        setViewed(null)
        try {
            const { shape } = await evaluate(getEngine(), plies.map(({ uci }) => uci))
            if (shape) setHint({ index: last, matchId: id, shape })
        } catch (error) {
            if (!(error instanceof SearchCancelled)) onEngineError(error)
        } finally {
            setIsHinting(false)
        }
    }
    const isFinalPosition = Boolean(result) && index === last && ['checkmate', 'stalemate'].includes(result.reason)
    const analysis = useAnalysis({
        isActive: isAnalysing && !isFinalPosition, matchId: id, moves: useMemo(() => plies.slice(0, index + 1).map(({ uci }) => uci), [plies, index]), getEngine, onError: onEngineError
    })
    const evaluation = isFinalPosition ? { cp: 0, mate: result.winner ? (result.winner === 'w' ? 0.5 : -0.5) : null } : analysis
    const hintShape = analysis?.shape ?? (hint && hint.matchId === id && hint.index === index ? hint.shape : null)
    const hints = useMemo(() => (hintShape ? [hintShape] : NONE), [hintShape])

    const copyPgn = async () => {
        try {
            await navigator.clipboard.writeText(match.pgn({ w: players.w.name, b: players.b.name }))
            setLog({ message: 'PGN copied', type: 'success' })
        } catch {
            setLog({ message: 'Trình duyệt không cho sao chép', type: 'error' })
        }
    }

    // --- Phím tắt ---
    const view = useCallback((next) => setViewed(next >= last ? null : Math.max(next, -1)), [last])
    useEffect(() => {
        if (!config) return
        const onKeyDown = (event) => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, [role="dialog"]')) return
            const actions = {
                ArrowLeft: () => view(index - 1),
                ArrowRight: () => view(index + 1),
                ArrowUp: () => view(-1),
                ArrowDown: () => view(last),
                Escape: () => { setPremoves(NONE); setPromotion(null) },
                KeyF: () => setIsFlipped((current) => !current)
            }
            if (!actions[event.code]) return
            event.preventDefault()
            actions[event.code]()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [config, index, last, view])

    // --- Hiển thị ---
    const rotatedSide = useDelayed(turn, ROTATE_DELAY_MS)
    const baseSide = (!config && previewSide) || (config.type === 'local' && settings.autoRotate && !result ? rotatedSide : config.side)
    const orientation = isFlipped ? opponentOf(baseSide) : baseSide
    const lastMove = index >= 0 ? plies[index] : null
    const checkSquare = lastMove?.isCheck ? Object.keys(real).find((square) => real[square] === `${opponentOf(lastMove.color)}k`) : null

    const me = { name: user?.username || 'Người chơi 1', avatar: user?.avatar, frame: user?.frame }
    const opponent = isBot ? { name: config.bot.name, elo: config.bot.elo, avatar: avatarOf(config.bot.name) } : { name: 'Người chơi 2' }
    const mySide = config?.side ?? 'w'
    const players = config?.players ?? { [mySide]: me, [opponentOf(mySide)]: opponent }
    const { taken, balance } = useMemo(() => countMaterial(plies.slice(0, index + 1), real), [plies, index, real])
    const bar = (color) => (
        <PlayerBar
            player={players[color]} color={color} taken={taken[color]} lead={color === 'w' ? balance : -balance}
            clock={clock} isThinking={isBotTurn && color === turn && !engineError}
        />
    )
    const outcome = result && describe(result, config)
    const mySeat = COLORS.indexOf(mySide)
    const points = isOnline && online.game.result?.ratings?.[mySeat]
    const change = points && points.after - points.before

    return (
        <main className={`chess-page${config ? ' chess-page--playing' : ''}`}>
            <div className="chess-main">
                {config && bar(opponentOf(orientation))}
                <Board
                    placement={placement} positionKey={`${id}:${index}`} orientation={orientation} movable={movable} targetsOf={targetsOf} onMove={onMove}
                    lastMove={lastMove} checkSquare={checkSquare} premoves={isLive ? premoves : NONE} onCancelPremoves={cancelPremoves}
                    settings={settings} hints={hints} isDrawing={isDrawing}
                >
                    {promotion && (
                        <div className="chess-promotion" onPointerDown={() => setPromotion(null)}>
                            <div
                                role="group" aria-label="Phong cấp thành" data-bottom={toScreen(promotion.to, orientation)[1] === 7 || undefined}
                                style={{ left: `${toScreen(promotion.to, orientation)[0] * 12.5}%` }} onPointerDown={(event) => event.stopPropagation()}
                            >
                                {[['q', 'Hậu'], ['n', 'Mã'], ['r', 'Xe'], ['b', 'Tượng']].map(([type, name]) => (
                                    <button key={type} type="button" aria-label={name} onClick={() => { setPromotion(null); play({ from: promotion.from, to: promotion.to, promotion: type }) }}>
                                        <img src={images[promotion.color + type]} alt="" draggable={false} />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    {isResultOpen && outcome && (
                        <div className="chess-result">
                            <div role="dialog" aria-label={outcome.title}>
                                <IconButton aria-label="Đóng" onClick={() => setIsResultOpen(false)}><CloseRounded sx={{ fontSize: 24 }} /></IconButton>
                                <h2>{outcome.title}</h2>
                                <p>{outcome.detail}</p>
                                {points && <p className="chess-points"><strong>{points.after}</strong> điểm ({(change > 0 && `+${change}`) || (change < 0 && `−${-change}`) || 'không đổi'})</p>}
                                <Button variant="contained" disabled={isOnline && (online.isBusy || !online.isConnected)} onClick={() => start(config)}>{isOnline ? 'Đối thủ mới' : 'Đấu lại'}</Button>
                                <Button variant="outlined" onClick={() => { setIsResultOpen(false); setIsAnalysing(true) }}>Phân tích ván này</Button>
                                <Button onClick={newGame}>{isOnline ? 'Về menu' : 'Ván mới'}</Button>
                            </div>
                        </div>
                    )}
                    {engineError && isBotTurn && (
                        <div className="chess-result">
                            <div role="alert">
                                <h2>Không khởi động được máy chơi cờ</h2>
                                <p>Hãy kiểm tra kết nối mạng rồi thử lại.</p>
                                <Button variant="contained" onClick={() => setEngineRetry((count) => count + 1)}>Thử lại</Button>
                            </div>
                        </div>
                    )}
                </Board>
                {isAnalysing && <EvalBar value={evaluation} />}
                {config && bar(orientation)}
            </div>

            {config ? (
                <GamePanel
                    plies={plies} index={index} onView={view} result={result} type={config.type}
                    status={isOnline && !result && <OnlineStatus online={online} clockOffset={clockOffset} seat={mySeat} isMyTurn={!isRivalTurn} />}
                    canOfferDraw={isOnline && !online.isBusy && plies.length >= 2 && online.game.drawOffer === null}
                    canUndo={canUndo} onUndo={takeBack} onHint={askHint} isHinting={isHinting || isBotTurn}
                    onFlip={() => setIsFlipped((current) => !current)} isDrawing={isDrawing} onDrawing={() => setIsDrawing((current) => !current)}
                    onSettings={() => setIsSettingsOpen(true)}
                    onResign={() => end({ winner: opponentOf(hasRival ? config.side : turn), reason: 'resignation' })}
                    onDraw={() => end({ winner: null, reason: 'agreement' })}
                    isAnalysing={isAnalysing} onAnalyse={() => { setIsResultOpen(false); setIsAnalysing((current) => !current) }}
                    onRematch={() => start(config)} onNewGame={newGame} onCopy={copyPgn}
                />
            ) : <SetupPanel onPlay={start} onBotTab={getEngine} onSideChange={setPreviewSide} online={online} onReview={openReview} />}

            <SettingsDialog open={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} settings={settings} onChange={changeSettings} />
            <Logger log={log} setLog={setLog} />
        </main>
    )
}

const LocalChess = ({ online }) => <ChessTable match={useMatch()} online={online} />
const OnlineChess = ({ online }) => <ChessTable match={useOnlineChess(online)} online={online} />

export default function Chess() {
    const online = useOnlineMatch('chess')
    return <>
        {online.stage === 'none' && <LocalChess online={online} />}
        {online.stage === 'finding' && <Finding online={online} name={POOLS[online.match.pool]?.name} icon={findGame('/chess').icon} />}
        {online.stage === 'game' && <OnlineChess key={online.game.matchId} online={online} />}
        <Logger log={online.log} setLog={online.setLog} />
    </>
}
