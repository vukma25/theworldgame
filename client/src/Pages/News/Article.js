import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button, CircularProgress } from '@mui/material'
import ArticleBody from '../../Components/Article/ArticleBody'
import ArticleCard from '../../Components/Article/ArticleCard'
import ArticleHead from '../../Components/Article/ArticleHead'
import { errorMessage } from '../../features/auth/authApi'
import api from '../../lib/api'
import { articleId, articlePath } from '../../lib/article'
import { articleTitle, setSeo } from '../../seo/useSeo'
import NotFoundPage from '../NotFound/NotFound'

/** Bài không có tóm tắt thì lấy phần đầu bài làm mô tả. */
const firstText = (blocks) => blocks.find(({ type }) => type === 'p')?.spans.map(({ text }) => text).join('').slice(0, 200) || undefined

function Reader({ id }) {
    const [article, setArticle] = useState(null)
    const [others, setOthers] = useState([])
    const [error, setError] = useState(null)
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        let active = true
        setError(null)
        api.get(`/article/${id}`).then(({ data }) => { if (active) setArticle(data) }, (failure) => { if (active) setError(failure) })
        return () => { active = false }
    }, [id, attempt])
    // Phần phụ, không tải được thì thôi
    useEffect(() => {
        let active = true
        api.get('/article', { params: { limit: 4 } }).then(({ data }) => { if (active) setOthers(data.articles.filter(({ _id }) => _id !== id).slice(0, 3)) }, () => null)
        return () => { active = false }
    }, [id])
    useEffect(() => {
        if (!article) return
        setSeo({ title: articleTitle(article.title), description: article.summary || firstText(article.blocks), path: articlePath(article) })
    }, [article])

    if (error?.response?.status === 404) return <NotFoundPage />
    if (error) return <main className="app-center"><p role="alert">{errorMessage(error)}</p><Button variant="outlined" onClick={() => setAttempt((n) => n + 1)}>Thử lại</Button></main>
    if (!article) return <main className="app-center"><CircularProgress aria-label="Đang tải" /></main>
    return (
        <main className="app-page">
            <article className="article">
                <ArticleHead {...article} />
                <ArticleBody blocks={article.blocks} />
            </article>
            {others.length > 0 && (
                <section className="news-more">
                    <h2>Bài khác</h2>
                    <div className="news-grid">{others.map((item) => <ArticleCard key={item._id} article={item} />)}</div>
                </section>
            )}
            <div className="news-foot"><Button component={Link} to="/news">Tất cả bài viết</Button></div>
        </main>
    )
}

export default function Article() {
    const id = articleId(useParams().slug)
    return id ? <Reader key={id} id={id} /> : <NotFoundPage />
}
