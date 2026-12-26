import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material'
import { AddPhotoAlternateOutlined } from '@mui/icons-material'
import ArticleBody from '../../Components/Article/ArticleBody'
import ArticleHead from '../../Components/Article/ArticleHead'
import { errorMessage } from '../../features/auth/authApi'
import { articlePath, sized } from '../../lib/article'
import { checkFile } from '../../lib/checkFile'
import { IMAGE_TYPES } from '../../lib/userInput'
import { useAdmin } from './AdminGate'
import { adminApi } from './adminApi'
import { formatTime } from './labels'
import { Tag } from './parts'
import RichText from './editor/RichText'
import { toPayload } from './editor/content'

const EMPTY = { _id: null, title: '', summary: '', cover: null, blocks: [], status: 'draft', revision: 0 }

function Editor({ start, onDeleted }) {
    const { call } = useAdmin()
    const navigate = useNavigate()
    const [article, setArticle] = useState(start)
    const [title, setTitle] = useState(start.title)
    const [summary, setSummary] = useState(start.summary)
    const [cover, setCover] = useState(start.cover)
    const [busy, setBusy] = useState('')
    const [message, setMessage] = useState(null)
    const [preview, setPreview] = useState(null)
    const [isDirty, setIsDirty] = useState(false)
    const [isDeleting, setIsDeleting] = useState(false)
    const text = useRef(null)
    const file = useRef(null)
    // Bản mới nhất cho việc chặn rời trang, vì state chỉ cập nhật ở lần vẽ sau
    const dirty = useRef(false)

    const touch = useCallback((value = true) => {
        dirty.current = value
        setIsDirty(value)
    }, [])
    const onChange = useCallback(() => touch(), [touch])
    const edit = (set) => (event) => { set(event.target.value); touch() }

    useEffect(() => {
        const warn = (event) => { if (dirty.current) event.preventDefault() }
        window.addEventListener('beforeunload', warn)
        return () => window.removeEventListener('beforeunload', warn)
    }, [])
    const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty.current && !nextLocation.state?.saved && currentLocation.pathname !== nextLocation.pathname)

    /** Chạy một việc, báo kết quả ngay trên trang. Trả về null nếu hỏng. */
    const attempt = async (name, work, done) => {
        setBusy(name)
        setMessage(null)
        try {
            const result = await work()
            if (done) setMessage({ type: 'success', text: done })
            return result
        } catch (failure) {
            setMessage({ type: 'error', text: errorMessage(failure) })
            return null
        } finally {
            setBusy('')
        }
    }

    const store = async () => {
        const body = { title: title.trim(), summary: summary.trim(), cover: cover?._id ?? null, blocks: toPayload(text.current.read()) }
        // Gõ thêm trong lúc đang lưu thì vẫn tính là chưa lưu
        touch(false)
        try {
            const saved = await call(() => (article._id ? adminApi.saveArticle(article._id, { ...body, revision: article.revision }) : adminApi.createArticle(body)))
            setArticle(saved)
            if (!article._id) navigate(`/admin/articles/${saved._id}`, { replace: true, state: { saved: true } })
            return saved
        } catch (failure) {
            touch()
            throw failure
        }
    }
    const save = () => attempt('save', store, isLive ? 'Đã cập nhật, người đọc thấy ngay.' : 'Đã lưu nháp.')
    const publish = () => attempt('publish', async () => {
        const saved = dirty.current || !article._id ? await store() : article
        setArticle(await call(() => adminApi.publishArticle(saved._id, saved.revision)))
    }, 'Đã đăng bài.')
    const unpublish = () => attempt('unpublish', async () => setArticle(await call(() => adminApi.unpublishArticle(article._id, article.revision))), 'Đã gỡ bài xuống, giờ là bản nháp.')
    const remove = async () => {
        setIsDeleting(false)
        if (await attempt('delete', () => call(() => adminApi.deleteArticle(article._id, article.revision)))) {
            touch(false)
            onDeleted()
        }
    }

    const upload = async (picked, use) => {
        const problem = await checkFile(picked, { imagesOnly: true })
        if (problem) return setMessage({ type: 'error', text: problem })
        const image = await attempt('upload', () => call(() => adminApi.uploadArticleImage(picked)))
        if (image) use(image)
    }
    const insert = (picked) => upload(picked, (image) => text.current.insertImage(image))
    const chooseCover = (picked) => upload(picked, (image) => { setCover(image); touch() })
    const target = useRef(insert)
    const pick = (use) => { target.current = use; file.current.click() }

    const isLive = article.status === 'published'
    // Ctrl+S chạy được dù con trỏ đang ở đâu
    const onSaveKey = useRef(null)
    onSaveKey.current = () => { if (!busy && dirty.current) save() }
    useEffect(() => {
        const shortcut = (event) => {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return
            event.preventDefault()
            onSaveKey.current()
        }
        window.addEventListener('keydown', shortcut)
        return () => window.removeEventListener('keydown', shortcut)
    }, [])

    return (
        <section className="app-card admin-card admin-article">
            <div className="admin-article__bar">
                {isLive ? <Tag tone="green">Đang đăng</Tag> : <Tag>Bản nháp</Tag>}
                <small>{(busy === 'upload' && 'Đang tải ảnh…') || (busy && 'Đang xử lý…') || (isDirty && 'Có thay đổi chưa lưu') || (article._id ? `Đã lưu ${formatTime(article.updatedAt)}` : 'Bài mới')}</small>
                <span className="admin-article__actions">
                    <Button size="small" onClick={() => setPreview(preview ? null : text.current.read())}>{preview ? 'Viết tiếp' : 'Xem trước'}</Button>
                    {isLive && <Button size="small" component={Link} to={articlePath(article)} target="_blank">Mở bài</Button>}
                    {isLive && <Button size="small" color="error" disabled={Boolean(busy)} onClick={unpublish}>Gỡ xuống</Button>}
                    {!isLive && article._id && <Button size="small" color="error" disabled={Boolean(busy)} onClick={() => setIsDeleting(true)}>Xóa</Button>}
                    <Button size="small" variant={isLive ? 'contained' : 'outlined'} disabled={Boolean(busy) || !isDirty} onClick={save}>{isLive ? 'Cập nhật' : 'Lưu nháp'}</Button>
                    {!isLive && <Button size="small" variant="contained" disabled={Boolean(busy)} onClick={publish}>Đăng bài</Button>}
                </span>
            </div>
            {message && <Alert severity={message.type} onClose={() => setMessage(null)}>{message.text}</Alert>}

            {preview && <article className="article"><ArticleHead title={title || 'Chưa có tiêu đề'} summary={summary} cover={cover} author={article.author} publishedAt={article.publishedAt ?? new Date()} /><ArticleBody blocks={preview} /></article>}
            {/* Ẩn chứ không gỡ, để giữ con trỏ và lịch sử hoàn tác */}
            <Stack spacing={2} sx={preview ? { display: 'none' } : undefined}>
                <TextField label="Tiêu đề" value={title} onChange={edit(setTitle)} slotProps={{ htmlInput: { maxLength: 150 } }} className="admin-article__title" multiline />
                <TextField label="Tóm tắt" multiline value={summary} onChange={edit(setSummary)} slotProps={{ htmlInput: { maxLength: 300 } }} helperText="Hiện ở danh sách và đầu bài. Để trống thì danh sách lấy những câu đầu tiên của bài." />
                <div className="admin-article__cover">
                    {cover && <img src={sized(cover.url, 480)} alt="Ảnh bìa" />}
                    <Button variant="outlined" startIcon={<AddPhotoAlternateOutlined />} disabled={Boolean(busy)} onClick={() => pick(chooseCover)}>{cover ? 'Đổi ảnh bìa' : 'Chọn ảnh bìa'}</Button>
                    {cover && <Button color="error" onClick={() => { setCover(null); touch() }}>Bỏ ảnh bìa</Button>}
                </div>
                <RichText ref={text} initial={start.blocks} onChange={onChange} uploadImage={insert} onPickImage={() => pick(insert)} />
            </Stack>
            <input ref={file} type="file" hidden accept={IMAGE_TYPES.join(',')} onChange={(event) => {
                const [picked] = event.target.files
                // Để chọn lại đúng file đó vẫn chạy
                event.target.value = ''
                if (picked) target.current(picked)
            }} />

            <Dialog open={isDeleting} onClose={() => setIsDeleting(false)} maxWidth="xs" fullWidth>
                <DialogTitle>Xóa bài này?</DialogTitle>
                <DialogContent>Bài viết sẽ mất hẳn, không khôi phục được.</DialogContent>
                <DialogActions><Button onClick={() => setIsDeleting(false)}>Hủy</Button><Button color="error" variant="contained" onClick={remove}>Xóa bài</Button></DialogActions>
            </Dialog>
            <Dialog open={blocker.state === 'blocked'} onClose={() => blocker.reset()} maxWidth="xs" fullWidth>
                <DialogTitle>Rời trang mà không lưu?</DialogTitle>
                <DialogContent>Những thay đổi chưa lưu sẽ mất.</DialogContent>
                <DialogActions><Button onClick={() => blocker.proceed()} color="error">Rời trang</Button><Button variant="contained" onClick={() => blocker.reset()}>Ở lại</Button></DialogActions>
            </Dialog>
        </section>
    )
}

