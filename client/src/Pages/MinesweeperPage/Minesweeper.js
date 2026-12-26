import { useCallback, useEffect, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux';
import { resetGame, unmounted } from '../../redux/features/minesweeper';
import OptionsBar from './OptionBar';
import SettingsBroad from './SettingsBroad';
import Modal from '../../Components/Modal/Modal'
import MinesweeperModal from './MinesweeperModal';
import Cell from './Cell';
import Tool from './Tool';
import Logger from '../../Components/Logger/Logger'
import GoTopBtn from '../../Components/GoTopBtn/GoTopBtn';
import { isWin, difficulties } from './Functions';
import { reportTimeout, startRanked } from './play';
import { Button } from '@mui/material'
import { BarChart } from '@mui/x-charts/BarChart'
import "../../assets/styles/Minesweeper.css";
import { close, open } from '../../redux/features/modal';
import isMobileDevice from '../../lib/mobile';
import api from '../../lib/api';

const chartSetting = {
    yAxis: [
        {
            width: 32,
            tickMinStep: 1,
        },
    ],
    height: 200,
    colors: ['var(--brand-primary)', 'var(--ink-300)'],
    borderRadius: 4,
};

const LEVEL_NAMES = { easy: 'Dễ', medium: 'Vừa', hard: 'Khó' }

function Minesweeper() {

    const {
        level, logError, gameOver, cells, row,
        col, message, mine, ranked, round,
    } = useSelector((state) => state.minesweeper)
    const modal = useSelector((state) => state.modal)
    const { user } = useSelector((state) => state.auth)
    const dispatch = useDispatch()
    const [timeFinish, setTimeFinish] = useState(null)
    const [log, setLog] = useState({
        "message": logError,
        "type": "info"
    })
    const [dataset, setDataset] = useState([])
    const isRanked = Boolean(ranked)

    function restart() {
        dispatch(close())
        dispatch(resetGame({ ranked: Boolean(user) && level in difficulties }))
        setTimeFinish(null)
    }

    function valueFormatter(value) {
        return `${(value ?? 0)} trận`;
    }

    const onNotice = useCallback((message, type = "error") => {
        if (message) setLog({ message, type })
    }, [])

    useEffect(() => {
        dispatch(close())
        dispatch(unmounted())
    }, [dispatch])

    // Mỗi ván mới của người đã đăng nhập phải xin server trước, thời gian tính từ lúc này.
    useEffect(() => {
        if (isRanked) dispatch(startRanked(difficulties[level])).then(onNotice)
        // Chỉ chạy khi sang ván mới, không phụ thuộc trạng thái giữa ván
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [round])

    // Hết giờ là do đồng hồ ở máy báo, server chưa biết.
    const timedOut = gameOver && isRanked && !ranked.result
    useEffect(() => {
        if (timedOut) dispatch(reportTimeout()).then(onNotice)
    }, [timedOut, dispatch, onNotice])

    const result = ranked?.result
    useEffect(() => {
        if (gameOver && level !== 0 && (timeFinish || result)) dispatch(open())
    }, [gameOver, level, timeFinish, result, dispatch])

    useEffect(() => {
        if (!user) {
            setDataset([])
            return
        }
        api.get("/game/minesweeper/statistic").then(
            ({ data }) => setDataset(data.statistics.map(({ board, win, lose }) => ({ difficulty: LEVEL_NAMES[board.split(':')[1]], win, lose }))),
            () => { /* biểu đồ chỉ là phần phụ, không có cũng không sao */ }
        )
    }, [user, result])

    return (
        <>
            <Tool onNotice={onNotice} />
            <div className="minesweeper">
                {/* Thanh thong tin */}
                <OptionsBar setTimeFinish={setTimeFinish} />
                {gameOver &&
                    <Button
                        className="restart-btn"
                        onClick={restart}
                    >Chơi lại</Button>
                }
                {level === 0 && <p className="app-card minesweeper-empty">Chọn mức độ để bắt đầu</p>}
                <div className="minesweeper-broad">
                    {/* Bang cau hinh game */}
                    <SettingsBroad />


                    {/* Bang game chinh */}
                    <div
                        className="game-broad"
                        style={
                            {
                                display: 'grid',
                                gridTemplateRows:
                                    `repeat(
                                    ${row},
                                    ${isMobileDevice() ? 3 : 4}rem
                                )`,
                                gridTemplateColumns:
                                    `repeat(
                                    ${col},
                                    ${isMobileDevice() ? 3 : 4}rem
                                )`,
                            }
                        }
                    >
                        {
                            cells?.map((cell, index) => {
                                return <Cell
                                    key={index}
                                    mine={cell.mine}
                                    index={index}
                                    onNotice={onNotice}
                                />
                            })
                        }
                    </div>
                </div>
            </div>
            {
                modal.value &&
                <Modal>
                    <MinesweeperModal
                        timeFinish={timeFinish}
                        message={message}
                        isWin={isWin(cells, mine)}
                        restart={restart}
                    />
                </Modal>
            }
            {dataset.length > 0 && <section className="app-card minesweeper-chart" aria-label="Thống kê thắng thua"><BarChart
                dataset={dataset}
                xAxis={[{ dataKey: "difficulty" }]}
                series={[
                    { dataKey: 'win', label: 'Thắng', valueFormatter },
                    { dataKey: 'lose', label: 'Thua', valueFormatter },
                ]}
                {...chartSetting}
            /></section>}
            <Logger log={log} setLog={setLog} />
            <GoTopBtn />
        </>
    )
}

export default Minesweeper
