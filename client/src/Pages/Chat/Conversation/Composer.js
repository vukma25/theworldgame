import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { Box, IconButton, InputBase, Popover, Tooltip, Typography } from '@mui/material'
import { AttachFile, Close, EmojiEmotions, PlayCircle, Send } from '@mui/icons-material'
import EmojiPicker from 'emoji-picker-react'
import { checkFile } from '../../../lib/checkFile'
import { MEDIA_TYPES, MESSAGE_MAX, cleanMessage } from '../../../lib/userInput'
import { editMessage, sendFile, sendText } from '../../../redux/features/chat'
import { useNotice } from '../notice'

const MAX_FILES = 10
// Tin đang gõ dở của từng cuộc trò chuyện, giữ lại khi chuyển qua lại.
const drafts = new Map()

function StagedFile({ file, onRemove }) {
    const [url, setUrl] = useState(null)
    useEffect(() => {
        const objectUrl = URL.createObjectURL(file)
        setUrl(objectUrl)
        return () => URL.revokeObjectURL(objectUrl)
    }, [file])
    const style = { width: 72, height: 72, objectFit: 'cover', borderRadius: 8, display: 'block' }

    return (
        <Box sx={{ position: 'relative', flexShrink: 0 }}>
            {url && (file.type.startsWith('video/')
                ? <><video src={url} muted preload="metadata" style={style} /><PlayCircle sx={{ position: 'absolute', inset: 0, m: 'auto', color: 'white' }} /></>
                : <img src={url} alt={file.name} style={style} />)}
            <IconButton size="small" aria-label={`Bỏ ${file.name}`} onClick={onRemove} sx={{ position: 'absolute', top: -8, right: -8, p: .25, bgcolor: 'var(--ink-800)', color: 'white', '&:hover': { bgcolor: 'black' } }}>
                <Close sx={{ fontSize: 'var(--fs-base)' }} />
            </IconButton>
        </Box>
    )
}

