import { IconButton, Tooltip } from '@mui/material'
import placeSound from '../../assets/sound/chess/moveSelf.mp3'
import endSound from '../../assets/sound/chess/moveCheck.mp3'
import { X } from './game'

// Những mảnh dùng chung của ván trên máy và ván online

export const MARKS = { 1: 'X', 2: 'O' }

const audio = { place: new Audio(placeSound), end: new Audio(endSound) }
export const playSound = (name) => {
    audio[name].currentTime = 0
    audio[name].play()?.catch(() => { /* trình duyệt chặn âm thanh thì thôi */ })
}

export const Tool = ({ label, icon: Icon, ...props }) => (
    <Tooltip title={label}>
        <span><IconButton aria-label={label} {...props}><Icon sx={{ fontSize: 26 }} /></IconButton></span>
    </Tooltip>
)

export const Mark = ({ side }) => (
    <svg className={`caro-mark caro-stone--${side === X ? 'x' : 'o'}`} viewBox="-.5 -.5 1 1" role="img" aria-label={MARKS[side]}>
        {side === X ? <path d="M-.27-.27 .27 .27M.27-.27-.27 .27" /> : <circle r=".29" />}
    </svg>
)
