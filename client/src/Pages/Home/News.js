import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ArticleCard from '../../Components/Article/ArticleCard'
import api from '../../lib/api'

/** Ba bài mới nhất. Chưa có bài hoặc không tải được thì không hiện gì. */
export default function News() {
    const [articles, setArticles] = useState([])
    useEffect(() => {
        let active = true
        api.get('/article', { params: { limit: 3 } }).then(({ data }) => { if (active) setArticles(data.articles) }, () => null)
        return () => { active = false }
    }, [])

    if (!articles.length) return null
    return (
        <section className="games home-news">
            <div className="homepage-container">
                <div className="section-title">
                    <h2>Tin tức</h2>
                    <p><Link to="/news">Xem tất cả tin</Link></p>
                </div>
                <div className="news-grid">{articles.map((article) => <ArticleCard key={article._id} article={article} />)}</div>
            </div>
        </section>
    )
}
