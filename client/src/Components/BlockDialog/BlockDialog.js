import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import { setBlocked } from '../../redux/features/user'

/** Hỏi lại trước khi chặn. `person` là { _id, username }. */
export default function BlockDialog({ person, onClose }) {
    const dispatch = useDispatch()
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(null)

    const block = () => {
        setBusy(true)
        setError(null)
        dispatch(setBlocked({ userId: person._id, blocked: true })).unwrap().then(onClose, (reason) => {
            setError(reason)
            setBusy(false)
        })
    }

    return (
        <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle sx={{ overflowWrap: 'anywhere' }}>Chặn {person.username}?</DialogTitle>
            <DialogContent sx={{ fontSize: 'var(--fs-base)' }}>
                <ul style={{ margin: 0, paddingLeft: '2rem', lineHeight: 1.7 }}>
                    <li>Hai bạn không còn là bạn bè, chat riêng bị xóa.</li>
                    <li>Người này không tìm thấy bạn, không xem được hồ sơ và không gửi được lời mời kết bạn.</li>
                    <li>Hai bạn không được ghép trận với nhau.</li>
                    <li>Trong nhóm chung, tin nhắn của họ được ẩn đi với bạn.</li>
                </ul>
                <p style={{ marginTop: '1.2rem' }}>Họ không được báo là bị chặn. Nếu cần tố cáo tin nhắn, hãy báo cáo trước khi chặn.</p>
                {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Hủy</Button>
                <Button variant="contained" color="error" disabled={busy} onClick={block}>Chặn</Button>
            </DialogActions>
        </Dialog>
    )
}
