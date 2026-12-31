import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { Alert, Avatar, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import AvatarFrame from '../../Components/AvatarFrame/AvatarFrame'
import { errorMessage } from '../../features/auth/authApi'
import api from '../../lib/api'
import { setBlocked } from '../../redux/features/user'

/** Danh sách người đã chặn, bỏ chặn từng người. */
export default function BlockedPeople({ onClose }) {
    const dispatch = useDispatch()
    const [people, setPeople] = useState(null)
    const [error, setError] = useState(null)
    const [busyId, setBusyId] = useState(null)

    useEffect(() => {
        api.get('/user/blocked').then(({ data }) => setPeople(data.users), (reason) => setError(errorMessage(reason)))
    }, [])

    const unblock = (userId) => {
        setBusyId(userId)
        setError(null)
        dispatch(setBlocked({ userId, blocked: false })).unwrap()
            .then(() => setPeople((list) => list.filter(({ _id }) => _id !== userId)), setError)
            .finally(() => setBusyId(null))
    }

    return (
        <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle>Người đã chặn</DialogTitle>
            <DialogContent>
                {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
                {!people && !error && <Box sx={{ textAlign: 'center', py: 3 }}><CircularProgress aria-label="Đang tải" /></Box>}
                {people?.length === 0 && <p style={{ color: 'var(--ink-500)' }}>Bạn chưa chặn ai.</p>}
                {people?.map(({ _id, username, avatar, frame }) => (
                    <Box key={_id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1 }}>
                        <AvatarFrame frame={frame}><Avatar src={avatar} alt="">{username[0]}</Avatar></AvatarFrame>
                        <Box sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere', fontWeight: 600 }}>{username}</Box>
                        <Button variant="outlined" size="small" sx={{ flexShrink: 0 }} disabled={busyId === _id} onClick={() => unblock(_id)}>Bỏ chặn</Button>
                    </Box>
                ))}
            </DialogContent>
            <DialogActions><Button onClick={onClose}>Đóng</Button></DialogActions>
        </Dialog>
    )
}
