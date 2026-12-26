import { useDispatch, useSelector } from 'react-redux';
import { tooltip } from '../../redux/features/minesweeper'
import { Flag, DonutLarge } from '@mui/icons-material'
import { openAt, toggleFlagAt } from './play';
import isMobileDevice from '../../lib/mobile';

function Cell({
    mine,
    index,
    onNotice
}) {

    const minesweeper = useSelector((state) => state.minesweeper)
    const dispatch = useDispatch()

    async function leftClickForDesktop() {
        onNotice(await dispatch(openAt(index)))
    }

    async function rightClickForDesktop() {
        onNotice(await dispatch(toggleFlagAt(index)))
    }

    return (
        <div
            className={`
                game-broad-cell flex-div 
                ${minesweeper.cells[index].opened ? "open" + mine : ""}
            `}
            style={minesweeper.cells[index].pending ? { opacity: .55 } : undefined}
            onClick={

                isMobileDevice() ?
                    (e) => {
                        const rect = e.target.getBoundingClientRect();
                        dispatch(tooltip({
                            'style': {
                                display: 'grid',
                                top: rect.top,
                                left: rect.left
                            },
                            'index': index
                        }))
                    }
                    :
                    () => leftClickForDesktop()
            }
            onContextMenu={(e) => {
                e.preventDefault()
                rightClickForDesktop()
            }}
        >
            {
                minesweeper.gameOver && minesweeper.cells[index].isMine ?
                    <DonutLarge sx={{ fontSize: '2rem', color: 'var(--brand-secondary)' }} /> :
                    minesweeper.cells[index].flag ?
                        <Flag sx={{ fontSize: '2rem', color: 'var(--danger)', pointerEvents: "none" }} /> :
                        (mine === 0 ? "" : mine)
            }
        </div>
    );
}

export default Cell;