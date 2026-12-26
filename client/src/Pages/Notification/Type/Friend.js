import { useSelector, useDispatch } from 'react-redux'
import { Avatar, Box, Button } from '@mui/material'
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
            <Avatar src={reveal.avatar} alt={reveal.username} />
            <Box sx={{ flex: '1 1 18rem', minWidth: 0, overflowWrap: 'anywhere' }}>
                <strong>{title}</strong>
                <Box sx={{ fontSize: 'var(--fs-base)', color: 'var(--ink-500)' }}>{content}</Box>
            </Box>
            <Button variant="contained" onClick={() => handleRequest(reveal.user, 'accept')}>Chấp nhận</Button>
            <Button variant="outlined" onClick={() => handleRequest(reveal.user, 'reject')}>Từ chối</Button>
        </Box>
    )
}
