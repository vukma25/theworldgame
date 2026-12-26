import { Link } from 'react-router-dom'
import { articlePath, formatDay, sized } from '../../lib/article'
import '../../assets/styles/News.css'

export default function ArticleCard({ article }) {
    const { title, excerpt, cover, publishedAt } = article
    return (
        <Link to={articlePath(article)} className="news-card">
            <span className="news-card__image">{cover ? <img src={sized(cover.url, 720)} alt="" loading="lazy" /> : <b aria-hidden="true">TWG</b>}</span>
            <span className="news-card__text">
                <small>{formatDay(publishedAt)}</small>
                <strong>{title}</strong>
                <span>{excerpt}</span>
            </span>
        </Link>
    )
}
