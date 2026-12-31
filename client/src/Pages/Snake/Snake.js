import { useCallback, useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Button, Drawer, IconButton } from '@mui/material'
import { PauseRounded, PlayArrowRounded, ReplayRounded, TuneRounded } from '@mui/icons-material'
import Logger from '../../Components/Logger/Logger'
import RankedNote from '../../Components/RankedNote/RankedNote'
import { errorMessage } from '../../features/auth/authApi'
import { createController } from './controller'
import { DOWN, LEFT, MAPS, MAP_SIZE, MODES, RIGHT, SIZES, SPEEDS, UP, isRankable } from './engine'
import { fetchBest, readLocalBest, requestRun, saveLocalBest, submitRun } from './ranked'
import SettingsPanel, { modeName } from './SettingsPanel'
import TouchPad from './TouchPad'
import '../../assets/styles/Snake.css'

const KEYS = {
    ArrowUp: UP, KeyW: UP,
    ArrowRight: RIGHT, KeyD: RIGHT,
    ArrowDown: DOWN, KeyS: DOWN,
    ArrowLeft: LEFT, KeyA: LEFT
}
const CONFIG_KEY = 'snake_config'
const DEFAULT_CONFIG = { mode: 'free', size: MAP_SIZE, speed: 'normal' }
const SWIPE_PX = 20
// Vừa thua xong tay thường vẫn đang bấm, đợi một chút mới nhận phím chơi lại
const RESTART_GUARD_MS = 500

const readConfig = () => {
    try {
        const { mode, size, speed } = JSON.parse(localStorage.getItem(CONFIG_KEY))
        const isValid = MODES.includes(mode) && Object.values(SIZES).includes(size) && Object.hasOwn(SPEEDS, speed) && (!(mode in MAPS) || size === MAP_SIZE)
        return isValid ? { mode, size, speed } : DEFAULT_CONFIG
    } catch {
        return DEFAULT_CONFIG
    }
}
const randomSeed = () => Math.floor(Math.random() * 2 ** 31)

const useTouch = () => {
    const [isTouch, setIsTouch] = useState(() => window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0)
    // Máy tính có màn hình cảm ứng: chỉ hiện bảng điều hướng khi thật sự chạm
    const [isMouse, setIsMouse] = useState(() => window.matchMedia('(pointer: fine)').matches)
    useEffect(() => {
        const onPointer = ({ pointerType }) => {
            if (pointerType !== 'touch') return
            setIsTouch(true)
            setIsMouse(false)
        }
        window.addEventListener('pointerdown', onPointer)
        return () => window.removeEventListener('pointerdown', onPointer)
    }, [])
    return isTouch && !isMouse
}

