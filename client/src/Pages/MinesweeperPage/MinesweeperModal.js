import { useNavigate } from 'react-router-dom'
import lose_gif from '../../assets/image/lose.webp'
import win_gif from '../../assets/image/win.webp'
import { useDispatch, useSelector } from 'react-redux'
import { formatDuration } from '../../lib/formatDuration'
import { difficulties } from './Functions'
import RankedNote from '../../Components/RankedNote/RankedNote'
import { unmounted } from '../../redux/features/minesweeper'
import { close } from '../../redux/features/modal'

function MinesweeperModal({ timeFinish, message, isWin, restart }) {
    const { ranked, level, setTime: { duration } } = useSelector((state) => state.minesweeper)
    const result = ranked?.result
    const dispatch = useDispatch()
    const navigator = useNavigate()

    function handleQuitGame() {
        dispatch(close())
        dispatch(unmounted())
        navigator('/')
    }

    function formatTime(time) {
        const minute = Math.floor(time / 60)
        const second = time % 60
        return `${minute.toString().padStart(2, '0')}:${second.toString().padStart(2, '0')}`;
    }

    return (
        <div className="game-over flex-div">
            <div className="game-over-state">{message}</div>
            <div className="flex-div time">
                <div>Thời gian:</div>
                <div>{result ? formatDuration(result.timeMs) : timeFinish ? formatTime(duration - Math.floor(timeFinish.remain / 1000)) : '--:--'}</div>
            </div>
            {level in difficulties && <RankedNote result={result} best={formatDuration(result?.bestTimeMs ?? 0)} />}
            <img
                className="game-over-gif"
                src={`${isWin ? win_gif : lose_gif}`}
                alt={isWin ? 'Bạn thắng' : 'Bạn thua'}
            />
            <div className="game-over-option flex-div">
                <button
                    className="game-over-option-restart"
                    onClick={restart}
                >Chơi lại</button>
                <button
                    className="game-over-option-home"
                    onClick={handleQuitGame}
                >Trang chủ</button>
            </div>
        </div>
    );
}

export default MinesweeperModal