import { useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { Alert, Box, Snackbar, Typography } from '@mui/material'
import { ForumOutlined } from '@mui/icons-material'
import { loadConversations, openPrivateChat, selectCurrent } from '../../redux/features/chat'
import { NoticeContext } from './notice'
import ChatSidebar from './Sidebar/ChatSidebar'
import Conversation from './Conversation/Conversation'

export default function Chat() {
    const dispatch = useDispatch()
    const current = useSelector(selectCurrent)
    const [params, setParams] = useSearchParams()
    const [notice, setNotice] = useState({ open: false, text: '' })
    const friendId = params.get('user')

    const notify = useMemo(() => (text) => setNotice({ open: true, text }), [])

    useEffect(() => { dispatch(loadConversations()) }, [dispatch])

    // /chat?user=<id>: mở thẳng chat với một người bạn, dùng cho nút Chat ở trang hồ sơ
    useEffect(() => {
        if (!friendId) return
        setParams({}, { replace: true })
        dispatch(openPrivateChat(friendId)).unwrap().catch(notify)
    }, [friendId, dispatch, setParams, notify])

    const closeNotice = (event, reason) => { if (reason !== 'clickaway') setNotice((old) => ({ ...old, open: false })) }

    return (
        <NoticeContext.Provider value={notify}>
            <Box sx={{ display: 'flex', height: 'var(--view-h)', bgcolor: 'white', color: 'var(--ink-900)', fontSize: 'var(--fs-base)' }}>
                <Box component="aside" sx={{
                    width: { xs: '100%', md: 340 }, flexShrink: 0, borderRight: '1px solid var(--ink-200)',
                    display: { xs: current ? 'none' : 'flex', md: 'flex' }, flexDirection: 'column'
                }}>
                    <ChatSidebar />
                </Box>
                <Box component="main" sx={{
                    flexGrow: 1, minWidth: 0, display: { xs: current ? 'flex' : 'none', md: 'flex' }, flexDirection: 'column'
                }}>
                    {current ? <Conversation key={current._id} conversation={current} /> : (
                        <Box sx={{ m: 'auto', textAlign: 'center', color: 'var(--ink-500)' }}>
                            <ForumOutlined sx={{ fontSize: 56, color: 'var(--secondary-border)' }} />
                            <Typography>Chọn một cuộc trò chuyện để bắt đầu</Typography>
                        </Box>
                    )}
                </Box>
            </Box>
            <Snackbar open={notice.open} autoHideDuration={5000} onClose={closeNotice} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
                <Alert severity="error" variant="filled" onClose={closeNotice}>{notice.text}</Alert>
            </Snackbar>
        </NoticeContext.Provider>
    )
}
