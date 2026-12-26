import { useDispatch, useSelector } from 'react-redux'
import { Button, ToggleButton, ToggleButtonGroup } from '@mui/material'
import Choice from '../../Components/Choice/Choice'
import { changeOptions, exit } from '../../redux/features/fastfinger'

const TIMES = [15, 30, 60, 120]
const EXTRAS = [['useUpper', 'Chữ hoa'], ['useMarkAndArticle', 'Dấu câu']]

export default function SetupPanel({ startGame, starting, best }) {
    const { status, options } = useSelector((state) => state.fastfinger)
    const dispatch = useDispatch()

    if (status === 'playing') {
        return <section className="game-panel"><Button variant="outlined" onClick={() => dispatch(exit())}>Hủy</Button></section>
    }
    return (
        <section className="game-panel">
            <Choice
                label="Thời gian" value={options.duration} onChange={(duration) => dispatch(changeOptions({ duration }))}
                options={TIMES.map((time) => [time, `${time} giây`])}
            />
            <div className="game-choice">
                <h3>Đoạn văn có</h3>
                <ToggleButtonGroup
                    fullWidth color="primary" aria-label="Đoạn văn có" value={EXTRAS.map(([key]) => key).filter((key) => options[key])}
                    onChange={(event, chosen) => dispatch(changeOptions(Object.fromEntries(EXTRAS.map(([key]) => [key, chosen.includes(key)]))))}
                >
                    {EXTRAS.map(([key, text]) => <ToggleButton key={key} value={key}>{text}</ToggleButton>)}
                </ToggleButtonGroup>
            </div>
            {status === 'waiting' && <div className="typing-best">
                <span>Tốt nhất của bạn</span>
                {best.wpm > 0 ? <strong>{Math.round(best.wpm)} <small>từ/phút · {Math.round(best.accuracy)}%</small></strong> : <small>Chưa có kỷ lục</small>}
            </div>}
            <Button variant="contained" disabled={starting} onClick={() => startGame()}>{status === 'finished' ? 'Đoạn mới' : 'Chơi'}</Button>
            {status === 'finished' && <Button variant="outlined" onClick={() => startGame('old')}>Gõ lại đoạn này</Button>}
        </section>
    )
}
