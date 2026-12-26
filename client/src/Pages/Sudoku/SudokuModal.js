
import { useNavigate } from 'react-router'
import { useDispatch, useSelector } from 'react-redux'
import { close } from '../../redux/features/modal'
import { Close, Timer, Error } from '@mui/icons-material'
import RankedNote from '../../Components/RankedNote/RankedNote'
import { formatDuration } from '../../lib/formatDuration'

const formatTime = (clock) => {
    // Xong ván trước khi đồng hồ kịp nhảy giây đầu tiên
    if (clock?.minute === undefined) return '00:00'
    return `${clock.minute.toString().padStart(2, '0')}:${clock.second.toString().padStart(2, '0')}`;
}

export default function SudokuModal({ isWin, errors, timeFinish, resetOrStartGame }) {
    const result = useSelector((state) => state.sudoku.result)
    const dispatch = useDispatch()
    const navigate = useNavigate()

    function home() {
        dispatch(close())
        navigate('/')
    }

    function restart() {
        dispatch(close())
        resetOrStartGame()
    }

    return (
        <div className="sudoku-modal">
            <div className="modal-content">
                <div className="inform">
                    <h1 className="inform-title">{isWin ? "Bạn thắng!" : "Bạn thua!"}</h1>
                    <Close
                        className="inform-close"
                        onClick={() => { dispatch(close()) }}
                    />
                </div>
                <div className="result-stats">
                    <div className="result-stat flex-div">
                        <div className="stat-name flex-div">
                            <p>Thời gian</p>
                            <Timer className="icon" />
                        </div>
                        <p className="stat-data highlight">{result ? formatDuration(result.timeMs) : formatTime(timeFinish)}</p>
                    </div>
                    <div className="result-stat flex-div">
                        <div className="stat-name flex-div">
                            <p>Lỗi</p>
                            <Error className="icon" />
                        </div>
                        <p className="stat-data highlight">{errors} / 3</p>
                    </div>
                </div>
                <RankedNote result={result} best={formatDuration(result?.bestTimeMs ?? 0)} />
                <button
                    className="result-btn"
                    onClick={home}
                >Trang chủ</button>
                <button
                    className="result-btn"
                    onClick={restart}
                >Ván mới</button>
            </div>
        </div>
    )
}