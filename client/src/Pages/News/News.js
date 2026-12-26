import { useCallback, useEffect, useState } from 'react'
import { Button, CircularProgress } from '@mui/material'
import ArticleCard from '../../Components/Article/ArticleCard'
import { errorMessage } from '../../features/auth/authApi'
import api from '../../lib/api'

export default function News() {
    const [list, setList] = useState({ articles: [], next: undefined })
    const [busy, setBusy] = useState(true)
    const [error, setError] = useState('')

    const load = useCallback(async (before) => {
        setBusy(true)
        setError('')
        try {
            const { data } = await api.get('/article', { params: { before } })
            setList((current) => ({ articles: before ? [...current.articles, ...data.articles] : data.articles, next: data.next }))
        } catch (failure) {
            setError(errorMessage(failure))
        } finally {
            setBusy(false)
        }
    }, [])
    useEffect(() => { load() }, [load])

    const { articles, next } = list
    return (
        <main className="app-page">
            <div className="news-grid">{articles.map((article) => <ArticleCard key={article._id} article={article} />)}</div>
            <div className="news-foot">
                {busy && <CircularProgress size={28} aria-label="Đang tải" />}
                {error && <p role="alert">{error} <Button onClick={() => load(next ?? undefined)}>Thử lại</Button></p>}
                {!busy && !error && !articles.length && <p>Chưa có bài viết nào.</p>}
                {!busy && !error && next && <Button variant="outlined" onClick={() => load(next)}>Xem thêm</Button>}
            </div>
        </main>
    )
}
