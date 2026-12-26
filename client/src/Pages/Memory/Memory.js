import { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Button } from '@mui/material'
import { 
    setCard,
    matchCard,
    time,
    status,
    rows,
    columns,
    setDuration,
    reset,
    first,
    busy,
    setSemaphore
} from '../../redux/features/memory';
import { close, open } from '../../redux/features/modal';
import { FLIP_BACK_MS, RANKED_CARDS, flipRanked, reportTimeout, startPlaying } from './ranked';
import Logger from '../../Components/Logger/Logger'
import Modal from '../../Components/Modal/Modal'
import MemoryModal from './memoryModal';
import ClockBase from '../../Components/ClockBase/ClockBase'
import Clock from './Clock'
import Choice from '../../Components/Choice/Choice'
import '../../assets/styles/Memory.css'

// Số thẻ → [hàng, cột]
const BOARDS = { 12: [3, 4], 16: [4, 4], 20: [4, 5], 24: [4, 6], 30: [5, 6], 36: [6, 6] }
const TIME_LIMITS = [[0, 'Tắt'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00']]

const Memory = () => {
    const memory = useSelector((state) => state.memory)
    const modal = useSelector((state) => state.modal)
    const signedIn = useSelector((state) => Boolean(state.auth.user))
    const dispatch = useDispatch()
    const [log, setLog] = useState({ message: '', type: 'error' })
    const [starting, setStarting] = useState(false)
    const refRound = useRef(memory.round)
    refRound.current = memory.round
    const notify = (message) => { if (message) setLog({ message, type: 'error' }) }
    const [timeFinish, setTimeFinish] = useState(null)

    const initGame = () => {
        const pairs = memory.pairs
        const cards = Array.from({ length: pairs * 2 }, () => 0).map((v, i) => {
            return {
                id: `card-${i}`,
                value: v,
                matched: false,
                flipped: false
            }
        })
        dispatch(reset(cards))
    }

    const chooseBoard = (count) => {
        const [row, col] = BOARDS[count]
        dispatch(rows(row))
        dispatch(columns(col))
    }

    const chooseLimit = (seconds) => {
        dispatch(time(seconds > 0))
        if (seconds) dispatch(setDuration(seconds))
    }

    const handleFlipCard = async (id, value, isOpen, index) => {
        if (isOpen) return
        if (memory.isBusy || memory.status !== "playing") return
        if (memory.gameId) {
            notify(await dispatch(flipRanked(index)))
            return
        }

        let cards = memory.cards.map((card) => {
            if (card.id === id) {
                return {
                    ...card,
                    flipped: true
                }
            }
            return { ...card }
        })

        dispatch(setCard(cards))

        if (!memory.firstClick) {
            dispatch(first({ id, value }))
            return
        }

        dispatch(busy(true))
        let moves = memory.moves + 1
        let matches = memory.matches

        if (memory.firstClick.value === value) {
            matches += 1
            cards = cards.map((card) => {
                if ([id, memory.firstClick.id].includes(card.id)) {
                    return {
                        ...card,
                        matched: true
                    }
                }
                return { ...card }
            })
        } else {
            cards = cards.map((card) => {
                if ([id, memory.firstClick.id].includes(card.id)) {
                    return {
                        ...card,
                        flipped: false
                    }
                }
                return { ...card }
            })
        }

        const round = memory.round
        setTimeout(function () {
            if (refRound.current !== round) return
            dispatch(first(null))
            dispatch(busy(false))
            dispatch(matchCard({ moves, matches, cards }))
        }, FLIP_BACK_MS)
    }

    const startGame = async () => {
        setTimeFinish(null)
        setStarting(true)
        notify(await dispatch(startPlaying()))
        setStarting(false)
    }

    useEffect(() => {
        dispatch(close())
    }, [dispatch])

    // Bày lại bàn khi đổi cỡ hoặc khi đóng bảng kết quả. Lúc bảng kết quả đang mở thì giữ nguyên ván vừa xong.
    useEffect(() => {
        if (!modal.value) initGame()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [memory.rows, memory.cols, modal.value])

    useEffect(() => {
        if (memory.status !== "playing" || !timeFinish || timeFinish.remain > 0) return
        dispatch(status("time_out"))
        dispatch(setSemaphore(true))
        dispatch(reportTimeout())
        dispatch(open())
    }, [timeFinish, memory.status, dispatch])

    useEffect(() => {
        if (memory.status === "playing" && memory.matches === memory.pairs) {
            dispatch(status("winning"))
            dispatch(setSemaphore(true))
            dispatch(open())
        }
    }, [memory.status, memory.matches, memory.pairs, dispatch])

    const count = memory.pairs * 2
    const isWaiting = memory.status === "waiting"
    const isPlaying = memory.status === "playing"

    return (
        <main className={`game-page memory-page${isWaiting ? '' : ' memory-page--playing'}`} style={{ '--cols': memory.cols }}>
            <div className="memory-main">
                <div className="game-stats">
                    <div><span>Lượt</span><strong>{memory.moves}</strong></div>
                    <div><span>Cặp</span><strong>{memory.matches}</strong> <small>/ {memory.pairs}</small></div>
                    <ClockBase type="countdown" duration={memory.duration} semaphore={memory.semaphore} setTimeFinish={setTimeFinish}>
                        {memory.useTime && <Clock />}
                    </ClockBase>
                </div>
                <div className={`memory-board${isPlaying ? ' is-active' : ''}`}>
                    {memory.cards.map((card, index) => {
                        const isOpen = card.flipped || card.matched
                        return (
                            <button
                                key={card.id} type="button" disabled={isWaiting}
                                className={`memory-card${isOpen ? ' is-open' : ''}${card.matched ? ' is-matched' : ''}${memory.waiting === index ? ' is-waiting' : ''}`}
                                onClick={() => { handleFlipCard(card.id, card.value, isOpen, index) }}
                                aria-label={isOpen ? `Thẻ ${card.value}` : 'Lật thẻ'}
                            >
                                <span className="memory-card__inner">
                                    <span className="memory-card__face memory-card__face--down" />
                                    <span className="memory-card__face memory-card__face--up">{card.value || ''}</span>
                                </span>
                            </button>
                        )
                    })}
                </div>
            </div>

            <section className="game-panel">
                {isWaiting ? <>
                    <Choice label="Số thẻ" value={count} onChange={chooseBoard} columns={3} options={Object.keys(BOARDS).map((key) => [Number(key), key])} />
                    <Choice label="Giới hạn giờ" value={memory.useTime ? memory.duration : 0} onChange={chooseLimit} options={TIME_LIMITS} />
                    <p className="game-panel__note">
                        Mỗi lượt lật hai thẻ, tìm hết các cặp giống nhau trong ít lượt nhất.
                        {signedIn && !RANKED_CARDS.includes(count) && ` Chỉ bàn ${RANKED_CARDS.join(', ')} thẻ được tính vào bảng xếp hạng.`}
                    </p>
                    <Button variant="contained" onClick={startGame} disabled={starting}>Chơi</Button>
                </> : <>
                    <p className="game-panel__note" role="status">Còn {memory.pairs - memory.matches} cặp</p>
                    <Button variant="outlined" onClick={initGame}>Ván mới</Button>
                </>}
            </section>

            <Logger log={log} setLog={setLog} />
            {modal.value && <Modal><MemoryModal remain={timeFinish?.remain || 0} /></Modal>}
        </main>
    );
};

export default Memory;
