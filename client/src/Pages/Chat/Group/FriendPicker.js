import { useEffect, useState } from 'react'
import { Box, Button, Checkbox, CircularProgress, InputBase, List, ListItemButton, Typography } from '@mui/material'
import BadgeAvatar from '../../../Components/BadgeAvatar/BadgeAvatar'
import { errorMessage } from '../../../features/auth/authApi'
import api from '../../../lib/api'

/** Chọn nhiều người trong danh sách bạn bè. `exclude` là những người đã ở trong nhóm. */
export default function FriendPicker({ selected, onChange, exclude = [] }) {
    const [friends, setFriends] = useState(null)
    const [error, setError] = useState(null)
    const [attempt, setAttempt] = useState(0)
    const [query, setQuery] = useState('')

    useEffect(() => {
        let active = true
        setError(null)
        api.get('/user/fetchMe/detail').then(
            ({ data }) => { if (active) setFriends(data.user.friends) },
            (reason) => { if (active) setError(errorMessage(reason)) }
        )
        return () => { active = false }
    }, [attempt])

    if (error) return <Box sx={{ fontSize: 'var(--fs-base)', py: 2 }}>{error} <Button onClick={() => setAttempt((n) => n + 1)}>Thử lại</Button></Box>
    if (!friends) return <Box sx={{ textAlign: 'center', p: 3 }}><CircularProgress size={24} /></Box>

    const available = friends.filter(({ _id }) => !exclude.includes(_id))
    if (!available.length) return <Typography sx={{ fontSize: 'var(--fs-base)', py: 2, color: 'var(--ink-500)' }}>Không còn người bạn nào để chọn.</Typography>

    const text = query.trim().toLowerCase()
    const toggle = (id) => onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id])

    return (
        <Box>
            <InputBase
                fullWidth value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bạn bè"
                inputProps={{ 'aria-label': 'Tìm bạn bè' }} sx={{ fontSize: 'var(--fs-base)', height: 38, px: 1.5, bgcolor: 'var(--ink-100)', borderRadius: 5 }}
            />
            <List sx={{ maxHeight: 280, overflowY: 'auto' }}>
                {available.filter(({ username }) => username.toLowerCase().includes(text)).map(({ _id, username, avatar, frame }) => (
                    <ListItemButton key={_id} onClick={() => toggle(_id)} sx={{ gap: 1.5, px: 1, py: .5, borderRadius: 2 }}>
                        <BadgeAvatar username={username} src={avatar} frame={frame} sx={{ width: 36, height: 36, fontSize: 'var(--fs-base)' }} />
                        <Typography noWrap sx={{ flexGrow: 1, fontSize: 'var(--fs-base)' }}>{username}</Typography>
                        <Checkbox checked={selected.includes(_id)} tabIndex={-1} disableRipple slotProps={{ input: { 'aria-label': username } }} />
                    </ListItemButton>
                ))}
            </List>
        </Box>
    )
}
