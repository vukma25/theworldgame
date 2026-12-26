import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Button, IconButton, TextField, Tooltip } from '@mui/material'
import {
    AddPhotoAlternateOutlined, FormatBold, FormatItalic, FormatListBulleted, FormatListNumbered, FormatQuote, InsertLink, Redo, Title, Undo
} from '@mui/icons-material'
import { cleanLink, figureNode, fromClipboard, fromDom, toDom } from './content'

const html = (...nodes) => {
    const box = document.createElement('div')
    box.append(...nodes)
    return box.innerHTML
}

/** Khung soạn thảo. Trình duyệt tự giữ nội dung (và lịch sử hoàn tác), khi lưu mới đọc ra bằng `ref.read()`. */
export default function RichText({ ref, initial, onChange, onPickImage, uploadImage, disabled }) {
    const root = useRef(null)
    // Vị trí con trỏ cuối cùng trong khung, vì bấm sang ô nhập liên kết hay chọn ảnh sẽ làm mất nó
    const caret = useRef(null)
    const [active, setActive] = useState({})
    const [link, setLink] = useState(null)

    useEffect(() => {
        document.execCommand('defaultParagraphSeparator', false, 'p')
        root.current.replaceChildren(toDom(initial))
        if (!root.current.childNodes.length) root.current.innerHTML = '<p><br></p>'
        // Chỉ nạp lúc mở, sau đó khung tự quản lý nội dung
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        const track = () => {
            const selection = document.getSelection()
            if (!selection.rangeCount || !root.current?.contains(selection.anchorNode)) return
            caret.current = selection.getRangeAt(0).cloneRange()
            const parent = selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement
            const inside = (tags) => Boolean(parent.closest(tags) && root.current.contains(parent.closest(tags)))
            setActive({
                bold: document.queryCommandState('bold'), italic: document.queryCommandState('italic'), link: inside('a'),
                h2: inside('h2'), h3: inside('h3'), quote: inside('blockquote'), ul: inside('ul'), ol: inside('ol'), caption: inside('figcaption')
            })
        }
        document.addEventListener('selectionchange', track)
        return () => document.removeEventListener('selectionchange', track)
    }, [])

    const restore = useCallback(() => {
        root.current.focus()
        const selection = document.getSelection()
        const range = caret.current && root.current.contains(caret.current.startContainer) ? caret.current : null
        if (range) {
            selection.removeAllRanges()
            selection.addRange(range)
        } else {
            selection.selectAllChildren(root.current)
            selection.collapseToEnd()
        }
    }, [])
    const exec = useCallback((command, value) => {
        restore()
        document.execCommand(command, false, value)
        onChange()
    }, [restore, onChange])

    const insertImage = useCallback((image) => {
        restore()
        // Không chèn ảnh vào giữa chú thích của ảnh khác
        const anchor = document.getSelection().anchorNode
        const figure = (anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement).closest('figure')
        if (figure) {
            const range = document.createRange()
            range.setStartAfter(figure)
            caret.current = range
            restore()
        }
        const next = document.createElement('p')
        next.append(document.createElement('br'))
        document.execCommand('insertHTML', false, html(figureNode({ image }), next))
        onChange()
    }, [restore, onChange])

    useImperativeHandle(ref, () => ({ read: () => fromDom(root.current), insertImage }), [insertImage])

    // --- Định dạng ---
    const toggleBlock = (tag, isOn) => {
        // Chrome gỡ trích dẫn xong để lại chữ trần, phải bọc lại thành đoạn văn
        if (tag === 'blockquote' && isOn) exec('outdent')
        exec('formatBlock', isOn ? 'p' : tag)
    }
    const openLink = () => {
        const node = caret.current?.startContainer
        const current = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('a')
        if (current) {
            // Con trỏ nằm trong liên kết có sẵn thì sửa cả liên kết đó
            const range = document.createRange()
            range.selectNodeContents(current)
            caret.current = range
        }
        setLink({ value: current?.getAttribute('href') ?? '', error: '', isNew: !current })
    }
    const applyLink = (event) => {
        event.preventDefault()
        const href = cleanLink(link.value)
        if (!href) return setLink({ ...link, error: 'Liên kết không hợp lệ' })
        setLink(null)
        if (caret.current && !caret.current.collapsed) return exec('createLink', href)
        const anchor = document.createElement('a')
        anchor.href = href
        anchor.textContent = link.value.trim()
        // Khoảng trắng phía sau để chữ gõ tiếp không dính vào liên kết
        exec('insertHTML', html(anchor, '\u00A0'))
    }

    // --- Dán và kéo thả ---
    const onPaste = (event) => {
        event.preventDefault()
        const image = [...event.clipboardData.files].find(({ type }) => type.startsWith('image/'))
        if (image) return uploadImage(image)
        if (active.caption) return exec('insertText', event.clipboardData.getData('text/plain').replace(/\s+/g, ' '))
        const blocks = fromClipboard(event.clipboardData)
        if (!blocks.length) return
        // Một đoạn chữ thì dán vào giữa dòng đang viết, không tách đoạn
        const nodes = blocks.length === 1 && blocks[0].type === 'p' ? [...toDom(blocks).firstChild.childNodes] : [...toDom(blocks).childNodes]
        exec('insertHTML', html(...nodes))
    }
    const onDrop = (event) => {
        event.preventDefault()
        const image = [...event.dataTransfer.files].find(({ type }) => type.startsWith('image/'))
        if (image) uploadImage(image)
    }
    const onKeyDown = (event) => {
        // Chú thích ảnh chỉ một dòng
        if (active.caption && event.key === 'Enter') event.preventDefault()
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault()
            openLink()
        }
    }
    const onClick = (event) => {
        if (event.target.closest('a')) event.preventDefault()
        const figure = event.target.tagName === 'BUTTON' && event.target.closest('figure')
        if (!figure) return
        const range = document.createRange()
        range.selectNode(figure)
        caret.current = range
        // Thay bằng một đoạn trống: chỉ xóa không thì Chrome nối đoạn trước với đoạn sau
        exec('insertHTML', '<p><br></p>')
        if (figure.isConnected) figure.remove()
    }

    const tool = (label, icon, run, isOn = false, off = active.caption) => (
        <Tooltip title={label}>
            <span>
                {/* Giữ con trỏ trong khung soạn khi bấm nút */}
                <IconButton size="small" aria-label={label} aria-pressed={isOn} disabled={disabled || off} className={isOn ? 'is-on' : undefined} onMouseDown={(event) => event.preventDefault()} onClick={run}>{icon}</IconButton>
            </span>
        </Tooltip>
    )
    return (
        <div className="rich-text">
            <div className="rich-text__bar" role="toolbar" aria-label="Định dạng">
                {tool('Tiêu đề', <Title />, () => toggleBlock('h2', active.h2), active.h2)}
                {tool('Tiêu đề nhỏ', <Title sx={{ transform: 'scale(.75)' }} />, () => toggleBlock('h3', active.h3), active.h3)}
                {tool('Đậm (Ctrl+B)', <FormatBold />, () => exec('bold'), active.bold)}
                {tool('Nghiêng (Ctrl+I)', <FormatItalic />, () => exec('italic'), active.italic)}
                {tool('Liên kết (Ctrl+K)', <InsertLink />, openLink, active.link)}
                {tool('Trích dẫn', <FormatQuote />, () => toggleBlock('blockquote', active.quote), active.quote)}
                {tool('Danh sách', <FormatListBulleted />, () => exec('insertUnorderedList'), active.ul)}
                {tool('Danh sách đánh số', <FormatListNumbered />, () => exec('insertOrderedList'), active.ol)}
                {tool('Chèn ảnh', <AddPhotoAlternateOutlined />, onPickImage, false, false)}
                {tool('Hoàn tác (Ctrl+Z)', <Undo />, () => exec('undo'), false, false)}
                {tool('Làm lại (Ctrl+Y)', <Redo />, () => exec('redo'), false, false)}
                {link && (
                    <form className="rich-text__link" onSubmit={applyLink}>
                        <TextField
                            size="small" autoFocus fullWidth label="Địa chỉ liên kết" placeholder="https://…" value={link.value} error={Boolean(link.error)} helperText={link.error}
                            onChange={(event) => setLink({ ...link, value: event.target.value, error: '' })} onKeyDown={(event) => { if (event.key === 'Escape') { setLink(null); restore() } }}
                        />
                        <Button type="submit" variant="contained">Gắn</Button>
                        {!link.isNew && <Button color="error" onClick={() => { setLink(null); exec('unlink') }}>Bỏ liên kết</Button>}
                        <Button onClick={() => { setLink(null); restore() }}>Hủy</Button>
                    </form>
                )}
            </div>
            <div
                ref={root} className="article-body rich-text__page" contentEditable={!disabled} suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Nội dung bài viết"
                spellCheck={false} onInput={onChange} onPaste={onPaste} onDrop={onDrop} onDragOver={(event) => event.preventDefault()} onKeyDown={onKeyDown} onClick={onClick}
            />
        </div>
    )
}
