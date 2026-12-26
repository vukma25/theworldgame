import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { sized } from '../../lib/article'
import '../../assets/styles/News.css'

const TAGS = { p: 'p', h2: 'h2', h3: 'h3', quote: 'blockquote' }

function Span({ span: { text, bold, italic, href } }) {
    let content = text
    if (italic) content = <em>{content}</em>
    if (bold) content = <strong>{content}</strong>
    if (!href) return content
    return href.startsWith('/') ? <Link to={href}>{content}</Link> : <a href={href} target="_blank" rel="noopener noreferrer">{content}</a>
}
const Spans = ({ list }) => list.map((span, i) => <Fragment key={i}><Span span={span} /></Fragment>)

export function Picture({ image, caption, width = 1440, eager }) {
    return (
        <figure>
            <img src={sized(image.url, width)} width={image.width} height={image.height} alt={caption ?? ''} loading={eager ? 'eager' : 'lazy'} />
            {caption && <figcaption>{caption}</figcaption>}
        </figure>
    )
}

/** Nội dung bài viết. Dữ liệu là các khối chứ không phải HTML, nên không cần lọc mã độc khi hiển thị. */
export default function ArticleBody({ blocks }) {
    return (
        <div className="article-body">
            {blocks.map((block, i) => {
                if (block.type === 'image') return <Picture key={i} image={block.image} caption={block.caption} />
                if (block.items) {
                    const List = block.type
                    return <List key={i}>{block.items.map((item, j) => <li key={j}><Spans list={item} /></li>)}</List>
                }
                const Tag = TAGS[block.type]
                return <Tag key={i}><Spans list={block.spans} /></Tag>
            })}
        </div>
    )
}
