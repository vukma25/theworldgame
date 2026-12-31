import { useSelector, useDispatch } from 'react-redux'
import { Box, Button } from '@mui/material'
import BadgeAvatar from '../../../Components/BadgeAvatar/BadgeAvatar'
import { handleFriendRequest } from '../../../redux/features/user'

export default function Friend({ title, content, reveal }) {
    const { user: { _id } } = useSelector((state) => state.auth)
    const dispatch = useDispatch()

    function handleRequest(user, response) {
        dispatch(handleFriendRequest({
            userId: _id,
            id: user,
            response
        }))
    }

    return (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, p: 2, borderBottom: '1px solid var(--ink-200)' }}>
            <BadgeAvatar username={reveal.username} src={reveal.avatar} frame={reveal.frame} sx={{ width: 40, height: 40 }} />
            <Box sx={{ flex: '1 1 18rem', minWidth: 0, overflowWrap: 'anywhere' }}>
                <strong>{title}</strong>
                <Box sx={{ fontSize: 'var(--fs-base)', color: 'var(--ink-500)' }}>{content}</Box>
            </Box>
            <Button variant="contained" onClick={() => handleRequest(reveal.user, 'accept')}>Chấp nhận</Button>
            <Button variant="outlined" onClick={() => handleRequest(reveal.user, 'reject')}>Từ chối</Button>
        </Box>
    )
}
