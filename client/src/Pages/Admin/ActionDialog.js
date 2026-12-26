import { useState } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material'
import Choice from '../../Components/Choice/Choice'
import { errorMessage } from '../../features/auth/authApi'
import { ACTIONS, ROLES } from './labels'

export const HOURS = { mute: [[1, '1 giờ'], [24, '1 ngày'], [72, '3 ngày'], [168, '7 ngày'], [720, '30 ngày']], ban: [[24, '1 ngày'], [72, '3 ngày'], [168, '7 ngày'], [720, '30 ngày'], [8760, '1 năm']] }
export const FOREVER = 'forever'

const HINTS = {
    warn: 'Người này nhận thông báo kèm lý do. Tài khoản vẫn dùng bình thường.',
    mute: 'Không gửi, sửa tin nhắn hay tạo nhóm được. Vẫn đọc tin và chơi game.',
    ban: 'Bị đăng xuất ngay, không đăng nhập được và không hiện trên bảng xếp hạng.',
    unban: 'Đăng nhập lại được ngay, thành tích cũ hiện lại trên bảng xếp hạng.',
    unmute: 'Nhắn tin lại được ngay.',
    revoke_sessions: 'Mọi thiết bị phải đăng nhập lại. Dùng khi nghi tài khoản bị chiếm.',
    role: 'Có hiệu lực ngay.',
}
const DANGER = ['ban', 'mute']

/** Một hộp thoại cho mọi thao tác. `onSubmit(body)` gửi lên server, lỗi hiện ngay tại đây và giữ nguyên những gì đã nhập. */
export default function ActionDialog({ action, user, canBanForever, onSubmit, onClose }) {
    const [reason, setReason] = useState('')
    const [hours, setHours] = useState(action === 'mute' ? 24 : 72)
    const [role, setRole] = useState(user.role)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const isReady = reason.trim().length >= 5 && (action !== 'role' || role !== user.role)

    async function submit(event) {
        event.preventDefault()
        setBusy(true)
        setError('')
        try {
            await onSubmit({
                reason: reason.trim(),
                ...(HOURS[action] && { hours: hours === FOREVER ? null : hours }),
                ...(action === 'role' && { role })
            })
        } catch (failure) {
            setError(errorMessage(failure))
            setBusy(false)
        }
    }

    return (
        <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
            <form onSubmit={submit}>
                <DialogTitle>{ACTIONS[action]}: {user.username}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2}>
                        <p>{HINTS[action]}</p>
                        {HOURS[action] && <Choice
                            label="Thời hạn" value={hours} onChange={setHours} columns={3}
                            options={[...HOURS[action], ...(action === 'ban' && canBanForever ? [[FOREVER, 'Vĩnh viễn']] : [])]}
                        />}
                        {action === 'role' && <TextField select size="small" label="Vai trò mới" value={role} onChange={(event) => setRole(event.target.value)}>
                            {Object.entries(ROLES).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
                        </TextField>}
                        {action === 'role' && role === 'admin' && <Alert severity="warning">Người này sẽ ngang quyền với bạn. Muốn hạ quyền sau đó phải chạy lệnh trên server.</Alert>}
                        <TextField
                            label="Lý do" multiline minRows={3} value={reason} onChange={(event) => setReason(event.target.value)} autoFocus required
                            slotProps={{ htmlInput: { maxLength: 500 } }}
                            helperText={['revoke_sessions', 'role', 'unban', 'unmute'].includes(action) ? 'Ít nhất 5 ký tự, chỉ lưu trong nhật ký.' : 'Ít nhất 5 ký tự. Người này sẽ đọc được.'}
                        />
                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={onClose} disabled={busy}>Hủy</Button>
                    <Button type="submit" variant="contained" color={DANGER.includes(action) ? 'error' : 'primary'} disabled={busy || !isReady}>{ACTIONS[action]}</Button>
                </DialogActions>
            </form>
        </Dialog>
    )
}
