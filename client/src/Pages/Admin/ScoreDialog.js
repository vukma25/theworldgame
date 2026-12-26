import { useState } from 'react'
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, TextField } from '@mui/material'
import { errorMessage } from '../../features/auth/authApi'

/** Xác nhận một thao tác với thành tích. `action`: { title, text, submit, danger?, refund?, run(body) }. */
export default function ScoreDialog({ action, onClose }) {
    const { title, text, submit: submitLabel, danger, refund: hasRefund, run } = action
    const [reason, setReason] = useState('')
    const [refund, setRefund] = useState(true)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    async function submit(event) {
        event.preventDefault()
        setBusy(true)
        setError('')
        try {
            await run({ reason: reason.trim(), ...(hasRefund && { refund }) })
        } catch (failure) {
            setError(errorMessage(failure))
            setBusy(false)
        }
    }

    return (
        <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
            <form onSubmit={submit}>
                <DialogTitle>{title}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2}>
                        <p>{text}</p>
                        {hasRefund && <FormControlLabel
                            label="Hủy luôn các trận người này thắng để trả điểm cho đối thủ"
                            control={<Checkbox checked={refund} onChange={(event) => setRefund(event.target.checked)} />}
                        />}
                        <TextField
                            label="Lý do" multiline minRows={3} autoFocus required value={reason} onChange={(event) => setReason(event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 500 } }}
                            helperText={danger ? 'Ít nhất 5 ký tự. Người này sẽ đọc được.' : 'Ít nhất 5 ký tự, chỉ lưu trong nhật ký.'}
                        />
                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={onClose} disabled={busy}>Đóng</Button>
                    <Button type="submit" variant="contained" color={danger ? 'error' : 'primary'} disabled={busy || reason.trim().length < 5}>{submitLabel}</Button>
                </DialogActions>
            </form>
        </Dialog>
    )
}
