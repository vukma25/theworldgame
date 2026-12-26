import { useSelector, useDispatch } from 'react-redux'
import { Link } from 'react-router-dom'
import { Button } from '@mui/material'
import { findGame } from '../../Components/Navbar/Static/Links'
import RankedNote from '../../Components/RankedNote/RankedNote'
import { formatDuration } from '../../lib/formatDuration'
import { close } from '../../redux/features/modal'
import { RANKED_CARDS } from './ranked'

export default function MemoryModal({ remain }) {
    const { status, pairs, matches, moves, result, useTime, duration } = useSelector((state) => state.memory)
    const dispatch = useDispatch()
    const isWin = status !== 'time_out'
    const timeMs = result?.timeMs ?? (useTime ? duration * 1000 - remain : null)

    return (
        <div className="game-result" role="dialog" aria-label={isWin ? 'Bạn thắng' : 'Hết giờ'}>
            {findGame('/memory').icon}
            <h2>{isWin ? 'Bạn thắng!' : 'Hết giờ'}</h2>
            <p>{isWin ? `Đã tìm đủ ${pairs} cặp` : `Tìm được ${matches}/${pairs} cặp`}</p>
            <dl>
                <div><dt>Số lượt</dt><dd>{moves}</dd></div>
                {isWin && timeMs !== null && <div><dt>Thời gian</dt><dd>{formatDuration(timeMs)}</dd></div>}
                {useTime && <div><dt>Giới hạn giờ</dt><dd>{formatDuration(duration * 1000)}</dd></div>}
            </dl>
            {RANKED_CARDS.includes(pairs * 2) &&
                <RankedNote result={result} best={`${result?.best?.moves} lượt, ${formatDuration(result?.best?.timeMs ?? 0)}`} />}
            <div className="game-result__actions">
                <Button variant="outlined" component={Link} to="/">Trang chủ</Button>
                <Button variant="contained" onClick={() => dispatch(close())}>Chơi lại</Button>
            </div>
        </div>
    )
}
