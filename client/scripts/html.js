/** Dựng HTML có sẵn nội dung và thẻ SEO. Dùng cho cả lúc build (prerender.js) lẫn hàm chạy trên Vercel (thư mục api). */
const { site, pages } = require('../src/seo/pages.json')
const guides = require('../src/seo/guides.json')

const games = Object.entries(pages).filter(([, { genre }]) => genre).map(([path, page]) => ({ path, ...page }))
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char])
const link = (path, text) => `<a href="${esc(path)}">${esc(text)}</a>`

// --- Phần <head> ---
/** Dấu "<" trong JSON phải đổi đi, nếu không chữ "</script>" trong bài viết sẽ đóng thẻ sớm. */
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replace(/</g, '\\u003c')}</script>`

/** `path` là địa chỉ chính thức của trang; không có thì trang không được lên kết quả tìm kiếm. */
const renderPage = (shell, { title, description = site.description, path, image, type = 'website', data, extra = '', body = '' }) => {
    const picture = image ?? { url: `${site.url}/og/home.jpg`, width: 1200, height: 630 }
    const tags = path ? [
        `<link rel="canonical" href="${esc(site.url + path)}"/>`,
        '<meta name="robots" content="max-image-preview:large"/>',
        ...Object.entries({
            'og:site_name': site.name, 'og:locale': 'vi_VN', 'og:type': type, 'og:title': title, 'og:description': description,
            'og:url': site.url + path, 'og:image': picture.url, 'og:image:width': picture.width, 'og:image:height': picture.height, 'og:image:alt': title,
        }).map(([property, content]) => `<meta property="${property}" content="${esc(content)}"/>`),
        '<meta name="twitter:card" content="summary_large_image"/>',
        data ? jsonLd(data) : '',
    ] : ['<meta name="robots" content="noindex"/>']

    const swap = (html, pattern, text) => {
        if (!pattern.test(html)) throw new Error(`index.html thiếu ${pattern}`)
        // Thay bằng hàm để ký tự "$" trong nội dung không bị hiểu thành mẫu thay thế
        return html.replace(pattern, () => text)
    }
    let html = swap(shell, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    html = swap(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(description)}"/>`)
    html = swap(html, /<\/head>/, `${tags.join('')}${extra}${body ? STYLE : ''}</head>`)
    return swap(html, /<div id="root"><\/div>/, `<div id="root">${body}</div>`)
}

// --- Phần nội dung: hiện ra ngay khi mở trang, React tải xong thì thay bằng giao diện thật ---
const STYLE = `<style>
.pre{max-width:112rem;margin:0 auto;padding:0 1.6rem 4rem;font-size:1.5rem;line-height:1.65}
.pre>header,.pre>footer{display:flex;flex-wrap:wrap;gap:.8rem 2rem;align-items:center;min-height:5.6rem}
.pre>header a:first-child{font-weight:700;color:#0033C9}
.pre-hero{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2rem;min-height:calc(100vh - 5.6rem);text-align:center}
.pre-hero p{max-width:60ch}
.pre-hero--wait::after{content:"Đang tải trò chơi…";color:#64748B}
.pre h1{font-size:2.8rem;line-height:1.3}.pre h2{margin:2.4rem 0 .8rem;font-size:2.2rem}.pre h3{margin:2rem 0 .8rem;font-size:1.6rem}
.pre ul,.pre ol{padding-left:2rem}.pre dt{margin-top:1.2rem;font-weight:600}.pre img{max-width:100%;height:auto}.pre p{margin:.8rem 0}
</style>`

const layout = (content) => `<div class="pre"><header>${link('/', site.name)}${link('/games', 'Trò chơi')}${link('/news', 'Tin tức')}</header><main>${content}</main><footer>${games.map(({ path, name }) => link(path, name)).join('')}</footer></div>`
const hero = ({ heading, intro }, name = heading, waiting = '') => `<div class="pre-hero${waiting}"><h1>${esc(name)}</h1><p>${esc(intro)}</p></div>`
const list = (items) => `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`
const gameList = () => `<h2>Các trò chơi</h2><ul>${games.map(({ path, name, description }) => `<li><h3>${link(path, name)}</h3><p>${esc(description)}</p></li>`).join('')}</ul>`

const gameBody = ({ path, name }) => {
    const guide = guides[path]
    return layout(`${hero(guide, name, ' pre-hero--wait')}
<article><h2>${esc(guide.heading)}</h2>${guide.sections.map(({ title, items }) => `<section><h3>${esc(title)}</h3>${list(items)}</section>`).join('')}
<section><h3>Câu hỏi thường gặp</h3><dl>${guide.faq.map(([question, answer]) => `<dt>${esc(question)}</dt><dd>${esc(answer)}</dd>`).join('')}</dl></section>
<nav><h3>Trò chơi khác</h3><ul>${guide.related.map((to) => `<li>${link(to, pages[to].name)}</li>`).join('')}</ul></nav></article>`)
}

// --- Dữ liệu có cấu trúc ---
const PUBLISHER = { '@type': 'Organization', '@id': `${site.url}/#organization`, name: site.name, url: `${site.url}/`, logo: { '@type': 'ImageObject', url: `${site.url}/icon-512.png`, width: 512, height: 512 } }
const breadcrumb = (...steps) => ({
    '@type': 'BreadcrumbList',
    itemListElement: [['/', 'Trang chủ'], ...steps].map(([path, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site.url + path })),
})

module.exports = { site, pages, guides, games, esc, link, layout, hero, gameList, gameBody, renderPage, breadcrumb, PUBLISHER }
