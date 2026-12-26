import { useState } from 'react'
import { Dialog, DialogContent, IconButton } from '@mui/material'
import { ChevronLeftRounded, ChevronRightRounded, CloseRounded } from '@mui/icons-material'
import Summary from '../../Components/Online/Summary'
import Board, { Grid, Stone } from './Board'
import { findLine, sideAt, stonesOf } from './game'

const SIZE = 15

/** Khung vuông vừa đủ quanh các quân, để hình thu nhỏ vẫn nhìn ra thế cờ. */
const cropOf = (moves) => {
    const [rows, cols] = [moves.map((cell) => Math.floor(cell / SIZE)), moves.map((cell) => cell % SIZE)]
    const [top, left] = [Math.min(...rows), Math.min(...cols)]
    const side = Math.min(Math.max(Math.max(...rows) - top, Math.max(...cols) - left, 6) + 1, SIZE)
    return `${Math.min(left, SIZE - side)} ${Math.min(top, SIZE - side)} ${side} ${side}`
}
const lineOf = ({ reason, moves }) => (reason === 'line' ? findLine(stonesOf(moves, SIZE), SIZE, moves[moves.length - 1]) : null)

function Replay({ match, onClose }) {
    const [step, setStep] = useState(match.moves.length)
    const isEnd = step === match.moves.length
    return (
        <Dialog open onClose={onClose} maxWidth={false} slotProps={{ paper: { className: 'caro-replay' } }}>
            <DialogContent>
                <div className="caro-replay__bar">
                    <strong>Đấu với {match.opponent.username}</strong>
                    <IconButton aria-label="Đóng" onClick={onClose}><CloseRounded sx={{ fontSize: 24 }} /></IconButton>
                </div>
                <Board size={SIZE} moves={match.moves.slice(0, step)} line={isEnd ? lineOf(match) : null} canPlay={false} />
                <div className="caro-replay__bar">
                    <IconButton aria-label="Nước trước" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeftRounded sx={{ fontSize: 28 }} /></IconButton>
                    <span role="status">Nước {step}/{match.moves.length}</span>
                    <IconButton aria-label="Nước sau" disabled={isEnd} onClick={() => setStep(step + 1)}><ChevronRightRounded sx={{ fontSize: 28 }} /></IconButton>
                </div>
            </DialogContent>
        </Dialog>
    )
}

const Thumbnail = ({ match: { moves } }) => (
    <svg className="caro-thumb" viewBox={cropOf(moves)} aria-hidden="true">
        <Grid size={SIZE} />
        {moves.map((cell, index) => <Stone key={cell} cell={cell} size={SIZE} side={sideAt(index)} />)}
    </svg>
)

/** Điểm và các ván online đã chơi, bấm vào một ván để xem lại từng nước. */
export default function History({ pool }) {
    const [opened, setOpened] = useState(null)
    return <>
        <Summary pool={pool} Thumbnail={Thumbnail} onOpen={setOpened} emptyNote="Thắng được 10 điểm, thua mất 10 điểm." />
        {opened && <Replay match={opened} onClose={() => setOpened(null)} />}
    </>
}
