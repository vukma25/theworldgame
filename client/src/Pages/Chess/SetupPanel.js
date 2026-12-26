import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Alert, Button, ToggleButton, ToggleButtonGroup } from '@mui/material'
import PlayOnline from '../../Components/Online/PlayOnline'
import OnlineHistory from './OnlineHistory'
import { BOTS, TIME_OPTIONS, avatarOf } from './bots'
import images from './pieceImages'

const ONLINE_KEY = 'chess_online'
export const POOLS = { 'chess:blitz': { label: '3 phút', name: 'Cờ vua · 3 phút' }, 'chess:rapid': { label: '10 phút', name: 'Cờ vua · 10 phút' } }
const readPool = () => {
    const saved = localStorage.getItem(ONLINE_KEY)
    return POOLS[saved] ? saved : null
}
const LEVEL_NAMES = { Beginner: 'Mới chơi', Intermediate: 'Trung bình', Advanced: 'Nâng cao', CyberChallenge: 'Siêu máy tính' }

function Choice({ label, value, options, onChange }) {
    return (
        <div className="chess-setup__group">
            <h3>{label}</h3>
            <ToggleButtonGroup exclusive fullWidth color="primary" value={value} aria-label={label} onChange={(event, next) => next !== null && onChange(next)}>
                {options.map(([key, text]) => <ToggleButton key={key} value={key} sx={{ fontSize: 'var(--fs-base)', minHeight: 44, px: 0.5, textTransform: 'none' }}>{text}</ToggleButton>)}
            </ToggleButtonGroup>
        </div>
    )
}

/** Chọn chế độ, bot, bên và thời gian. `onBotTab` để nạp sẵn động cơ trong lúc người chơi còn đang chọn. */
export default function SetupPanel({ onPlay, onBotTab, onSideChange, online, onReview }) {
    const [type, setType] = useState(() => (readPool() ? 'online' : 'bot'))
    const [pool, setPool] = useState(() => readPool() ?? 'chess:blitz')
    const user = useSelector((state) => state.auth.user)
    const [bot, setBot] = useState(BOTS.Beginner[0])
    const [side, setSide] = useState('w')
    const [minutes, setMinutes] = useState(0)

    // Đang chơi online thì lần sau vào vẫn ở mode này
    const remember = (next, chosen) => (next === 'online' ? localStorage.setItem(ONLINE_KEY, chosen) : localStorage.removeItem(ONLINE_KEY))
    const chooseType = (next) => {
        setType(next)
        remember(next, pool)
        onSideChange(next === 'bot' && side === 'b' ? 'b' : 'w')
    }
    const choosePool = (next) => {
        setPool(next)
        remember('online', next)
    }
    const chooseSide = (next) => {
        setSide(next)
        onSideChange(next === 'b' ? 'b' : 'w')
    }
    const play = () => onPlay(type === 'bot'
        ? { type, bot, minutes, side: side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : side }
        : { type, minutes, side: 'w' })

    return (
        <section className="chess-panel chess-setup" onPointerEnter={onBotTab} onFocus={onBotTab}>
            <div className="chess-setup__scroll">
                <Choice label="Chế độ" value={type} onChange={chooseType} options={[['bot', 'Với máy'], ['local', '2 người'], ['online', 'Trực tuyến']]} />
                {type === 'bot' && <>
                    <div className="chess-setup__group">
                        <h3>Đối thủ</h3>
                        <div className="chess-bots">
                            {Object.entries(BOTS).map(([level, list]) => (
                                <div key={level}>
                                    <h4>{LEVEL_NAMES[level] ?? level}</h4>
                                    <div className="chess-bots__grid">
                                        {list.map((item) => (
                                            <button key={item.name} type="button" className="chess-bot" aria-pressed={bot.name === item.name} title={item.name} onClick={() => setBot(item)}>
                                                <img src={avatarOf(item.name)} alt={item.name} loading="lazy" draggable={false} />
                                                <span>{item.elo}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <Choice
                        label="Bạn cầm quân" value={side} onChange={chooseSide}
                        options={[
                            ['w', <><img className="chess-side" src={images.wk} alt="" />Trắng</>],
                            ['random', 'Ngẫu nhiên'],
                            ['b', <><img className="chess-side" src={images.bk} alt="" />Đen</>]
                        ]}
                    />
                </>}
                {type === 'online' ? <>
                    {online.notice && <Alert severity="info" sx={{ fontSize: 'var(--fs-base)', mb: 2 }}>{online.notice}</Alert>}
                    <Choice label="Thời gian mỗi bên" value={pool} onChange={choosePool} options={Object.entries(POOLS).map(([key, { label }]) => [key, label])} />
                    {user && <OnlineHistory pool={pool} onOpen={onReview} />}
                </> : <Choice label="Số phút mỗi bên" value={minutes} onChange={setMinutes} options={TIME_OPTIONS.map((value) => [value, value || '∞'])} />}
            </div>
            <div className="chess-setup__play">
                {type === 'bot' && <div className="chess-setup__bot"><img src={avatarOf(bot.name)} alt="" /><strong>{bot.name}</strong><span>{bot.elo}</span></div>}
                {type === 'online' ? <PlayOnline online={online} pool={pool} /> : <Button variant="contained" size="large" onClick={play}>Chơi</Button>}
            </div>
        </section>
    )
}
