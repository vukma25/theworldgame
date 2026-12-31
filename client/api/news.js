/**
 * HTML có sẵn nội dung cho /news và /news/<bài viết> (nối địa chỉ trong vercel.json). Người đọc vẫn dùng ứng dụng như
 * thường; phần này để công cụ tìm kiếm và khung xem trước của Facebook, Zalo đọc được tiêu đề, ảnh và nội dung bài.
 */
const { site, pages, esc, link, layout, renderPage, breadcrumb, PUBLISHER } = require('../scripts/html')
const { fetchApi, articlePath, CACHE } = require('../scripts/api')

const sized = (url, width) => url.replace('/upload/', `/upload/c_limit,w_${width},q_auto,f_auto/`)
const TAGS = { p: 'p', h2: 'h2', h3: 'h3', quote: 'blockquote' }
const picture = ({ url, width, height }, alt) => `<img src="${esc(sized(url, 1440))}" width="${Number(width) || ''}" height="${Number(height) || ''}" alt="${esc(alt)}"/>`

const spans = (list) => list.map(({ text, bold, italic, href }) => {
    let html = esc(text)
    if (italic) html = `<em>${html}</em>`
    if (bold) html = `<strong>${html}</strong>`
    return href && /^(https?:\/\/|\/(?!\/))/i.test(href) ? `<a href="${esc(href)}">${html}</a>` : html
}).join('')
const block = ({ type, spans: list, items, image, caption }) => {
    if (type === 'image') return `<figure>${picture(image, caption)}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`
    if (items) return `<${type === 'ol' ? 'ol' : 'ul'}>${items.map((item) => `<li>${spans(item)}</li>`).join('')}</${type === 'ol' ? 'ol' : 'ul'}>`
    const tag = TAGS[type] ?? 'p'
    return `<${tag}>${spans(list ?? [])}</${tag}>`
}
const textOf = ({ blocks }) => {
    const text = (blocks.find(({ type }) => type === 'p')?.spans ?? []).map((span) => span.text).join('').replace(/\s+/g, ' ').trim()
    return text.length > 160 ? `${text.slice(0, 160).replace(/\s+\S*$/, '')}…` : text
}

const articlePage = (article) => {
    const path = articlePath(article)
    const { title, summary, cover, blocks, publishedAt, author } = article
    const lead = cover ?? blocks.find(({ type }) => type === 'image')?.image
    const image = lead ? { url: sized(lead.url, 1200), width: Math.min(lead.width, 1200), height: Math.round(lead.height * Math.min(1, 1200 / lead.width)) } : undefined
    const description = summary || textOf(article) || site.description
    return {
        title: `${title} | ${site.name}`, description, path, image, type: 'article',
        data: [{
            '@type': 'NewsArticle', headline: title, description, datePublished: publishedAt, inLanguage: 'vi', mainEntityOfPage: site.url + path,
            ...(image && { image: image.url }), author: author?.username ? { '@type': 'Person', name: author.username } : PUBLISHER, publisher: PUBLISHER,
        }, breadcrumb(['/news', 'Tin tức'], [path, title])],
        body: layout(`<article><h1>${esc(title)}</h1>${summary ? `<p>${esc(summary)}</p>` : ''}${cover ? picture(cover, title) : ''}${blocks.map(block).join('')}</article>`),
    }
}
const listPage = ({ articles }) => ({
    ...pages['/news'], path: '/news', data: [breadcrumb(['/news', 'Tin tức'])],
    body: layout(`<h1>${esc(pages['/news'].heading)}</h1><p>${esc(pages['/news'].intro)}</p><ul>${articles.map((article) => `<li><h2>${link(articlePath(article), article.title)}</h2><p>${esc(article.excerpt)}</p></li>`).join('')}</ul>`),
})
const NOT_FOUND = { title: `Không tìm thấy bài viết | ${site.name}` }

module.exports = async (req, res) => {
    const slug = req.query.slug
    const id = slug && String(slug).match(/[a-f\d]{24}$/i)?.[0]
    const shell = (await (await fetch(`https://${req.headers.host}/app.html`)).text()).replace('<meta name="robots" content="noindex"/>', '')

    let page = NOT_FOUND
    let status = 404
    try {
        const found = slug ? id && await fetchApi(`/article/${id}`) : await fetchApi('/article')
        if (found) {
            page = slug ? articlePage(found) : listPage(found)
            status = 200
        }
        res.setHeader('Cache-Control', status === 200 ? CACHE : 'public, max-age=0, s-maxage=60')
    } catch (error) {
        // Server đang ngủ hoặc lỗi: ứng dụng vẫn mở được và tự tải bài, còn bot thì được báo quay lại sau
        console.error(error)
        page = null
        status = 503
        res.setHeader('Retry-After', '120')
        res.setHeader('Cache-Control', 'no-store')
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.statusCode = status
    res.end(page ? renderPage(shell, page) : shell)
}
