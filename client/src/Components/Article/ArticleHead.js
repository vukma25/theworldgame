import { formatDay } from '../../lib/article'
import { Picture } from './ArticleBody'

/** Phần đầu bài: tiêu đề, tóm tắt, người viết và ảnh bìa. */
export default function ArticleHead({ title, summary, cover, author, publishedAt }) {
    return (
        <header className="article-head">
            <h1>{title}</h1>
            {summary && <p className="article-head__summary">{summary}</p>}
            <p className="article-head__meta">{[author?.username, publishedAt && formatDay(publishedAt)].filter(Boolean).join(' · ')}</p>
            {cover && <Picture image={cover} eager />}
        </header>
    )
}
