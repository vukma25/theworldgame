import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import useInfiniteScroll from 'react-infinite-scroll-hook'
import moment from 'moment/moment'
import {
    Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, Divider, Fab, ListItemIcon, Menu, MenuItem
} from '@mui/material'
import { Block, ContentCopy, Delete, Edit, FlagOutlined, KeyboardArrowDown, PushPin } from '@mui/icons-material'
import BlockDialog from '../../../Components/BlockDialog/BlockDialog'
import MediaViewer from '../../../Components/MediaViewer/MediaViewer'
import ReportDialog from '../../../Components/ReportDialog/ReportDialog'
import { isOwnMedia } from '../../../lib/media'
import { deleteMessage, loadOlder, setPinned } from '../../../redux/features/chat'
import MessageItem, { PendingItem } from '../Message/MessageItem'
import { useNotice } from '../notice'

const NOBODY = []
const GROUP_GAP = 5 * 60 * 1000
const NEAR_BOTTOM = 200

const dayLabel = (date) => {
    const day = moment(date)
    if (day.isSame(moment(), 'day')) return 'Hôm nay'
    if (day.isSame(moment().subtract(1, 'day'), 'day')) return 'Hôm qua'
    return day.format('DD/MM/YYYY')
}

/** Đánh dấu đầu ngày mới và tin liền nhau của cùng một người (để ẩn bớt tên, ảnh). */
const layout = (messages) => messages.map((message, index) => {
    const previous = messages[index - 1]
    const newDay = !previous || new Date(previous.sentAt).toDateString() !== new Date(message.sentAt).toDateString()
    const continues = !newDay && previous.contentType !== 'system' && previous.sender?._id === message.sender?._id
        && new Date(message.sentAt) - new Date(previous.sentAt) < GROUP_GAP
    return { message, day: newDay ? dayLabel(message.sentAt) : null, continues }
})

