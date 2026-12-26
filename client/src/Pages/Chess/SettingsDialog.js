import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Switch } from '@mui/material'
import { DEFAULT_SETTINGS } from './settings'

const SWITCHES = [
    ['showHints', 'Hiện nước đi được', 'Đánh dấu các ô mà quân đang chọn tới được'],
    ['showCoordinates', 'Hiện tọa độ', 'Chữ và số ở mép bàn'],
    ['animation', 'Hiệu ứng di chuyển', 'Quân trượt tới ô mới'],
    ['sound', 'Âm thanh', 'Khi đi quân, ăn quân, nhập thành và chiếu'],
    ['showBorder', 'Viền bàn', 'Khung bao quanh bàn'],
    ['autoRotate', 'Xoay bàn sau mỗi lượt', 'Khi 2 người chơi trên 1 máy']
]
const COLORS = {
    lightSquareColor: ['Ô sáng', [['#F0D9B5', 'Cổ điển'], ['#FFFFFF', 'Trắng'], ['#EBECD0', 'Kem'], ['#E8E8E8', 'Xám nhạt'], ['#FFEAA7', 'Vàng nhạt'], ['#FAB1A0', 'Cam nhạt'], ['#FD79A8', 'Hồng']]],
    darkSquareColor: ['Ô tối', [['#5B7FD6', 'Xanh TWG'], ['#B58863', 'Nâu cổ điển'], ['#5309B3', 'Tím'], ['#769656', 'Xanh lá'], ['#8B4513', 'Nâu đậm'], ['#2D3436', 'Xám đen'], ['#0984E3', 'Xanh dương']]]
}

/** Đổi gì thấy ngay trên bàn cờ phía sau, nên không cần nút lưu hay bàn xem trước. */
export default function SettingsDialog({ open, onClose, settings, onChange }) {
    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" slotProps={{ paper: { className: 'chess-settings' }, backdrop: { sx: { backgroundColor: 'rgba(15, 23, 42, .25)' } } }}>
            <DialogTitle sx={{ fontSize: 20, fontWeight: 700 }}>Cài đặt</DialogTitle>
            <DialogContent>
                {SWITCHES.map(([key, title, description]) => (
                    <label key={key} className="chess-settings__row">
                        <span><strong>{title}</strong><small>{description}</small></span>
                        <Switch checked={settings[key]} onChange={(event) => onChange({ [key]: event.target.checked })} />
                    </label>
                ))}
                {Object.entries(COLORS).map(([key, [title, options]]) => (
                    <div key={key} className="chess-settings__colors" role="group" aria-label={title}>
                        <strong>{title}</strong>
                        <div>
                            {options.map(([color, name]) => (
                                <button
                                    key={color} type="button" title={name} aria-label={name} style={{ background: color }}
                                    aria-pressed={settings[key].toLowerCase() === color.toLowerCase()} onClick={() => onChange({ [key]: color })}
                                />
                            ))}
                            <input type="color" aria-label={`Màu tự chọn cho ${title.toLowerCase()}`} value={settings[key]} onChange={(event) => onChange({ [key]: event.target.value })} />
                        </div>
                    </div>
                ))}
            </DialogContent>
            <DialogActions>
                <Button onClick={() => onChange(DEFAULT_SETTINGS)}>Đặt lại</Button>
                <Button variant="contained" onClick={onClose}>Xong</Button>
            </DialogActions>
        </Dialog>
    )
}
