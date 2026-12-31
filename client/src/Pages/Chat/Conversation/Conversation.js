import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'
import { Box, Button, CircularProgress, IconButton, Tooltip, Typography } from '@mui/material'
import { ArrowBack, InfoOutlined } from '@mui/icons-material'
import BadgeAvatar from '../../../Components/BadgeAvatar/BadgeAvatar'
import { useOnline } from '../../../hook/useOnline'
import { describeConversation, loadLatest, loadOlder, markRead, selectChat } from '../../../redux/features/chat'
import GroupInfo from '../Group/GroupInfo'
import { useNotice } from '../notice'
import Composer from './Composer'
import MessageList from './MessageList'
import PinnedBar from './PinnedBar'

const isMedia = (type) => type.startsWith('image/') || type.startsWith('video/')

export default function Conversation({ conversation }) {
    const { _id: id, type, unreadCount, memberCount, pinnedMessage } = conversation
    const dispatch = useDispatch()
    const store = useStore()
    const notify = useNotice()
    const isOnline = useOnline()
    const myId = useSelector((state) => state.auth.user._id)
    const room = useSelector((state) => state.chat.rooms[id])
    const { name, avatar, frame, otherId } = describeConversation(conversation, myId)
    const composerRef = useRef(null)
    const listRef = useRef(null)
    const [showInfo, setShowInfo] = useState(false)
    const [dragging, setDragging] = useState(false)

    useEffect(() => { dispatch(loadLatest(id)) }, [dispatch, id])

    // Chỉ đánh dấu đã đọc khi tab đang mở, và gom nhiều tin đến dồn dập vào một yêu cầu.
    useEffect(() => {
        if (!unreadCount || !room?.loaded) return
        let timer
        const schedule = () => {
            clearTimeout(timer)
            if (document.visibilityState === 'visible') timer = setTimeout(() => dispatch(markRead(id)), 400)
        }
        schedule()
        document.addEventListener('visibilitychange', schedule)
        return () => {
            clearTimeout(timer)
            document.removeEventListener('visibilitychange', schedule)
        }
    }, [dispatch, id, unreadCount, room?.loaded])

    const jumpTo = useCallback(async (messageId) => {
        const current = () => store.getState().chat.rooms[id]
        while (current() && !current().messages.some(({ _id }) => _id === messageId)) {
            const result = current().hasMore && await dispatch(loadOlder(id))
            if (!result || result.error) {
                notify('Không tải được tin nhắn đã ghim')
                return
            }
        }
        listRef.current?.reveal(messageId)
    }, [dispatch, id, notify, store])

    function onDragOver(event) {
        if (![...event.dataTransfer.items].some(({ kind, type: mime }) => kind === 'file' && isMedia(mime))) return
        event.preventDefault()
        setDragging(true)
    }
    function onDrop(event) {
        if (!dragging) return
        event.preventDefault()
        setDragging(false)
        composerRef.current?.addFiles([...event.dataTransfer.files])
    }

    const subtitle = type === 'private' ? (isOnline(otherId) ? 'Đang hoạt động' : 'Ngoại tuyến') : `${memberCount} thành viên`

    return (
        <Box
            onDragOver={onDragOver} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }} onDrop={onDrop}
            sx={{ position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}
        >
            <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, height: 64, flexShrink: 0, borderBottom: '1px solid var(--ink-200)' }}>
                <IconButton aria-label="Danh sách đoạn chat" onClick={() => dispatch(selectChat(null))} sx={{ display: { md: 'none' }, ml: -1 }}><ArrowBack /></IconButton>
                <BadgeAvatar username={name} src={avatar} frame={frame} online={isOnline(otherId)} id={otherId} sx={{ width: 40, height: 40, fontSize: 'var(--fs-base)', cursor: otherId ? 'pointer' : 'default' }} />
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                    <Typography component="h2" noWrap sx={{ fontSize: 'var(--fs-md)', fontWeight: 600, lineHeight: 1.3 }}>{name}</Typography>
                    <Typography noWrap sx={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-500)' }}>{subtitle}</Typography>
                </Box>
                {type === 'group' && <Tooltip title="Thông tin nhóm">
                    <IconButton aria-label="Thông tin nhóm" color="primary" onClick={() => setShowInfo(true)}><InfoOutlined /></IconButton>
                </Tooltip>}
            </Box>
            {pinnedMessage.length > 0 && <PinnedBar conversationId={id} messages={pinnedMessage} onJump={jumpTo} />}

            {room?.loaded || room?.messages.length ? (
                <MessageList ref={listRef} conversation={conversation} room={room} myId={myId} onEdit={(message) => composerRef.current?.edit(message)} />
            ) : (
                <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, fontSize: 'var(--fs-base)' }}>
                    {room?.error
                        ? <>{room.error}<Button onClick={() => dispatch(loadLatest(id))}>Thử lại</Button></>
                        : <CircularProgress size={28} aria-label="Đang tải tin nhắn" />}
                </Box>
            )}
            <Composer ref={composerRef} conversationId={id} onSent={() => listRef.current?.toBottom()} />

            {dragging && <Box sx={{
                position: 'absolute', inset: 8, zIndex: 5, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
                border: '2px dashed var(--brand-secondary)', borderRadius: 3, bgcolor: 'rgba(238,242,255,.92)', fontWeight: 600, color: 'var(--brand-secondary)'
            }}>Thả ảnh hoặc video vào đây</Box>}
            {showInfo && <GroupInfo conversation={conversation} onClose={() => setShowInfo(false)} />}
        </Box>
    )
}