export default function Snake() {
    const userId = useSelector((state) => state.auth.user?._id)
    const [config, setConfig] = useState(readConfig)
    const [phase, setPhase] = useState('ready') // ready | starting | playing | paused | over
    const [stats, setStats] = useState({ score: 0, length: 3 })
    const [run, setRun] = useState(null) // ván vừa xong: { score, reason, isRecord, submit, result }
    const [best, setBest] = useState(0)
    const [isSettingsOpen, setIsSettingsOpen] = useState(false)
    const [log, setLog] = useState({ message: '', type: 'error' })
    const isTouch = useTouch()

    const canvas = useRef(null)
    const controller = useRef(null)
    const live = useRef({})
    const isRanked = Boolean(userId) && isRankable(config)
    const isBusy = phase === 'starting' || phase === 'playing' || phase === 'paused'
    // Vòng lặp game gọi lại từ ngoài React nên phải đọc giá trị mới nhất qua đây
    Object.assign(live.current, { config, phase, best, isSettingsOpen })

    const notify = useCallback((message) => setLog({ message, type: 'error' }), [])

    const finish = useCallback(async (ended) => {
        const { config: played, best: previous, gameId } = live.current
        live.current.gameId = null
        live.current.endedAt = Date.now()
        setPhase('over')
        setRun({ ...ended, isRecord: !gameId && ended.score > previous, submit: gameId ? 'sending' : null, result: null })
        if (!gameId) {
            saveLocalBest(played, ended.score)
            setBest((current) => Math.max(current, ended.score))
            return
        }
        try {
            const result = await submitRun(gameId, ended)
            setRun((current) => (current?.turns === ended.turns ? { ...current, submit: null, result } : current))
            if (live.current.config === played) setBest(result.best?.score ?? 0)
        } catch (error) {
            setRun((current) => (current?.turns === ended.turns ? { ...current, submit: 'failed' } : current))
            notify(errorMessage(error))
        }
    }, [notify])

    useEffect(() => {
        const state = live.current
        state.isMounted = true
        controller.current = createController(canvas.current, { onProgress: setStats, onOver: finish })
        return () => {
            state.isMounted = false
            controller.current.destroy()
        }
    }, [finish])

    /** Về bàn chờ, bỏ ván đang chơi nếu có. */
    const toReady = useCallback(() => {
        live.current.gameId = null
        controller.current.reset(live.current.config, randomSeed())
        setRun(null)
        setPhase('ready')
    }, [])

    useEffect(() => {
        localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
        toReady()
    }, [config, toReady])

    useEffect(() => {
        if (!isRanked) {
            setBest(readLocalBest(config))
            return
        }
        let active = true
        setBest(0)
        fetchBest(config.mode).then((score) => { if (active) setBest(score) }, () => { /* chỉ để hiển thị */ })
        return () => { active = false }
    }, [config, isRanked])

    const start = useCallback(async (direction = null) => {
        setPhase('starting')
        setRun(null)
        live.current.gameId = null
        let seed = randomSeed()
        if (isRanked) {
            try {
                const ranked = await requestRun(config.mode)
                live.current.gameId = ranked.gameId
                seed = ranked.seed
            } catch (error) {
                notify(`${errorMessage(error)} Ván này không được ghi nhận.`)
            }
        }
        if (!live.current.isMounted) return
        controller.current.start(config, seed)
        if (direction !== null) controller.current.turn(direction)
        setPhase('playing')
    }, [config, isRanked, notify])

    const pause = useCallback(() => {
        if (live.current.phase !== 'playing') return
        controller.current.pause()
        setPhase('paused')
    }, [])

    const resume = useCallback(() => {
        controller.current.resume()
        setPhase('playing')
    }, [])

    /** Rẽ hướng; đang ở bàn chờ thì bắt đầu luôn theo hướng đó. */
    const turn = useCallback((direction) => {
        const current = live.current
        if (current.phase === 'playing') controller.current.turn(direction)
        else if (current.phase === 'ready' && !current.isSettingsOpen) start(direction)
    }, [start])

    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.ctrlKey || event.metaKey || event.altKey || live.current.isSettingsOpen) return
            const direction = KEYS[event.code]
            if (direction !== undefined) {
                event.preventDefault()
                if (!event.repeat) turn(direction)
                return
            }
            if (event.code !== 'Space' && event.code !== 'Enter') return
            // Đang chọn một nút bằng bàn phím thì để nút đó tự xử lý
            if (event.target.closest?.('button, a, input, [role="button"]')) return
            event.preventDefault()
            if (event.repeat) return
            const { phase: current, endedAt } = live.current
            if (current === 'playing' && event.code === 'Space') pause()
            else if (current === 'paused') resume()
            else if (current === 'ready' || (current === 'over' && Date.now() - endedAt > RESTART_GUARD_MS)) start()
        }
        const onHide = () => { if (document.hidden) pause() }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('blur', pause)
        document.addEventListener('visibilitychange', onHide)
        return () => {
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('blur', pause)
            document.removeEventListener('visibilitychange', onHide)
        }
    }, [turn, start, pause, resume])

    // Vuốt trên bàn: rẽ ngay khi đủ xa chứ không đợi nhấc tay, và vuốt tiếp được nhiều hướng trong một lần chạm
    const swipe = useRef(null)
    const onSwipeStart = (event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        swipe.current = { x: event.clientX, y: event.clientY }
    }
    const onSwipeMove = ({ clientX, clientY }) => {
        if (!swipe.current) return
        const [dx, dy] = [clientX - swipe.current.x, clientY - swipe.current.y]
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return
        swipe.current = { x: clientX, y: clientY }
        if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? RIGHT : LEFT)
        else turn(dy > 0 ? DOWN : UP)
    }
    const onSwipeEnd = () => { swipe.current = null }

    const openSettings = () => {
        pause()
        setIsSettingsOpen(true)
    }

    const settings = <SettingsPanel config={config} onChange={setConfig} disabled={isBusy} />
    const isRecord = run?.result ? run.result.isRecord && run.result.status === 'win' : run?.isRecord

    return (
        <main className={`snake-page${isTouch ? ' snake-page--touch' : ''}`}>
            <section className="snake-play">
                <header className="snake-hud">
                    <div className="snake-hud__stat"><span>Điểm</span><strong>{stats.score}</strong></div>
                    <div className="snake-hud__stat"><span>Cao nhất</span><strong>{Math.max(best, stats.score)}</strong></div>
                    <div className="snake-hud__stat"><span>Độ dài</span><strong>{stats.length}</strong></div>
                    <div className="snake-hud__actions">
                        <IconButton
                            aria-label={phase === 'paused' ? 'Chơi tiếp' : 'Tạm dừng'} disabled={phase !== 'playing' && phase !== 'paused'}
                            onClick={phase === 'paused' ? resume : pause}
                        >
                            {phase === 'paused' ? <PlayArrowRounded sx={{ fontSize: 28 }} /> : <PauseRounded sx={{ fontSize: 28 }} />}
                        </IconButton>
                        <IconButton className="snake-hud__settings" aria-label="Cài đặt" onClick={openSettings}><TuneRounded sx={{ fontSize: 26 }} /></IconButton>
                    </div>
                </header>

                <div className="snake-stage">
                    <canvas
                        ref={canvas} className="snake-canvas" role="img" aria-label="Bàn chơi rắn săn mồi"
                        onPointerDown={onSwipeStart} onPointerMove={onSwipeMove} onPointerUp={onSwipeEnd} onPointerCancel={onSwipeEnd}
                    />
                    {(phase === 'ready' || phase === 'paused' || phase === 'over') && (
                        <div className="snake-overlay">
                            <div className="snake-card">
                                {phase === 'ready' && <>
                                    <h2>Rắn săn mồi</h2>
                                    <p>{modeName(config.mode)} · {isTouch ? 'Vuốt trên bàn hoặc dùng bảng điều hướng' : 'Dùng phím mũi tên hoặc WASD'}</p>
                                    <Button variant="contained" startIcon={<PlayArrowRounded />} onClick={() => start()}>Chơi</Button>
                                </>}
                                {phase === 'paused' && <>
                                    <h2>Tạm dừng</h2>
                                    <Button variant="contained" startIcon={<PlayArrowRounded />} onClick={resume}>Chơi tiếp</Button>
                                    <Button onClick={toReady}>Kết thúc ván</Button>
                                </>}
                                {phase === 'over' && <>
                                    <h2>{run.reason === 'full' ? 'Bạn đã lấp kín bàn!' : 'Hết ván'}</h2>
                                    <div className="snake-card__score">{run.score}</div>
                                    {run.submit === 'sending' && <p>Đang ghi điểm...</p>}
                                    {run.submit === 'failed' && <p>Ván này không được ghi nhận.</p>}
                                    {!run.result && isRecord && <p>Kỷ lục mới trên máy này!</p>}
                                    {userId && !isRankable(config) && <p>Chỉ bàn Lớn và tốc độ Thường được xếp hạng.</p>}
                                    {(run.result || (!userId && isRankable(config))) && <RankedNote result={run.result} best={`${run.result?.best?.score} điểm`} />}
                                    <Button variant="contained" startIcon={<ReplayRounded />} onClick={() => start()}>Chơi lại</Button>
                                    <Button className="snake-card__settings" startIcon={<TuneRounded />} onClick={openSettings}>Cài đặt</Button>
                                </>}
                            </div>
                        </div>
                    )}
                </div>

                {isTouch && <TouchPad onTurn={turn} />}
            </section>

            <aside className="snake-side">
                {settings}
                <div className="snake-help">
                    <p><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> hoặc <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> để rẽ</p>
                    <p><kbd>Phím cách</kbd> tạm dừng, chơi tiếp</p>
                    <p>Cứ 20 mồi rắn nhanh hơn một chút và có một ngôi sao 200 điểm.</p>
                </div>
            </aside>

            <Drawer anchor="bottom" open={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} slotProps={{ paper: { className: 'snake-drawer' } }}>
                {settings}
                <Button variant="contained" onClick={() => setIsSettingsOpen(false)}>Xong</Button>
            </Drawer>
            <Logger log={log} setLog={setLog} />
        </main>
    )
}
