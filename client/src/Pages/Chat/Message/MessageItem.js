import { memo, useMemo, useState } from 'react'
import { useDispatch } from 'react-redux'
import moment from 'moment/moment'
import { Box, Button, ButtonBase, CircularProgress, IconButton } from '@mui/material'
import { BrokenImage, Done, DoneAll, MoreVert, PlayCircle, PushPin, ZoomIn } from '@mui/icons-material'
import BadgeAvatar from '../../../Components/BadgeAvatar/BadgeAvatar'
import { GuardedLink } from '../../../Components/LinkGuard/LinkGuard'
import { baseURL } from '../../../features/auth/session'
import { isOwnMedia, thumbnail, videoPoster } from '../../../lib/media'
import { splitLinks } from '../../../lib/userInput'
import { discard, retry } from '../../../redux/features/chat'

const MEDIA_WIDTH = 300

function RichText({ content }) {
    const parts = useMemo(() => splitLinks(content), [content])
    return (
        <Box sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {parts.map(({ text, url }, index) => (url
                ? <GuardedLink key={index} href={url} sx={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 2 }}>{text}</GuardedLink>
                : text))}
        </Box>
    )
}

function LinkPreview({ preview }) {
    const [broken, setBroken] = useState(false)
    const { url, host, title, description, image } = preview
    return (
        <GuardedLink href={url} sx={{
            display: 'block', mt: .5, maxWidth: 340, overflow: 'hidden', borderRadius: 3, border: '1px solid var(--ink-200)',
            bgcolor: 'white', color: 'var(--ink-900)', textDecoration: 'none', '&:hover': { borderColor: 'var(--secondary-light)' }
        }}>
            {image && !broken && <img
                src={baseURL + image} alt="" loading="lazy" onError={() => setBroken(true)}
                style={{ display: 'block', width: '100%', aspectRatio: '1.91', objectFit: 'cover', background: 'var(--ink-100)' }}
            />}
            <Box sx={{ p: 1.25 }}>
                <Box sx={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-500)' }}>{host}</Box>
                {title && <Box sx={{ fontSize: 'var(--fs-base)', fontWeight: 600, lineHeight: 1.35, overflowWrap: 'anywhere' }}>{title}</Box>}
                {description && <Box sx={{
                    fontSize: 'var(--fs-sm)', color: 'var(--ink-600)', mt: .25, overflow: 'hidden', overflowWrap: 'anywhere',
                    display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical'
                }}>{description}</Box>}
            </Box>
        </GuardedLink>
    )
}

/** Giữ sẵn đúng tỉ lệ khung để ảnh hiện ra không làm xô lệch các tin khác. */
const frame = (media) => ({
    width: MEDIA_WIDTH, maxWidth: '100%', borderRadius: 12, display: 'block', objectFit: 'cover', background: 'var(--ink-100)',
    aspectRatio: media?.width && media?.height ? String(Math.min(Math.max(media.width / media.height, .7), 2.2)) : '4 / 3'
})

const duration = (seconds) => moment.utc(seconds * 1000).format('m:ss')

function Media({ message, onView }) {
    const { _id, content, contentType, media } = message
    const [broken, setBroken] = useState(false)
    const isVideo = contentType === 'video'

    return (
        <ButtonBase
            onClick={() => onView(_id)} aria-label={isVideo ? 'Phát video' : 'Xem ảnh'}
            sx={{ position: 'relative', borderRadius: '12px', maxWidth: '100%', '&:hover .overlay, &:focus-visible .overlay': { opacity: 1 } }}
        >
            {broken
                ? <Box sx={{ ...frame(media), display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-500)' }}><BrokenImage /></Box>
                : <img src={isVideo ? videoPoster(content) : thumbnail(content)} alt={isVideo ? 'Video' : 'Ảnh'} loading="lazy" onError={() => setBroken(true)} style={frame(media)} />}
            <Box className="overlay" sx={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '12px',
                color: 'white', bgcolor: 'rgb(var(--ink-rgb) / 0.28)', opacity: isVideo ? 1 : 0, transition: 'opacity .15s'
            }}>
                {isVideo ? <PlayCircle sx={{ fontSize: 52 }} /> : <ZoomIn sx={{ fontSize: 36 }} />}
            </Box>
            {isVideo && media?.duration && <Box sx={{ position: 'absolute', right: 8, bottom: 8, px: .75, borderRadius: 1, bgcolor: 'rgb(var(--ink-rgb) / 0.65)', color: 'white', fontSize: 'var(--fs-sm)' }}>{duration(media.duration)}</Box>}
        </ButtonBase>
    )
}

const bubble = (isMine) => ({
    px: 1.5, py: 1, borderRadius: isMine ? '16px 16px 4px 16px' : '16px 16px 16px 4px', fontSize: 'var(--fs-base)', lineHeight: 1.4,
    bgcolor: isMine ? 'var(--brand-secondary)' : 'var(--ink-100)', color: isMine ? 'white' : 'var(--ink-900)', width: 'fit-content', maxWidth: '100%'
})

