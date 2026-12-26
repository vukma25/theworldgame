import { ToggleButton, ToggleButtonGroup } from '@mui/material'

/** Một mục cài đặt trước ván: tiêu đề và dãy nút chọn một. `options` là [giá trị, chữ hiện]. */
export default function Choice({ label, value, options, onChange, columns }) {
    return (
        <div className="game-choice">
            <h3>{label}</h3>
            <ToggleButtonGroup
                exclusive fullWidth color="primary" value={value} aria-label={label}
                onChange={(event, next) => next !== null && onChange(next)}
                className={columns ? 'game-choice__grid' : undefined} style={columns && { '--columns': columns }}
            >
                {options.map(([key, text]) => <ToggleButton key={key} value={key}>{text}</ToggleButton>)}
            </ToggleButtonGroup>
        </div>
    )
}
