
import { useEffect, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { tooltip } from '../../redux/features/minesweeper'
import { Flag, MyLocation, Close } from '@mui/icons-material'
import { gridTemplateColumns } from './Functions'
import { openAt, toggleFlagAt } from './play'

function Tool({ onNotice }) {

    const minesweeper = useSelector((state) => state.minesweeper)
    const dispatch = useDispatch()
    const [style, setStyle] = useState({})

    async function handleOpenCell() {
        onNotice(await dispatch(openAt(minesweeper.tool.index)))
    }

    function positionTooltip() {
        dispatch(tooltip({
            'style': { display: 'none' }
        }))
    }

    async function tickFlag() {
        onNotice(await dispatch(toggleFlagAt(minesweeper.tool.index)))
    }

    useEffect(() => {
        const upgradeStyle = gridTemplateColumns(
            minesweeper.tool.index,
            minesweeper.row,
            minesweeper.col,
            minesweeper.tool.style.top,
            minesweeper.tool.style.left
        )

        setStyle(upgradeStyle)
    }, [minesweeper])

    return (
        <div
            className="tool"
            style={{
                ...minesweeper.tool.style,
                ...style
            }}
        >
            <div className="tool-cell refer">
            </div>
            <div
                className="tool-cell tool-cell-open flex-div"
                onClick={handleOpenCell}
            >
                <MyLocation className="tool-btn open" />
            </div>
            <div
                className="tool-cell tool-cell-close flex-div"
                onClick={positionTooltip}
            >
                <Close className="tool-btn close" />
            </div>
            <div
                className="tool-cell tool-cell-flag flex-div"
                onClick={tickFlag}
            >
                <Flag className="tool-btn flag" />
            </div>
        </div>
    )
}

export default Tool