const Composer = forwardRef(function Composer({ conversationId, onSent }, ref) {
    const dispatch = useDispatch()
    const notify = useNotice()
    const [text, setText] = useState(drafts.get(conversationId) ?? '')
    const [staged, setStaged] = useState([])
    const [editing, setEditing] = useState(null)
    const [saving, setSaving] = useState(false)
    const [emojiAnchor, setEmojiAnchor] = useState(null)
    const inputRef = useRef(null)
    const fileRef = useRef(null)

    useEffect(() => { if (!editing) drafts.set(conversationId, text) }, [conversationId, editing, text])

    async function addFiles(files) {
        const accepted = []
        for (const file of files) {
            const error = await checkFile(file)
            if (error) notify(files.length > 1 ? `${file.name}: ${error}` : error)
            else accepted.push(file)
        }
        if (staged.length + accepted.length > MAX_FILES) notify(`Mỗi lần gửi tối đa ${MAX_FILES} file`)
        setStaged((current) => [...current, ...accepted].slice(0, MAX_FILES))
        inputRef.current?.focus()
    }

    useImperativeHandle(ref, () => ({
        addFiles,
        edit: (message) => {
            setEditing(message)
            setText(message.content)
            setTimeout(() => inputRef.current?.focus())
        }
    }))

    function stopEditing() {
        setEditing(null)
        setText(drafts.get(conversationId) ?? '')
    }

    const { value, error } = cleanMessage(text)
    const tooLong = text.length > MESSAGE_MAX
    const canSend = editing ? !error && !saving : (staged.length > 0 || !error) && !tooLong

    async function submit() {
        if (!canSend) return
        if (editing) {
            if (value !== editing.content) {
                setSaving(true)
                try {
                    await dispatch(editMessage({ conversationId, messageId: editing._id, newContent: value })).unwrap()
                } catch (reason) {
                    notify(reason)
                    return
                } finally {
                    setSaving(false)
                }
            }
            stopEditing()
            return
        }
        staged.forEach((file) => dispatch(sendFile(conversationId, file)))
        if (value) dispatch(sendText(conversationId, value))
        setStaged([])
        setText('')
        onSent()
        inputRef.current?.focus()
    }

    function onKeyDown(event) {
        // isComposing: bộ gõ tiếng Việt đang ghép chữ, Enter lúc này là để chốt chữ chứ không phải gửi.
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            submit()
        }
        if (event.key === 'Escape' && editing) stopEditing()
    }

    function onPaste(event) {
        const files = [...event.clipboardData.files]
        if (!files.length || editing) return
        event.preventDefault()
        addFiles(files)
    }

    function insertEmoji({ emoji }) {
        const { selectionStart, selectionEnd } = inputRef.current
        setText((current) => current.slice(0, selectionStart) + emoji + current.slice(selectionEnd))
        const caret = selectionStart + emoji.length
        requestAnimationFrame(() => inputRef.current?.setSelectionRange(caret, caret))
    }

    return (
        <Box sx={{ borderTop: '1px solid var(--ink-200)', px: { xs: 1, sm: 2 }, py: 1, flexShrink: 0 }}>
            {editing && <Box sx={{ display: 'flex', alignItems: 'center', fontSize: 'var(--fs-sm)', color: 'var(--brand-secondary)' }}>
                <Box sx={{ flexGrow: 1 }}>Đang sửa tin nhắn</Box>
                <IconButton size="small" aria-label="Hủy sửa" onClick={stopEditing}><Close sx={{ fontSize: 18 }} /></IconButton>
            </Box>}
            {staged.length > 0 && !editing && <Box sx={{ display: 'flex', gap: 1.5, overflowX: 'auto', pt: 1.25, pb: 1, pr: 1 }}>
                {staged.map((file, index) => (
                    <StagedFile key={`${file.name}-${file.lastModified}-${index}`} file={file} onRemove={() => setStaged(staged.filter((_, i) => i !== index))} />
                ))}
            </Box>}
            <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: .5 }}>
                <input
                    ref={fileRef} type="file" hidden multiple accept={MEDIA_TYPES.join(',')}
                    onChange={(e) => { addFiles([...e.target.files]); e.target.value = '' }}
                />
                <Tooltip title="Gửi ảnh hoặc video"><span>
                    <IconButton aria-label="Gửi ảnh hoặc video" color="primary" disabled={Boolean(editing)} onClick={() => fileRef.current.click()}><AttachFile /></IconButton>
                </span></Tooltip>
                <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'flex-end', bgcolor: 'var(--ink-100)', borderRadius: 5, pl: 2, pr: .5, minWidth: 0 }}>
                    <InputBase
                        inputRef={inputRef} multiline maxRows={6} fullWidth value={text} placeholder="Nhập tin nhắn"
                        onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} onPaste={onPaste}
                        inputProps={{ 'aria-label': 'Nhập tin nhắn' }} sx={{ fontSize: 'var(--fs-base)', py: 1.1, lineHeight: 1.4 }}
                    />
                    <IconButton aria-label="Chọn biểu tượng cảm xúc" onClick={(e) => setEmojiAnchor(e.currentTarget)}><EmojiEmotions sx={{ color: 'var(--ink-500)' }} /></IconButton>
                </Box>
                <IconButton aria-label={editing ? 'Lưu' : 'Gửi'} color="primary" disabled={!canSend} onClick={submit}><Send /></IconButton>
            </Box>
            {text.length > MESSAGE_MAX - 500 && <Typography sx={{ fontSize: 'var(--fs-sm)', textAlign: 'right', color: tooLong ? 'error.main' : 'var(--ink-500)' }}>{text.length}/{MESSAGE_MAX}</Typography>}
            <Popover
                open={Boolean(emojiAnchor)} anchorEl={emojiAnchor} onClose={() => setEmojiAnchor(null)}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <EmojiPicker width={320} height={380} lazyLoadEmojis skinTonesDisabled emojiStyle="native" previewConfig={{ showPreview: false }} onEmojiClick={insertEmoji} />
            </Popover>
        </Box>
    )
})

export default Composer
