import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { exit } from "../../redux/features/fastfinger"
import api from '../../lib/api'
import Logger from '../../Components/Logger/Logger'
import { finish, startAgain, startNew } from './play'
import '../../assets/styles/FastFinger.css'
import SetupPanel from './SetupPanel';
import Waiting from './Screen/Waiting';
import Playing from './Screen/Playing';
import Finished from './Screen/Finished';

const readNumber = (key) => Number(localStorage.getItem(key)) || 0

const FastFinger = () => {
    const {
        status,
        wpm,
        accuracy,
        options: { duration }
    } = useSelector((state) => state.fastfinger)
    const userId = useSelector((state) => state.auth.user?._id)
    const dispatch = useDispatch()

    // Khách: kỷ lục lưu trong máy. Người đã đăng nhập: kỷ lục trên bảng xếp hạng của mức thời gian đang chọn.
    const [local, setLocal] = useState({ wpm: readNumber('bestWpm'), accuracy: readNumber('accuracy') })
    const [ranked, setRanked] = useState(null)
    const [starting, setStarting] = useState(false)
    const [log, setLog] = useState({ message: '', type: 'error' })
    const mounted = useRef(true)

    const notify = useCallback((message) => { if (message) setLog({ message, type: 'error' }) }, [])

    const startGame = async (type = 'new') => {
        if (type !== 'new') {
            dispatch(startAgain())
            return
        }
        setStarting(true)
        const message = await dispatch(startNew())
        if (!mounted.current) return
        setStarting(false)
        notify(message)
    }

    const endGame = useCallback(async () => { notify(await dispatch(finish())) }, [dispatch, notify])

    useEffect(() => {
        mounted.current = true
        dispatch(exit())
        return () => {
            mounted.current = false
            dispatch(exit())
        }
    }, [dispatch])

    useEffect(() => {
        if (!userId || status !== 'waiting') return
        let active = true
        setRanked(null)
        api.get(`/leaderboard/fastfinger:${duration}`).then(
            ({ data }) => { if (active) setRanked(data.me?.stats ?? null) },
            () => { /* chỉ để hiển thị, không có cũng không sao */ }
        )
        return () => { active = false }
    }, [userId, duration, status])

    // Đọc điểm khi đã sang màn hình kết quả, lúc đó wpm mới là số cuối cùng
    useEffect(() => {
        if (status !== 'finished' || userId) return
        localStorage.setItem('bestWpm', JSON.stringify(Math.max(wpm, readNumber('bestWpm'))))
        localStorage.setItem('accuracy', JSON.stringify(accuracy))
    }, [status, userId, wpm, accuracy])

    useEffect(() => {
        if (status === 'waiting' || status === 'playing') setLocal({ wpm: readNumber('bestWpm'), accuracy: readNumber('accuracy') })
    }, [status])

    const best = (userId ? ranked : local) ?? { wpm: 0, accuracy: 0 }

    return (
        <main className="game-page">
            <div className="typing-main">
                {status === 'waiting' && <Waiting duration={duration} />}
                {status === 'playing' && <Playing endGame={endGame} />}
                {status === 'finished' && <Finished bestWpm={local.wpm} />}
            </div>
            <SetupPanel startGame={startGame} starting={starting} best={best} />
            <Logger log={log} setLog={setLog} />
        </main>
    );
};

export default FastFinger;
