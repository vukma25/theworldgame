import { useState } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, Stack, TextField } from '@mui/material'
import api from '../../lib/api'
import { errorMessage } from '../../features/auth/authApi'
import { CATEGORIES } from './categories'

const MIN_DETAIL = 5

/**
 * `subject` là { kind: 'message', conversationId, messageId } hoặc { kind: 'user', userId }.
 * `hidden` là những lý do không hợp với nội dung đang báo.
 */
export default function ReportDialog({ subject, title, note, hidden = [], initialCategory = '', initialDetail = '', onClose }) {
    const [category, setCategory] = useState(initialCategory)
    const [detail, setDetail] = useState(initialDetail)
    const [state, setState] = useState({ busy: false, done: false, error: '' })
    const isOther = category === 'other'
    const isReady = category && (!isOther || detail.trim().length >= MIN_DETAIL)

    async function submit(event) {
        event.preventDefault()
        setState({ busy: true, done: false, error: '' })
        try {
            await api.post('/report', { ...subject, category, detail: detail.trim() })
            setState({ busy: false, done: true, error: '' })
        } catch (failure) {
            setState({ busy: false, done: false, error: errorMessage(failure) })
        }
    }

    if (state.done) return (
        <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle>Đã gửi báo cáo</DialogTitle>
            <DialogContent><p>Cảm ơn bạn. Chúng tôi sẽ xem xét và báo lại trong mục thông báo. Người bị báo cáo không biết ai đã báo.</p></DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}><Button variant="contained" onClick={onClose} autoFocus>Đóng</Button></DialogActions>
        </Dialog>
    )
    return (
        <Dialog open onClose={state.busy ? undefined : onClose} maxWidth="xs" fullWidth>
            <form onSubmit={submit}>
                <DialogTitle>{title}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2}>
                        {note && <p>{note}</p>}
                        <RadioGroup aria-label="Lý do báo cáo" value={category} onChange={(event) => setCategory(event.target.value)}>
                            {Object.entries(CATEGORIES).filter(([key]) => !hidden.includes(key)).map(([key, label]) => (
                                <FormControlLabel key={key} value={key} control={<Radio size="small" />} label={label} />
                            ))}
                        </RadioGroup>
                        <TextField
                            label={isOther ? 'Mô tả vấn đề' : 'Mô tả thêm (không bắt buộc)'} multiline minRows={2} required={isOther}
                            value={detail} onChange={(event) => setDetail(event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 500 } }} helperText={isOther ? `Ít nhất ${MIN_DETAIL} ký tự.` : undefined}
                        />
                        {state.error && <Alert severity="error">{state.error}</Alert>}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={onClose} disabled={state.busy}>Hủy</Button>
                    <Button type="submit" variant="contained" color="error" disabled={state.busy || !isReady}>Gửi báo cáo</Button>
                </DialogActions>
            </form>
        </Dialog>
    )
}
