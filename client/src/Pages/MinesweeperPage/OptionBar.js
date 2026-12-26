import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Tune, Flag } from '@mui/icons-material'
import { IconButton, ToggleButton, ToggleButtonGroup } from '@mui/material'
import ClockBase from '../../Components/ClockBase/ClockBase';
import Clock from './Clock'
import { difficulties, toggleSettings } from '../../redux/features/minesweeper'
import { difficulties as RANKED_LEVELS } from './Functions'


const LEVELS = [[1, 'Dễ'], [2, 'Vừa'], [3, 'Khó'], [4, 'Tự chọn']]

function OptionsBar({ setTimeFinish }) {

    const minesweeper = useSelector((state) => state.minesweeper)
    const signedIn = useSelector((state) => Boolean(state.auth.user))
    const dispatch = useDispatch()
    const [semaphore, setSemaphore] = useState(false)

    function handleAssignSemaphore() {
        if (minesweeper.gameOver) {
            setSemaphore(true)
        }
        else if (minesweeper.level === 4 && !minesweeper.isInGame) {
            setSemaphore(true)
        }
        else if (!minesweeper.setTime.isTime) {
            setSemaphore(true)
        }
        else {
            setSemaphore(false)
        }
    }

    function setDifficulties(event, level) {
        if (!level) return
        setTimeFinish(null)
        dispatch(difficulties({ level, ranked: signedIn && level in RANKED_LEVELS }))
    }

    function handleToggleSettings() {
        dispatch(toggleSettings())
    }

    useEffect(() => {
        handleAssignSemaphore()
    }, [minesweeper.level, minesweeper.gameOver, minesweeper.isInGame, minesweeper.setTime.isTime])

    return (
        <div className="minesweeper-settings flex-div">
            <ToggleButtonGroup
                exclusive size="small" color="primary" aria-label="Mức độ" className="minesweeper-settings-level"
                value={minesweeper.level} onChange={setDifficulties}
            >
                {LEVELS.map(([level, name]) => <ToggleButton key={level} value={level}>{name}</ToggleButton>)}
            </ToggleButtonGroup>
            {
                (minesweeper.level === 4 && minesweeper.setTime.isTime) &&
                <IconButton aria-label="Cài đặt tự chọn" onClick={handleToggleSettings}>
                    <Tune sx={{
                        fontSize: '2.2rem',
                        color: 'var(--brand-secondary)'
                    }}/>
                </IconButton>
            }
            <div className="minesweeper-settings-flag flex-div">
                <Flag sx={{
                    fontSize: '2.2rem',
                    color: 'var(--danger)'
                }}/>
                <p>{minesweeper.flag}</p>
            </div>
            <ClockBase
                type={"countdown"}
                duration={minesweeper.setTime.duration}
                semaphore={semaphore}
                setTimeFinish={setTimeFinish}
            >

                <Clock />
            </ClockBase>
            {
                !minesweeper.setTime.isTime &&
                <IconButton aria-label="Cài đặt tự chọn" onClick={handleToggleSettings}>
                    <Tune sx={{
                        fontSize: '2.2rem',
                        color: 'var(--brand-secondary)'
                    }} />
                </IconButton>
            }
        </div>
    )
}

export default OptionsBar