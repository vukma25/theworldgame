import { useCallback, useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Alert, Button, IconButton } from '@mui/material'
import { PauseRounded, PlayArrowRounded, ReplayRounded } from '@mui/icons-material'
import Logger from '../../Components/Logger/Logger'
import { findGame } from '../../Components/Navbar/Static/Links'
import Finding from '../../Components/Online/Finding'
import PlayOnline from '../../Components/Online/PlayOnline'
import Summary from '../../Components/Online/Summary'
import { useOnlineMatch } from '../../Components/Online/useOnlineMatch'
import { formatDuration } from '../../lib/formatDuration'
import { createController } from './controller'
import { DUEL_WINS } from './engine'
import { useTankKeys } from './keys'
import OnlineTank from './OnlineTank'
import { HealthMeter, Help, MuteButton, RageMeter, useMute } from './parts'
import '../../assets/styles/TankBattle.css'

const POOL = 'tank-battle:duel'
const BEST_KEY = 'tank_best'
const BANNER_MS = 1800
// Vừa thua xong tay thường vẫn đang bấm, đợi một chút mới nhận phím chơi lại
const RESTART_GUARD_MS = 800

const EMPTY = { hp: 0, maxHp: 1, armor: 0, rage: 0, fury: 0, shield: 0, score: 0, kills: 0, wave: 0, left: 0 }
const readBest = () => Number(localStorage.getItem(BEST_KEY)) || 0
const randomSeed = () => Math.floor(Math.random() * 2 ** 31)

const Thumbnail = ({ match: { scores, seat } }) => <b className="tank-score">{scores?.[seat] ?? 0}–{scores?.[1 - seat] ?? 0}</b>

