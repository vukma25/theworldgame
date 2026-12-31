import { useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import moment from 'moment/moment'
import { Badge, Box, Button, IconButton, InputBase, List, ListItemButton, Skeleton, Tooltip, Typography } from '@mui/material'
import { GroupAdd, Search } from '@mui/icons-material'
import BadgeAvatar from '../../../Components/BadgeAvatar/BadgeAvatar'
import { useOnline } from '../../../hook/useOnline'
import { describeConversation, loadConversations, selectChat, selectSortedConversations } from '../../../redux/features/chat'
import CreateGroup from '../Group/CreateGroup'

const KIND = { image: 'đã gửi một ảnh', video: 'đã gửi một video' }

/** Dòng tóm tắt tin cuối: "Bạn: ...", "An: ..." trong nhóm. */
function summarize({ lastMessage, members, type }, myId, blackList = []) {
    if (!lastMessage) return 'Chưa có tin nhắn'
    const { sender, contentType, content } = lastMessage
    const isMine = sender === myId
    if (contentType !== 'system' && blackList.includes(sender)) return 'Tin nhắn từ người bạn đã chặn'
    const name = isMine ? 'Bạn' : members.find(({ _id }) => _id === sender)?.username
    if (contentType === 'system') return `${name ?? 'Một thành viên'} ${content}`
    if (KIND[contentType]) return `${name ?? 'Một thành viên'} ${KIND[contentType]}`
    return (isMine || type !== 'private') && name ? `${name}: ${content}` : content
}

const shortTime = (date) => {
    const time = moment(date)
    if (time.isSame(moment(), 'day')) return time.format('HH:mm')
    return time.format(time.isSame(moment(), 'year') ? 'DD/MM' : 'DD/MM/YY')
}

function ConversationItem({ conversation, myId, selected, isOnline }) {
    const dispatch = useDispatch()
    const { name, avatar, frame, otherId } = describeConversation(conversation, myId)
    const blackList = useSelector((state) => state.auth.user?.blackList)
    const { unreadCount, lastMessage } = conversation

    return (
        <ListItemButton
            selected={selected} onClick={() => dispatch(selectChat(conversation._id))}
            sx={{ gap: 1.5, mx: 1, my: .25, px: 1.5, py: 1, borderRadius: 2, '&.Mui-selected': { bgcolor: 'var(--secondary-soft)' } }}
        >
            <BadgeAvatar username={name} src={avatar} frame={frame} online={isOnline(otherId)} sx={{ width: 44, height: 44, fontSize: 'var(--fs-md)' }} />
            <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                    <Typography noWrap sx={{ flexGrow: 1, fontSize: 'var(--fs-base)', fontWeight: unreadCount ? 700 : 500 }}>{name}</Typography>
                    {lastMessage && <Box component="time" sx={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-500)' }}>{shortTime(lastMessage.sentAt)}</Box>}
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography noWrap sx={{ flexGrow: 1, fontSize: 'var(--fs-sm)', color: unreadCount ? 'var(--ink-900)' : 'var(--ink-500)', fontWeight: unreadCount ? 600 : 400 }}>
                        {summarize(conversation, myId, blackList)}
                    </Typography>
                    <Badge badgeContent={unreadCount} max={99} color="primary" sx={{ mr: 1.25, '& .MuiBadge-badge': { fontSize: 'var(--fs-xs)' } }} />
                </Box>
            </Box>
        </ListItemButton>
    )
}

export default function ChatSidebar() {
    const dispatch = useDispatch()
    const myId = useSelector((state) => state.auth.user._id)
    const { listStatus, selectedId } = useSelector((state) => state.chat)
    const conversations = useSelector(selectSortedConversations)
    const isOnline = useOnline()
    const [query, setQuery] = useState('')
    const [creating, setCreating] = useState(false)

    const shown = useMemo(() => {
        const text = query.trim().toLowerCase()
        return text ? conversations.filter((item) => describeConversation(item, myId).name.toLowerCase().includes(text)) : conversations
    }, [conversations, query, myId])

    return (
        <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: .5, pl: 2, pr: 1, height: 64, flexShrink: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, px: 1.5, bgcolor: 'var(--ink-100)', borderRadius: 5 }}>
                    <Search sx={{ fontSize: 20, color: 'var(--ink-500)' }} />
                    <InputBase
                        fullWidth value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm cuộc trò chuyện"
                        inputProps={{ 'aria-label': 'Tìm cuộc trò chuyện' }} sx={{ fontSize: 'var(--fs-base)', height: 40 }}
                    />
                </Box>
                <Tooltip title="Tạo nhóm"><IconButton aria-label="Tạo nhóm" color="primary" onClick={() => setCreating(true)}><GroupAdd /></IconButton></Tooltip>
            </Box>
            <Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
                {(listStatus === 'idle' || listStatus === 'loading') && [1, 2, 3, 4].map((key) => (
                    <Box key={key} sx={{ display: 'flex', gap: 1.5, px: 2.5, py: 1 }}>
                        <Skeleton variant="circular" width={44} height={44} />
                        <Box sx={{ flexGrow: 1 }}><Skeleton width="50%" height={22} /><Skeleton width="80%" /></Box>
                    </Box>
                ))}
                {listStatus === 'error' && <Box sx={{ textAlign: 'center', p: 3, fontSize: 'var(--fs-base)' }}>
                    Không tải được danh sách.
                    <Button onClick={() => dispatch(loadConversations())}>Thử lại</Button>
                </Box>}
                {listStatus === 'ready' && shown.length === 0 && <Typography sx={{ textAlign: 'center', p: 3, fontSize: 'var(--fs-base)', color: 'var(--ink-500)' }}>
                    {query ? 'Không tìm thấy' : 'Chưa có cuộc trò chuyện nào. Kết bạn để bắt đầu nhắn tin.'}
                </Typography>}
                <List disablePadding>
                    {shown.map((conversation) => (
                        <ConversationItem
                            key={conversation._id} conversation={conversation} myId={myId}
                            selected={conversation._id === selectedId} isOnline={isOnline}
                        />
                    ))}
                </List>
            </Box>
            {creating && <CreateGroup onClose={() => setCreating(false)} />}
        </>
    )
}
