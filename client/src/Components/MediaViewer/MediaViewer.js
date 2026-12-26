import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, Dialog, IconButton, Tooltip } from '@mui/material'
import { Add, ChevronLeft, ChevronRight, Close, Download, Remove, RestartAlt } from '@mui/icons-material'
import { downloadUrl, videoPoster } from '../../lib/media'

const MIN = 1
const MAX = 8
const START = { scale: 1, x: 0, y: 0 }
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/** Thu phóng quanh một điểm (tính từ tâm khung), để chỗ đang nhìn không bị trôi đi. */
const zoomAt = (view, factor, point = { x: 0, y: 0 }) => {
    const scale = clamp(view.scale * factor, MIN, MAX)
    if (scale === MIN) return START
    const ratio = scale / view.scale
    return { scale, x: point.x - (point.x - view.x) * ratio, y: point.y - (point.y - view.y) * ratio }
}

function ZoomableImage({ src, view, setView }) {
    const [stage, setStage] = useState(null)
    const pointers = useRef(new Map())

    const fromCenter = useCallback(({ clientX, clientY }) => {
        const box = stage.getBoundingClientRect()
        return { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 }
    }, [stage])

    useEffect(() => {
        if (!stage) return
        // React gắn sự kiện wheel ở chế độ passive nên phải tự gắn mới chặn được trang phóng to theo.
        const onWheel = (event) => {
            event.preventDefault()
            const point = fromCenter(event)
            setView((current) => zoomAt(current, Math.exp(-clamp(event.deltaY, -100, 100) / 300), point))
        }
        stage.addEventListener('wheel', onWheel, { passive: false })
        return () => stage.removeEventListener('wheel', onWheel)
    }, [stage, fromCenter, setView])

    function onPointerDown(event) {
        event.currentTarget.setPointerCapture(event.pointerId)
        pointers.current.set(event.pointerId, fromCenter(event))
    }

    function onPointerMove(event) {
        const previous = pointers.current.get(event.pointerId)
        if (!previous) return
        const point = fromCenter(event)
        const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1]
        pointers.current.set(event.pointerId, point)
        if (other) {
            const distance = (from) => Math.hypot(from.x - other.x, from.y - other.y) || 1
            const middle = { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 }
            setView((current) => zoomAt(current, distance(point) / distance(previous), middle))
        } else {
            setView((current) => (current.scale === MIN ? current : {
                ...current, x: current.x + point.x - previous.x, y: current.y + point.y - previous.y
            }))
        }
    }

    const release = (event) => pointers.current.delete(event.pointerId)

    function onDoubleClick(event) {
        const point = fromCenter(event)
        setView((current) => (current.scale > MIN ? START : zoomAt(current, 2.5, point)))
    }

    return (
        <Box
            ref={setStage}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={release} onPointerCancel={release}
            onDoubleClick={onDoubleClick}
            sx={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                overflow: 'hidden', touchAction: 'none', cursor: view.scale > MIN ? 'grab' : 'zoom-in',
                '&:active': { cursor: view.scale > MIN ? 'grabbing' : 'zoom-in' }
            }}
        >
            <img
                src={src} alt="Ảnh trong cuộc trò chuyện" draggable={false}
                style={{
                    maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', userSelect: 'none',
                    transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`
                }}
            />
        </Box>
    )
}

function ToolButton({ label, children, ...props }) {
    return (
        <Tooltip title={label}>
            <span>
                <IconButton aria-label={label} sx={{ color: 'white', '&.Mui-disabled': { color: 'rgba(255,255,255,.3)' } }} {...props}>
                    {children}
                </IconButton>
            </span>
        </Tooltip>
    )
}

/** items: [{ _id, contentType: 'image' | 'video', content: url }] */
export default function MediaViewer({ items, currentId, onChange, onClose }) {
    const index = items.findIndex(({ _id }) => _id === currentId)
    const item = items[index]
    const isImage = item?.contentType === 'image'
    const [view, setView] = useState(START)

    useEffect(() => { setView(START) }, [currentId])

    const go = (step) => { if (items[index + step]) onChange(items[index + step]._id) }

    function onKeyDown(event) {
        // Để phím mũi tên tua video khi đang chọn video.
        if (event.target.tagName === 'VIDEO') return
        const actions = {
            ArrowLeft: () => go(-1),
            ArrowRight: () => go(1),
            '+': () => isImage && setView((current) => zoomAt(current, 1.4)),
            '=': () => isImage && setView((current) => zoomAt(current, 1.4)),
            '-': () => isImage && setView((current) => zoomAt(current, 1 / 1.4)),
            0: () => setView(START)
        }
        if (event.ctrlKey || event.metaKey || !actions[event.key]) return
        event.preventDefault()
        actions[event.key]()
    }

    return (
        <Dialog
            open={Boolean(item)} onClose={onClose} fullScreen onKeyDown={onKeyDown} aria-label="Xem ảnh và video"
            slotProps={{ paper: { sx: { bgcolor: 'rgba(10,12,20,.96)' } } }}
        >
            {item && <>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: .5, p: 1, color: 'white', fontSize: 'var(--fs-base)' }}>
                    <Box sx={{ px: 1, mr: 'auto' }}>{index + 1} / {items.length}</Box>
                    {isImage && <>
                        <ToolButton label="Thu nhỏ" disabled={view.scale === MIN} onClick={() => setView((v) => zoomAt(v, 1 / 1.4))}><Remove /></ToolButton>
                        <Box sx={{ width: 48, textAlign: 'center' }} aria-live="polite">{Math.round(view.scale * 100)}%</Box>
                        <ToolButton label="Phóng to" disabled={view.scale === MAX} onClick={() => setView((v) => zoomAt(v, 1.4))}><Add /></ToolButton>
                        <ToolButton label="Về kích thước vừa khung" disabled={view.scale === MIN} onClick={() => setView(START)}><RestartAlt /></ToolButton>
                    </>}
                    <ToolButton label="Tải về" component="a" href={downloadUrl(item.content)} rel="noopener noreferrer"><Download /></ToolButton>
                    <ToolButton label="Đóng" onClick={onClose}><Close /></ToolButton>
                </Box>
                <Box sx={{ position: 'relative', flexGrow: 1, minHeight: 0 }}>
                    {isImage ? <ZoomableImage key={item._id} src={item.content} view={view} setView={setView} /> : (
                        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <video
                                key={item._id} src={item.content} poster={videoPoster(item.content)} controls autoPlay playsInline
                                style={{ maxWidth: '100%', maxHeight: '100%' }}
                            />
                        </Box>
                    )}
                    {[[-1, 'Trước', <ChevronLeft />, 'left'], [1, 'Sau', <ChevronRight />, 'right']].map(([step, label, icon, side]) => (
                        items[index + step] && <Box key={label} sx={{ position: 'absolute', top: '50%', [side]: 8, transform: 'translateY(-50%)', bgcolor: 'rgb(var(--ink-rgb) / 0.45)', borderRadius: '50%' }}>
                            <ToolButton label={label} onClick={() => go(step)}>{icon}</ToolButton>
                        </Box>
                    ))}
                </Box>
            </>}
        </Dialog>
    )
}