const MessageList = forwardRef(function MessageList({ conversation, room, myId, onEdit }, ref) {
    const { _id: conversationId, type } = conversation
    const { messages, hasMore, loadingOlder, error } = room
    const dispatch = useDispatch()
    const notify = useNotice()
    const allPending = useSelector((state) => state.chat.pending)
    const pending = useMemo(() => allPending.filter((item) => item.conversationId === conversationId), [allPending, conversationId])
    const scrollRef = useRef(null)
    const [away, setAway] = useState(false)
    const [highlight, setHighlight] = useState(null)
    const [viewing, setViewing] = useState(null)
    const [menu, setMenu] = useState({ anchor: null, message: null })
    const [deleting, setDeleting] = useState(null)
    const blackList = useSelector((state) => state.auth.user?.blackList) ?? NOBODY
    const [blocking, setBlocking] = useState(null)
    const [reporting, setReporting] = useState(null)

    const [sentinelRef, { rootRef }] = useInfiniteScroll({
        loading: loadingOlder,
        hasNextPage: hasMore,
        onLoadMore: () => dispatch(loadOlder(conversationId)),
        disabled: Boolean(error),
        rootMargin: '400px 0px 0px 0px'
    })
    const setScroller = useCallback((node) => {
        scrollRef.current = node
        rootRef(node)
    }, [rootRef])

    useImperativeHandle(ref, () => ({
        toBottom: () => scrollRef.current?.scrollTo({ top: 0 }),
        reveal: (id) => {
            document.getElementById(`message-${id}`)?.scrollIntoView({ block: 'center' })
            setHighlight(id)
        }
    }), [])

    useEffect(() => {
        if (!highlight) return
        const timer = setTimeout(() => setHighlight(null), 2000)
        return () => clearTimeout(timer)
    }, [highlight])

    const rows = useMemo(() => layout(messages), [messages])
    const media = useMemo(() => messages.filter(({ contentType, content }) => (
        (contentType === 'image' || contentType === 'video') && isOwnMedia(content)
    )), [messages])
    const lastMine = messages.findLast(({ sender, contentType }) => sender?._id === myId && contentType !== 'system')

    const openMenu = useCallback((anchor, message) => setMenu({ anchor, message }), [])
    const closeMenu = () => setMenu((current) => ({ ...current, anchor: null }))
    const target = menu.message
    const isText = target && !['image', 'video'].includes(target.contentType)
    const isMine = target?.sender?._id === myId

    const act = (action) => () => {
        closeMenu()
        action()
    }
    const pin = () => dispatch(setPinned({ pinned: !target.pinned, conversationId, messageId: target._id })).unwrap().catch(notify)
    const copy = () => navigator.clipboard.writeText(target.content).catch(() => notify('Không sao chép được'))
    const remove = () => {
        dispatch(deleteMessage({ conversationId, messageId: deleting._id })).unwrap().catch(notify)
        setDeleting(null)
    }

    return (
        <Box sx={{ position: 'relative', flexGrow: 1, minHeight: 0 }}>
            {/* column-reverse: gốc cuộn nằm ở đáy, nên tải thêm tin cũ hay ảnh hiện chậm đều không làm nhảy khung nhìn. */}
            <Box
                ref={setScroller} onScroll={(e) => setAway(e.currentTarget.scrollTop < -NEAR_BOTTOM)} tabIndex={0} role="log" aria-label="Tin nhắn"
                sx={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column-reverse', outline: 'none' }}
            >
                <Box sx={{ px: { xs: 1.5, sm: 2.5 }, py: 2, mb: 'auto' }}>
                    {(hasMore || loadingOlder) && !error && <Box ref={sentinelRef} sx={{ textAlign: 'center', py: 1 }}><CircularProgress size={20} /></Box>}
                    {error && <Box sx={{ textAlign: 'center', fontSize: 'var(--fs-sm)' }}>{error} <Button size="small" onClick={() => dispatch(loadOlder(conversationId))}>Thử lại</Button></Box>}
                    {!messages.length && !pending.length && <Box sx={{ textAlign: 'center', color: 'var(--ink-500)', py: 6, fontSize: 'var(--fs-base)' }}>Chưa có tin nhắn. Hãy gửi lời chào!</Box>}
                    {rows.map(({ message, day, continues }) => (
                        <Box key={message._id} id={`message-${message._id}`}>
                            {day && <Divider sx={{ my: 2, fontSize: 'var(--fs-sm)', color: 'var(--ink-500)' }}>{day}</Divider>}
                            <MessageItem
                                message={message} isMine={message.sender?._id === myId} isGroup={type !== 'private'} continues={continues} isBlocked={blackList.includes(message.sender?._id)}
                                highlighted={highlight === message._id} showStatus={message === lastMine && !pending.length}
                                onMenu={openMenu} onView={setViewing}
                            />
                        </Box>
                    ))}
                    {pending.map((item) => <PendingItem key={item.clientId} item={item} />)}
                </Box>
            </Box>
            {away && <Fab
                size="small" aria-label="Tới tin mới nhất" onClick={() => scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' })}
                sx={{ position: 'absolute', right: 20, bottom: 16, bgcolor: 'white', color: 'var(--brand-secondary)' }}
            ><KeyboardArrowDown /></Fab>}

            <Menu anchorEl={menu.anchor} open={Boolean(menu.anchor)} onClose={closeMenu}>
                {isText && <MenuItem onClick={act(copy)}><ListItemIcon><ContentCopy fontSize="small" /></ListItemIcon>Sao chép</MenuItem>}
                <MenuItem onClick={act(pin)}><ListItemIcon><PushPin fontSize="small" /></ListItemIcon>{target?.pinned ? 'Bỏ ghim' : 'Ghim'}</MenuItem>
                {isMine && isText && <MenuItem onClick={act(() => onEdit(target))}><ListItemIcon><Edit fontSize="small" /></ListItemIcon>Sửa</MenuItem>}
                {isMine && <MenuItem onClick={act(() => setDeleting(target))} sx={{ color: 'error.main' }}><ListItemIcon><Delete fontSize="small" color="error" /></ListItemIcon>Xóa</MenuItem>}
                {target && !isMine && <MenuItem onClick={act(() => setReporting(target))}><ListItemIcon><FlagOutlined fontSize="small" /></ListItemIcon>Báo cáo</MenuItem>}
                {target?.sender && !isMine && !blackList.includes(target.sender._id) && <MenuItem onClick={act(() => setBlocking(target.sender))}><ListItemIcon><Block fontSize="small" /></ListItemIcon>Chặn người gửi</MenuItem>}
            </Menu>
            {blocking && <BlockDialog person={blocking} onClose={() => setBlocking(null)} />}
            {reporting && <ReportDialog
                subject={{ kind: 'message', conversationId, messageId: reporting._id }} title={`Báo cáo tin nhắn của ${reporting.sender?.username ?? 'người này'}`}
                note="Ban quản trị sẽ xem được tin này và vài tin quanh nó." hidden={['cheating']} onClose={() => setReporting(null)}
            />}
            <Dialog open={Boolean(deleting)} onClose={() => setDeleting(null)}>
                <DialogContent sx={{ fontSize: 'var(--fs-base)' }}>Xóa tin nhắn này với mọi người? Không thể hoàn tác.</DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleting(null)}>Hủy</Button>
                    <Button color="error" variant="contained" onClick={remove}>Xóa</Button>
                </DialogActions>
            </Dialog>
            <MediaViewer items={media} currentId={viewing} onChange={setViewing} onClose={() => setViewing(null)} />
        </Box>
    )
})

export default MessageList
