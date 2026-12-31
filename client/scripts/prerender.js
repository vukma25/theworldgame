/**
 * Chạy sau `react-scripts build`. Ứng dụng vẽ bằng JavaScript nên HTML gốc chỉ là khung trống; bước này viết cho mỗi
 * trang công khai một file HTML riêng có tiêu đề, mô tả, dữ liệu có cấu trúc và nội dung đọc được ngay.
 * Bài viết đổi sau khi build nên do api/news.js lo.
 */
const { mkdirSync, readFileSync, writeFileSync } = require('fs')
const { dirname, join } = require('path')
const { site, pages, guides, games, layout, hero, gameList, gameBody, renderPage, breadcrumb, PUBLISHER } = require('./html')

const BUILD = join(__dirname, '../build')
const shell = readFileSync(join(BUILD, 'index.html'), 'utf8')
const { files } = JSON.parse(readFileSync(join(BUILD, 'asset-manifest.json'), 'utf8'))
const write = (file, text) => {
    mkdirSync(dirname(join(BUILD, file)), { recursive: true })
    writeFileSync(join(BUILD, file), text)
}

/** Tải sẵn mã của đúng trang này, khỏi đợi mã chung chạy xong mới biết cần gì. Tên lấy từ webpackChunkName trong src/index.js. */
const preload = (path) => {
    const name = `page-${path.slice(1) || 'home'}`
    const urls = Object.values(files).filter((url) => new RegExp(`/${name}\\.[^/]*\\.(js|css)$`).test(url))
    if (!urls.some((url) => url.endsWith('.js'))) throw new Error(`Không thấy file ${name} trong bản build, xem lại src/index.js`)
    return urls.map((url) => (url.endsWith('.css') ? `<link rel="stylesheet" href="${url}"/>` : `<link rel="preload" as="script" href="${url}"/>`)).join('')
}

const picture = (path) => ({ url: `${site.url}/og/${path.slice(1)}.jpg`, width: 1200, height: 630 })
const listData = { '@type': 'ItemList', itemListElement: games.map(({ path, name }, i) => ({ '@type': 'ListItem', position: i + 1, name, url: site.url + path })) }

const publish = (path, options) => write(path === '/' ? 'index.html' : `${path.slice(1)}/index.html`, renderPage(shell, { ...pages[path], path, extra: preload(path), ...options }))

publish('/', {
    data: [{ '@type': 'WebSite', '@id': `${site.url}/#website`, name: site.name, alternateName: [site.shortName, 'The World Game'], url: `${site.url}/`, inLanguage: 'vi', description: site.description, publisher: { '@id': PUBLISHER['@id'] } }, PUBLISHER, listData],
    body: layout(hero(pages['/']) + gameList()),
})
publish('/games', { data: [breadcrumb(['/games', 'Trò chơi']), listData], body: layout(hero(pages['/games']) + gameList()) })
for (const game of games) {
    const { path, name, description, genre, isOnline, operatingSystem = 'Any' } = game
    if (!guides[path]) throw new Error(`src/seo/guides.json thiếu ${path}`)
    publish(path, {
        image: picture(path),
        data: [{
            '@type': ['VideoGame', 'WebApplication'], name, description, url: site.url + path, image: picture(path).url, genre, inLanguage: 'vi',
            applicationCategory: 'GameApplication', operatingSystem, browserRequirements: 'Cần bật JavaScript', gamePlatform: 'Web browser',
            playMode: isOnline ? ['SinglePlayer', 'MultiPlayer'] : 'SinglePlayer', isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: 0, priceCurrency: 'VND' }, publisher: PUBLISHER,
        }, breadcrumb(['/games', 'Trò chơi'], [path, name])],
        body: gameBody(game),
    })
}

// Khung cho các trang riêng tư, và cho trang bài viết khi api/news.js cần
write('app.html', renderPage(shell, { title: site.name }))
// api/not-found.js trả file này với mã 404 cho địa chỉ không tồn tại
write('404.html', renderPage(shell, { title: `Không tìm thấy trang | ${site.name}`, body: layout(hero({ intro: 'Trang bạn tìm không tồn tại hoặc đã được chuyển đi.' }, 'Không tìm thấy trang')) }))

// Trang riêng tư không ghi trong robots.txt: bị chặn thì bot không đọc được thẻ noindex
write('robots.txt', `User-agent: *\nDisallow: /api/\n\nSitemap: ${site.url}/sitemap.xml\nSitemap: ${site.url}/sitemap-news.xml\n`)
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(pages).map((path) => `  <url><loc>${site.url}${path}</loc></url>`).join('\n')}\n</urlset>\n`)

console.log(`Đã viết HTML cho ${games.length + 2} trang, sitemap và robots.txt.`)
