import { memo } from 'react'
import { ToggleButton, ToggleButtonGroup } from '@mui/material'
import { MAPS, MAP_SIZE, MODES, SIZES, SPEEDS } from './engine'

const NAMES = { free: 'Không viền', border: 'Có viền' }
export const modeName = (mode) => MAPS[mode]?.name ?? NAMES[mode]

const wallPath = (rows) => rows.flatMap((row, r) => [...row].map((char, c) => (char === '#' ? `M${c} ${r}h1v1h-1z` : ''))).join('')

const Preview = memo(function Preview({ mode }) {
    return (
        <svg viewBox={`-1 -1 ${MAP_SIZE + 2} ${MAP_SIZE + 2}`} aria-hidden="true">
            <rect
                width={MAP_SIZE} height={MAP_SIZE} rx="1" className="snake-mode__board"
                strokeDasharray={mode === 'border' ? undefined : '2 2'} strokeWidth={mode === 'border' ? 2 : 0.8}
            />
            {MAPS[mode]
                ? <path d={wallPath(MAPS[mode].rows)} className="snake-mode__wall" />
                : <path d="M5 16h8v-7h6" className="snake-mode__snake" />}
        </svg>
    )
})

function Choice({ label, value, options, onChange, disabled }) {
    return (
        <div className="snake-settings__group">
            <div className="snake-settings__label">{label}</div>
            <ToggleButtonGroup exclusive fullWidth color="primary" value={value} aria-label={label} disabled={disabled} onChange={(event, next) => next && onChange(next)}>
                {options.map(([key, text]) => (
                    <ToggleButton key={key} value={key} sx={{ fontSize: 'var(--fs-base)', minHeight: 44, textTransform: 'none' }}>{text}</ToggleButton>
                ))}
            </ToggleButtonGroup>
        </div>
    )
}

const SIZE_NAMES = { small: 'Nhỏ', medium: 'Vừa', large: 'Lớn' }
const SPEED_NAMES = { slow: 'Chậm', normal: 'Thường', fast: 'Nhanh' }

export default function SettingsPanel({ config, onChange, disabled }) {
    const isMap = config.mode in MAPS
    const setMode = (mode) => onChange({ ...config, mode, size: mode in MAPS ? MAP_SIZE : config.size })

    return (
        <div className="snake-settings">
            <div className="snake-settings__group">
                <div className="snake-settings__label">Chế độ</div>
                <div className="snake-modes" role="group" aria-label="Chế độ">
                    {MODES.map((mode) => (
                        <button
                            key={mode} type="button" className="snake-mode" aria-pressed={config.mode === mode}
                            disabled={disabled} onClick={() => setMode(mode)}
                        >
                            <Preview mode={mode} />
                            {modeName(mode)}
                        </button>
                    ))}
                </div>
            </div>
            <Choice
                label="Cỡ bàn" value={config.size} disabled={disabled || isMap} onChange={(size) => onChange({ ...config, size })}
                options={Object.entries(SIZES).map(([name, size]) => [size, `${SIZE_NAMES[name]} ${size}`])}
            />
            <Choice
                label="Tốc độ" value={config.speed} disabled={disabled} onChange={(speed) => onChange({ ...config, speed })}
                options={Object.keys(SPEEDS).map((speed) => [speed, SPEED_NAMES[speed]])}
            />
            {disabled && <p className="snake-settings__hint">Kết thúc ván đang chơi để đổi cài đặt.</p>}
        </div>
    )
}