function MessageItem({ message, isMine, isBlocked, isGroup, continues, highlighted, showStatus, onMenu, onView }) {
    const { sender, content, contentType, sentAt, preview, edited, pinned, readBy } = message
    const name = sender?.username ?? 'Người dùng đã xóa'
    const [shown, setShown] = useState(false)

    if (contentType === 'system') {
        return <Box sx={{ textAlign: 'center', fontSize: 'var(--fs-sm)', color: 'var(--ink-500)', my: 1.5, overflowWrap: 'anywhere' }}><b>{name}</b> {content}</Box>
    }

    if (isBlocked && !shown) {
        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: .5, ml: 5, mt: continues ? 0 : 1, fontSize: 'var(--fs-sm)', color: 'var(--ink-500)' }}>
                Tin nhắn từ người bạn đã chặn <Button size="small" onClick={() => setShown(true)}>Xem</Button>
            </Box>
        )
    }

    const isMedia = (contentType === 'image' || contentType === 'video') && isOwnMedia(content)
    const readers = readBy.length - 1

    return (
        <Box sx={{
            display: 'flex', flexDirection: isMine ? 'row-reverse' : 'row', alignItems: 'flex-start', gap: 1, mt: continues ? .4 : 1.5, borderRadius: 2,
            transition: 'background-color .4s', bgcolor: highlighted ? 'var(--secondary-soft-hover)' : 'transparent',
            '& .actions': { opacity: 0 }, '&:hover .actions, & .actions:focus-within': { opacity: 1 }, '@media (hover: none)': { '& .actions': { opacity: .6 } }
        }}>
            {!isMine && <Box sx={{ width: 32, flexShrink: 0 }}>
                {!continues && <BadgeAvatar username={name} src={sender?.avatar} frame={sender?.frame} id={sender?._id} sx={{ width: 32, height: 32, fontSize: 'var(--fs-sm)', cursor: 'pointer' }} />}
            </Box>}
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: isMine ? 'flex-end' : 'flex-start', maxWidth: 'min(75%, 560px)', minWidth: 0 }}>
                {!continues && isGroup && !isMine && <Box sx={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-500)', mb: .25 }}>{name}</Box>}
                {isMedia ? <Media message={message} onView={onView} /> : <Box sx={bubble(isMine)}><RichText content={content} /></Box>}
                {preview && <LinkPreview preview={preview} />}
                {(!continues || edited || pinned || showStatus) && <Box sx={{ display: 'flex', alignItems: 'center', gap: .5, fontSize: 'var(--fs-xs)', color: 'var(--ink-500)', mt: .25 }}>
                    {pinned && <PushPin sx={{ fontSize: 'var(--fs-sm)' }} aria-label="Đã ghim" />}
                    {edited && <span>đã sửa ·</span>}
                    <time dateTime={sentAt}>{moment(sentAt).format('HH:mm')}</time>
                    {showStatus && (readers > 0
                        ? <><DoneAll sx={{ fontSize: 'var(--fs-base)', color: 'var(--brand-secondary)' }} />{isGroup ? `${readers} người đã xem` : 'Đã xem'}</>
                        : <><Done sx={{ fontSize: 'var(--fs-base)' }} />Đã gửi</>)}
                </Box>}
            </Box>
            <Box className="actions" sx={{ alignSelf: 'center' }}>
                <IconButton size="small" aria-label="Tùy chọn tin nhắn" onClick={(e) => onMenu(e.currentTarget, message)}><MoreVert sx={{ fontSize: 18 }} /></IconButton>
            </Box>
        </Box>
    )
}

/** Tin đang gửi: hiện ngay, có tiến độ tải lên; lỗi thì cho gửi lại hoặc bỏ. */
export function PendingItem({ item }) {
    const dispatch = useDispatch()
    const { contentType, content, previewUrl, progress, status, error } = item
    const failed = status === 'failed'

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', mt: 1 }}>
            <Box sx={{ position: 'relative', opacity: failed ? .6 : .8, maxWidth: 'min(75%, 560px)' }}>
                {contentType === 'text' && <Box sx={bubble(true)}><RichText content={content} /></Box>}
                {contentType === 'image' && <img src={previewUrl} alt="Ảnh đang gửi" style={frame()} />}
                {contentType === 'video' && <video src={previewUrl} muted preload="metadata" style={frame()} />}
                {contentType !== 'text' && !failed && <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <CircularProgress
                        variant={progress > 0 && progress < 100 ? 'determinate' : 'indeterminate'} value={progress} size={44}
                        sx={{ color: 'white', bgcolor: 'rgb(var(--ink-rgb) / 0.45)', borderRadius: '50%', p: .5 }} aria-label="Đang tải lên"
                    />
                </Box>}
            </Box>
            {failed ? <Box role="alert" sx={{ fontSize: 'var(--fs-sm)', color: 'error.main', textAlign: 'right' }}>
                {error}
                <Button size="small" onClick={() => dispatch(retry(item))}>Gửi lại</Button>
                <Button size="small" color="inherit" onClick={() => dispatch(discard(item))}>Bỏ</Button>
            </Box> : <Box sx={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-500)', mt: .25 }}>Đang gửi…</Box>}
        </Box>
    )
}

export default memo(MessageItem)