/** Trang chọn chế độ, và ván chơi với máy. */
function LocalTank({ online }) {
    const [phase, setPhase] = useState('ready') // ready | playing | paused | over
    const [stats, setStats] = useState(EMPTY)
    const [banner, setBanner] = useState(null) // { type: wave | cleared, wave }
    const [run, setRun] = useState(null) // ván vừa xong: { score, kills, wave, seconds, isRecord }
    const [best, setBest] = useState(readBest)
    const [isMuted, setIsMuted] = useMute()
    const user = useSelector((state) => state.auth.user)

    const canvas = useRef(null)
    const controller = useRef(null)
    const live = useRef({})
    live.current.phase = phase

    useEffect(() => {
        const finish = (ended) => {
            const previous = readBest()
            if (ended.score > previous) localStorage.setItem(BEST_KEY, String(ended.score))
            live.current.endedAt = Date.now()
            setBest(Math.max(previous, ended.score))
            setRun({ ...ended, isRecord: ended.score > previous })
            setBanner(null)
            setPhase('over')
        }
        controller.current = createController(canvas.current, { onProgress: setStats, onWave: setBanner, onOver: finish })
        controller.current.reset(randomSeed())
        return () => controller.current.destroy()
    }, [])

    useEffect(() => { controller.current.mute(isMuted) }, [isMuted])

    useEffect(() => {
        if (!banner) return undefined
        const timer = setTimeout(() => setBanner(null), BANNER_MS)
        return () => clearTimeout(timer)
    }, [banner])

    const start = useCallback(() => {
        setRun(null)
        setBanner(null)
        controller.current.start(randomSeed())
        setPhase('playing')
    }, [])
    const pause = useCallback(() => {
        if (live.current.phase !== 'playing') return
        controller.current.pause()
        setPhase('paused')
    }, [])
    const resume = useCallback(() => {
        controller.current.resume()
        setPhase('playing')
    }, [])
    const toReady = () => {
        controller.current.reset(randomSeed())
        setBanner(null)
        setPhase('ready')
    }

    useTankKeys({
        isPlaying: () => live.current.phase === 'playing',
        press: (buttons) => controller.current.press(buttons),
        onLeave: pause,
        onOtherKey: ({ code, repeat, target }) => {
            const { phase: current, endedAt } = live.current
            if (repeat) return
            if (code === 'Escape' || code === 'KeyP') {
                if (current === 'playing') pause()
                else if (current === 'paused') resume()
            } else if (code === 'Enter' && !target.closest?.('button, a')) {
                // Đang chọn một nút bằng bàn phím thì để nút đó tự xử lý
                if (current === 'paused') resume()
                else if (current === 'ready' || (current === 'over' && Date.now() - endedAt > RESTART_GUARD_MS)) start()
            }
        }
    })

    const isPaused = phase === 'paused'

    return (
        <main className="tank-page">
            <header className="tank-hud">
                <HealthMeter hp={stats.hp} maxHp={stats.maxHp} armor={stats.armor} />
                <RageMeter rage={stats.rage} fury={stats.fury} />
                <div className="tank-hud__stat"><span>Đợt</span><strong>{stats.wave || '–'}</strong></div>
                <div className="tank-hud__stat"><span>Còn lại</span><strong>{stats.left}</strong></div>
                <div className="tank-hud__stat"><span>Điểm</span><strong>{stats.score}</strong></div>
                <div className="tank-hud__stat"><span>Cao nhất</span><strong>{Math.max(best, stats.score)}</strong></div>
                <div className="tank-hud__actions">
                    <MuteButton isMuted={isMuted} onChange={setIsMuted} />
                    <IconButton aria-label={isPaused ? 'Chơi tiếp' : 'Tạm dừng'} disabled={phase !== 'playing' && !isPaused} onClick={isPaused ? resume : pause}>
                        {isPaused ? <PlayArrowRounded sx={{ fontSize: 28 }} /> : <PauseRounded sx={{ fontSize: 28 }} />}
                    </IconButton>
                </div>
            </header>

            <div className="tank-stage">
                <canvas ref={canvas} className="tank-canvas" role="img" aria-label="Sân đấu xe tăng" />
                {phase === 'playing' && banner && (
                    <div className="tank-banner" role="status" key={`${banner.type}${banner.wave}`}>
                        {banner.type === 'wave' ? `Đợt ${banner.wave}` : `Xong đợt ${banner.wave}, hồi 25% máu`}
                    </div>
                )}
                {phase !== 'playing' && (
                    <div className="tank-overlay">
                        <div className="tank-card">
                            {phase === 'ready' && <>
                                <h2>Đấu xe tăng</h2>
                                <p>Với máy: xe địch tràn vào từ ngoài biên theo từng đợt. 1vs1: ai hạ đối thủ đủ {DUEL_WINS} lần trước thì thắng.</p>
                                <p>Nấp sau vật cản nhưng đừng áp quá sát: đạn nổ ở mặt bên kia vẫn làm bạn mất máu.</p>
                                {online.notice && <Alert severity="info" sx={{ fontSize: 'var(--fs-base)', textAlign: 'left' }}>{online.notice}</Alert>}
                                <Button variant="contained" startIcon={<PlayArrowRounded />} onClick={start}>Chơi với máy</Button>
                                <PlayOnline online={online} pool={POOL} />
                            </>}
                            {isPaused && <>
                                <h2>Tạm dừng</h2>
                                <Button variant="contained" startIcon={<PlayArrowRounded />} onClick={resume}>Chơi tiếp</Button>
                                <Button onClick={toReady}>Kết thúc ván</Button>
                            </>}
                            {phase === 'over' && <>
                                <h2>Xe của bạn đã bị hạ</h2>
                                <div className="tank-card__score">{run.score}</div>
                                <p>Tới đợt {run.wave} · hạ {run.kills} xe · {formatDuration(run.seconds * 1000)}</p>
                                {run.isRecord && <p>Kỷ lục mới trên máy này!</p>}
                                <Button variant="contained" startIcon={<ReplayRounded />} onClick={start}>Chơi lại</Button>
                                <Button onClick={toReady}>Về menu</Button>
                            </>}
                        </div>
                    </div>
                )}
            </div>

            <Help><span><kbd>P</kbd> tạm dừng</span></Help>

            {phase === 'ready' && user && (
                <section className="tank-history">
                    <h2>Đấu 1vs1 của bạn</h2>
                    <Summary pool={POOL} Thumbnail={Thumbnail} emptyNote="Thắng được 10 điểm, thua mất 10 điểm." />
                </section>
            )}
        </main>
    )
}

export default function TankBattle() {
    const online = useOnlineMatch('tank-battle')
    return <>
        {online.stage === 'none' && <LocalTank online={online} />}
        {online.stage === 'finding' && <Finding online={online} name="Đấu xe tăng 1vs1" icon={findGame('/tank-battle').icon} seats={['bên trái', 'bên phải']} />}
        {online.stage === 'game' && <OnlineTank key={online.game.matchId} online={online} />}
        <Logger log={online.log} setLog={online.setLog} />
    </>
}
