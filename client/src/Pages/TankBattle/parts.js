import { useEffect, useState } from 'react'
import { IconButton } from '@mui/material'
import { BoltRounded, VolumeOffRounded, VolumeUpRounded } from '@mui/icons-material'
import { MAX_RAGE } from './engine'

export function Meter({ label, value, max, text, tone, extra = 0 }) {
    return (
        <div className={`tank-meter tank-meter--${tone}`}>
            <div className="tank-meter__label"><span>{label}</span><b>{text}</b></div>
            <div className="tank-meter__track">
                <span style={{ width: `${(value / max) * 100}%` }} />
                {extra > 0 && <i style={{ width: `${Math.min((extra / max) * 100, 100)}%` }} />}
            </div>
        </div>
    )
}

export const HealthMeter = ({ label = 'Máu', hp, maxHp, armor }) => (
    <Meter label={label} tone="hp" value={hp} max={maxHp} extra={armor} text={`${hp}${armor ? ` + ${armor} giáp` : ''}`} />
)

export function RageMeter({ rage, fury }) {
    if (fury) return <Meter label="Cuồng nộ" tone="fury" value={fury} max={100} text="Đang bật" />
    const isReady = rage >= MAX_RAGE
    return <Meter label="Nộ" tone={isReady ? 'ready' : 'rage'} value={rage} max={MAX_RAGE} text={isReady ? 'Bấm F' : `${rage}%`} />
}

const MUTE_KEY = 'tank_muted'
export const useMute = () => {
    const [isMuted, setIsMuted] = useState(() => localStorage.getItem(MUTE_KEY) === '1')
    useEffect(() => { localStorage.setItem(MUTE_KEY, isMuted ? '1' : '0') }, [isMuted])
    return [isMuted, setIsMuted]
}
export const MuteButton = ({ isMuted, onChange }) => (
    <IconButton aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'} onClick={() => onChange(!isMuted)}>
        {isMuted ? <VolumeOffRounded sx={{ fontSize: 26 }} /> : <VolumeUpRounded sx={{ fontSize: 26 }} />}
    </IconButton>
)

export const Help = ({ children }) => (
    <div className="tank-help">
        <span><kbd>W</kbd><kbd>S</kbd> tiến, lùi</span>
        <span><kbd>A</kbd><kbd>D</kbd> xoay</span>
        <span><kbd>Q</kbd><kbd>E</kbd> đi ngang trái, phải</span>
        <span><kbd>Phím cách</kbd> giữ để bắn liên tục</span>
        <span><kbd>F</kbd> <BoltRounded sx={{ fontSize: 16 }} /> cuồng nộ khi đầy nộ</span>
        {children}
    </div>
)
