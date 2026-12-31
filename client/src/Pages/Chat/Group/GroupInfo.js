import { useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
    Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField, Tooltip, Typography
} from '@mui/material'
import { Close, Logout, PersonAdd, PersonRemove, PhotoCamera } from '@mui/icons-material'
import BadgeAvatar from '../../../Components/BadgeAvatar/BadgeAvatar'
import { checkFile } from '../../../lib/checkFile'
import { useOnline } from '../../../hook/useOnline'
import { GROUP_NAME_MAX, IMAGE_TYPES, cleanGroupName } from '../../../lib/userInput'
import { addGroupMembers, changeGroupAvatar, leaveGroup, removeGroupMember, renameGroup } from '../../../redux/features/chat'
import FriendPicker from './FriendPicker'

export default function GroupInfo({ conversation, onClose }) {
    const { _id: id, name, avatar, owner, members } = conversation
    const dispatch = useDispatch()
    const myId = useSelector((state) => state.auth.user._id)
    const isOnline = useOnline()
    const fileRef = useRef(null)
    const [draft, setDraft] = useState(name)
    const [busy, setBusy] = useState(null)
    const [error, setError] = useState(null)
    const [adding, setAdding] = useState(false)
    const [picked, setPicked] = useState([])
    const [confirm, setConfirm] = useState(null)

    const { value: cleanName, error: nameError } = cleanGroupName(draft)

    async function run(label, action) {
        setBusy(label)
        setError(null)
        try {
            await dispatch(action).unwrap()
            return true
        } catch (reason) {
            setError(reason)
            return false
        } finally {
            setBusy(null)
        }
    }

    async function pickAvatar(event) {
        const input = event.target
        const file = input.files[0]
        const problem = file && await checkFile(file, { imagesOnly: true })
        input.value = ''
        if (problem) setError(problem)
        else if (file) run('avatar', changeGroupAvatar({ id, file }))
    }

    async function add() {
        if (await run('add', addGroupMembers({ id, members: picked }))) {
            setAdding(false)
            setPicked([])
        }
    }

    async function confirmed() {
        const { userId } = confirm
        setConfirm(null)
        if (userId) await run('remove', removeGroupMember({ id, userId }))
        else await run('leave', leaveGroup(id))
    }

    return (
        <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ flexGrow: 1 }}>{adding ? 'Thêm thành viên' : 'Thông tin nhóm'}</Box>
                <IconButton aria-label="Đóng" onClick={onClose}><Close /></IconButton>
            </DialogTitle>
            {adding ? <>
                <DialogContent>
                    <Typography sx={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-500)', mb: 1 }}>Thành viên mới xem được cả tin nhắn cũ của nhóm.</Typography>
                    <FriendPicker selected={picked} onChange={setPicked} exclude={members.map(({ _id }) => _id)} />
                    {error && <Alert severity="error">{error}</Alert>}
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => { setAdding(false); setError(null) }}>Quay lại</Button>
                    <Button variant="contained" loading={busy === 'add'} disabled={!picked.length} onClick={add}>Thêm ({picked.length})</Button>
                </DialogActions>
            </> : <>
                <DialogContent>
                    <Box sx={{ position: 'relative', width: 96, mx: 'auto', mb: 2 }}>
                        <BadgeAvatar username={name} src={avatar} sx={{ width: 96, height: 96, fontSize: 32 }} />
                        <Tooltip title="Đổi ảnh nhóm">
                            <IconButton
                                aria-label="Đổi ảnh nhóm" onClick={() => fileRef.current.click()} disabled={Boolean(busy)}
                                sx={{ position: 'absolute', right: -6, bottom: -6, bgcolor: 'white', boxShadow: 2, '&:hover, &.Mui-disabled': { bgcolor: 'var(--ink-100)' } }}
                            >
                                {busy === 'avatar' ? <CircularProgress size={20} /> : <PhotoCamera sx={{ fontSize: 20 }} />}
                            </IconButton>
                        </Tooltip>
                        <input ref={fileRef} type="file" hidden accept={IMAGE_TYPES.join(',')} onChange={pickAvatar} />
                    </Box>
                    <Box component="form" onSubmit={(e) => { e.preventDefault(); run('name', renameGroup({ id, name: cleanName })) }} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mb: 2 }}>
                        <TextField
                            fullWidth size="small" label="Tên nhóm" value={draft} onChange={(e) => setDraft(e.target.value)} sx={{ mt: .5 }}
                            error={Boolean(nameError)} helperText={nameError ?? `${draft.length}/${GROUP_NAME_MAX}`}
                        />
                        <Button type="submit" variant="contained" sx={{ mt: .5, height: 40 }} loading={busy === 'name'} disabled={Boolean(nameError) || cleanName === name}>Lưu</Button>
                    </Box>
                    {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Typography sx={{ flexGrow: 1, fontWeight: 600, fontSize: 'var(--fs-base)' }}>Thành viên ({members.length})</Typography>
                        <Button startIcon={<PersonAdd />} onClick={() => { setAdding(true); setError(null) }}>Thêm</Button>
                    </Box>
                    {members.map(({ _id, username, avatar: photo, frame }) => (
                        <Box key={_id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: .75 }}>
                            <BadgeAvatar username={username} src={photo} frame={frame} online={isOnline(_id)} sx={{ width: 36, height: 36, fontSize: 'var(--fs-base)' }} />
                            <Typography noWrap sx={{ fontSize: 'var(--fs-base)' }}>{username}{_id === myId && ' (bạn)'}</Typography>
                            {_id === owner && <Chip label="Chủ nhóm" size="small" />}
                            {owner === myId && _id !== myId && <Tooltip title="Mời ra khỏi nhóm">
                                <IconButton
                                    aria-label={`Mời ${username} ra khỏi nhóm`} sx={{ ml: 'auto' }} disabled={Boolean(busy)}
                                    onClick={() => setConfirm({ userId: _id, text: `Mời ${username} ra khỏi nhóm?` })}
                                ><PersonRemove sx={{ fontSize: 20 }} /></IconButton>
                            </Tooltip>}
                        </Box>
                    ))}
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button
                        color="error" startIcon={<Logout />} disabled={Boolean(busy)}
                        onClick={() => setConfirm({
                            text: members.length === 1 ? 'Bạn là người cuối cùng. Rời đi sẽ xóa nhóm cùng toàn bộ tin nhắn.' : 'Rời khỏi nhóm này?'
                        })}
                    >Rời nhóm</Button>
                </DialogActions>
            </>}
            <Dialog open={Boolean(confirm)} onClose={() => setConfirm(null)}>
                <DialogContent sx={{ fontSize: 'var(--fs-base)' }}>{confirm?.text}</DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirm(null)}>Hủy</Button>
                    <Button color="error" variant="contained" onClick={confirmed}>Đồng ý</Button>
                </DialogActions>
            </Dialog>
        </Dialog>
    )
}
