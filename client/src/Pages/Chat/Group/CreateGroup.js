import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { GROUP_MEMBERS_MAX, GROUP_NAME_MAX, cleanGroupName } from '../../../lib/userInput'
import { createGroup } from '../../../redux/features/chat'
import FriendPicker from './FriendPicker'

export default function CreateGroup({ onClose }) {
    const dispatch = useDispatch()
    const [name, setName] = useState('')
    const [members, setMembers] = useState([])
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState(null)

    const { error: nameError } = cleanGroupName(name)
    const tooMany = members.length > GROUP_MEMBERS_MAX - 1

    async function submit(event) {
        event.preventDefault()
        setSaving(true)
        setError(null)
        try {
            await dispatch(createGroup({ name, members })).unwrap()
            onClose()
        } catch (reason) {
            setError(reason)
            setSaving(false)
        }
    }

    return (
        <Dialog open onClose={onClose} maxWidth="xs" fullWidth slotProps={{ paper: { component: 'form', onSubmit: submit } }}>
            <DialogTitle>Tạo nhóm</DialogTitle>
            <DialogContent>
                <TextField
                    autoFocus fullWidth margin="dense" label="Tên nhóm" value={name} onChange={(e) => setName(e.target.value)}
                    error={Boolean(name && nameError)} helperText={(name && nameError) || `${name.length}/${GROUP_NAME_MAX}`} sx={{ mb: 1 }}
                />
                <FriendPicker selected={members} onChange={setMembers} />
                {tooMany && <Alert severity="warning">Nhóm tối đa {GROUP_MEMBERS_MAX} người.</Alert>}
                {error && <Alert severity="error">{error}</Alert>}
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
                <Button onClick={onClose}>Hủy</Button>
                <Button type="submit" variant="contained" loading={saving} disabled={Boolean(nameError) || members.length < 2 || tooMany}>
                    {members.length < 2 ? 'Chọn ít nhất 2 người' : `Tạo nhóm (${members.length + 1})`}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
