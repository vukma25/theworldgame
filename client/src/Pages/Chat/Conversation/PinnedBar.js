import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { Box, ButtonBase, Collapse, IconButton, Tooltip, Typography } from '@mui/material'
import { Close, ExpandMore, PushPin } from '@mui/icons-material'
import { setPinned } from '../../../redux/features/chat'
import { useNotice } from '../notice'

const KIND = { image: 'Ảnh', video: 'Video' }
const labelOf = ({ contentType, content }) => KIND[contentType] ?? content

export default function PinnedBar({ conversationId, messages, onJump }) {
    const dispatch = useDispatch()
    const notify = useNotice()
    const [open, setOpen] = useState(false)
    const latest = messages.at(-1)

    function jump(messageId) {
        setOpen(false)
        onJump(messageId)
    }
    const unpin = (messageId) => dispatch(setPinned({ pinned: false, conversationId, messageId })).unwrap().catch(notify)

    return (
        <Box sx={{ borderBottom: '1px solid var(--ink-200)', bgcolor: 'var(--secondary-soft)', flexShrink: 0, fontSize: 'var(--fs-sm)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: .5, gap: 1 }}>
                <PushPin sx={{ fontSize: 'var(--fs-md)', color: 'var(--brand-secondary)' }} />
                <ButtonBase onClick={() => jump(latest._id)} sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', py: .75 }}>
                    <Typography noWrap sx={{ fontSize: 'var(--fs-sm)' }}><b>{latest.sender?.username}:</b> {labelOf(latest)}</Typography>
                </ButtonBase>
                <IconButton size="small" aria-expanded={open} aria-label={`Xem ${messages.length} tin đã ghim`} onClick={() => setOpen(!open)}>
                    <Box component="span" sx={{ fontSize: 'var(--fs-sm)', px: .5 }}>{messages.length}</Box>
                    <ExpandMore sx={{ fontSize: 20, transform: open ? 'rotate(180deg)' : 'none' }} />
                </IconButton>
            </Box>
            <Collapse in={open}>
                <Box sx={{ maxHeight: 220, overflowY: 'auto', px: 2, pb: 1 }}>
                    {[...messages].reverse().map((message) => (
                        <Box key={message._id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <ButtonBase onClick={() => jump(message._id)} sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', py: .75, px: 1, borderRadius: 1, '&:hover': { bgcolor: 'white' } }}>
                                <Typography noWrap sx={{ fontSize: 'var(--fs-sm)' }}><b>{message.sender?.username}:</b> {labelOf(message)}</Typography>
                            </ButtonBase>
                            <Tooltip title="Bỏ ghim">
                                <IconButton size="small" aria-label="Bỏ ghim" onClick={() => unpin(message._id)}><Close sx={{ fontSize: 'var(--fs-md)' }} /></IconButton>
                            </Tooltip>
                        </Box>
                    ))}
                </Box>
            </Collapse>
        </Box>
    )
}