export default function ArticleEditor() {
    const { id } = useParams()
    const { call } = useAdmin()
    const navigate = useNavigate()
    const [start, setStart] = useState(null)
    const [error, setError] = useState('')
    // Bài mới lưu lần đầu thì địa chỉ đổi từ "new" sang mã bài, khung soạn vẫn giữ nguyên
    const previous = useRef(null)

    const load = useCallback(() => {
        const isJustSaved = previous.current === 'new' && id !== 'new' && window.history.state?.usr?.saved
        previous.current = id
        if (isJustSaved) return
        setError('')
        setStart(null)
        if (id === 'new') return setStart({ key: 'new', article: EMPTY })
        call(() => adminApi.article(id)).then((article) => { if (previous.current === id) setStart({ key: id, article }) }, (failure) => setError(errorMessage(failure)))
    }, [id, call])
    useEffect(() => { load() }, [load])

    if (error) return <p className="admin-note" role="alert">{error} <Button size="small" onClick={load}>Thử lại</Button></p>
    if (!start) return <p className="admin-note"><CircularProgress size={24} aria-label="Đang tải" /></p>
    return <>
        <Link to="/admin/articles" className="admin-back">← Danh sách bài viết</Link>
        <Editor key={start.key} start={start.article} onDeleted={() => navigate('/admin/articles', { replace: true })} />
    </>
}
