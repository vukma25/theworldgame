/** /sitemap-news.xml: mọi bài viết đang đăng. */
const { site } = require('../scripts/html')
const { fetchApi, articlePath, CACHE } = require('../scripts/api')

const PAGES_MAX = 50

module.exports = async (req, res) => {
    const urls = []
    try {
        let before = ''
        for (let page = 0; page < PAGES_MAX && before !== null; page += 1) {
            const { articles, next } = await fetchApi(`/article?limit=24${before && `&before=${before}`}`)
            urls.push(...articles.map((article) => `  <url><loc>${site.url}${articlePath(article)}</loc><lastmod>${new Date(article.publishedAt).toISOString()}</lastmod></url>`))
            before = next
        }
    } catch (error) {
        console.error(error)
        res.statusCode = 503
        res.setHeader('Retry-After', '120')
        res.setHeader('Cache-Control', 'no-store')
        return res.end()
    }
    // Chưa có bài nào thì vẫn phải có ít nhất một địa chỉ mới đúng chuẩn sitemap
    if (!urls.length) urls.push(`  <url><loc>${site.url}/news</loc></url>`)
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', CACHE)
    return res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
}
