/**
 * Vẽ biểu tượng trang (public/icon-*.png, favicon.ico) và ảnh xem trước khi chia sẻ (public/og). Sửa logo hoặc thêm trò
 * chơi thì chạy lại: node scripts/build-brand.js [đường dẫn tới Chrome hoặc Edge]
 */
const { execFileSync } = require('child_process')
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('fs')
const { tmpdir } = require('os')
const { join } = require('path')
const { pathToFileURL } = require('url')
const { renderToStaticMarkup } = require('react-dom/server')
const { createElement } = require('react')
const { games, site } = require('./html')

const PUBLIC = join(__dirname, '../public')
const BROWSER = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const temp = mkdtempSync(join(tmpdir(), 'brand-'))

// Dùng lại đúng logo trong ứng dụng
const { code } = require('@babel/core').transformFileSync(join(__dirname, '../src/Components/GameIcon/GameIcon.js'), {
    babelrc: false, configFile: false, presets: [[require.resolve('@babel/preset-env'), { targets: { node: 'current' } }], [require.resolve('@babel/preset-react'), { runtime: 'automatic' }]],
})
const icons = { exports: {} }
new Function('module', 'exports', 'require', code)(icons, icons.exports, require)
const icon = (path) => renderToStaticMarkup(createElement(icons.exports.default, { name: path.slice(1) }))

const COLORS = ':root{--brand-primary:#00CF6A;--brand-secondary:#0033C9;--white:#fff}*{margin:0;box-sizing:border-box}body{font-family:Inter,"Segoe UI",sans-serif;overflow:hidden}'
const shoot = (file, width, height, css, body) => {
    const page = join(temp, 'page.html')
    writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${COLORS}${css}</style>${body}`)
    execFileSync(BROWSER, ['--headless', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000', `--user-data-dir=${join(temp, 'profile')}`,
        `--window-size=${width},${height}`, `--screenshot=${join(PUBLIC, file)}`, pathToFileURL(page).href], { stdio: 'ignore' })
}

// --- Biểu tượng: vẽ to bằng SVG để cỡ nào cũng nét ---
const badge = (size, radius) => shoot(`icon-${size}.png`, size, size, 'svg{display:block}', `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#00CF6A"/><stop offset="1" stop-color="#0033C9"/></linearGradient></defs><rect width="100" height="100" rx="${radius}" fill="url(#g)"/><text x="50" y="63" text-anchor="middle" font-size="37" font-weight="800" letter-spacing="-2" fill="#fff" font-family="Inter,Segoe UI,Arial">TWG</text></svg>`)

// --- Ảnh chia sẻ 1200 × 630 ---
const CARD = 'body{width:1200px;height:630px;display:flex;align-items:center;gap:72px;padding:0 88px;color:#fff;background:radial-gradient(circle at 85% 10%,#1F57F5,transparent 55%),linear-gradient(135deg,#0033C9,#001A66)}.logo{display:grid;gap:22px;flex:none}.logo svg{display:block;filter:drop-shadow(0 14px 30px rgb(0 0 0/.35))}h1{font-size:84px;line-height:1.08;letter-spacing:-2px}p{margin-top:26px;font-size:34px;line-height:1.4;color:#D6E0FF}b{display:block;margin-top:40px;font-size:28px;color:#5CF0A5}'
const card = (file, logo, title, text) => shoot(`og/${file}.jpg`, 1200, 630, `${CARD}${logo.css}`, `<div class="logo">${logo.html}</div><div><h1>${title}</h1><p>${text}</p><b>${site.name}</b></div>`)

try {
    mkdirSync(join(PUBLIC, 'og'), { recursive: true })
    for (const size of [512, 192]) badge(size, 24)
    // iOS tự bo góc, để vuông cho khỏi hở góc đen
    badge(180, 0)
    writeFileSync(join(PUBLIC, 'apple-touch-icon.png'), readFileSync(join(PUBLIC, 'icon-180.png')))
    badge(48, 24)
    const png = readFileSync(join(PUBLIC, 'icon-48.png'))
    const head = Buffer.alloc(22)
    head.writeUInt16LE(1, 2)
    head.writeUInt16LE(1, 4)
    head.set([48, 48, 0, 0], 6)
    head.writeUInt16LE(1, 10)
    head.writeUInt16LE(32, 12)
    head.writeUInt32LE(png.length, 14)
    head.writeUInt32LE(22, 18)
    writeFileSync(join(PUBLIC, 'favicon.ico'), Buffer.concat([head, png]))
    for (const size of [180, 48]) rmSync(join(PUBLIC, `icon-${size}.png`))

    card('home', { css: '.logo{grid-template-columns:repeat(3,1fr)}.logo svg{font-size:128px}h1{font-size:72px}', html: games.map(({ path }) => icon(path)).join('') }, 'Thế giới trò chơi', 'Chơi cờ vua, caro, sudoku và nhiều trò khác, miễn phí trên trình duyệt')
    for (const { path, name, genre, isOnline } of games) {
        card(path.slice(1), { css: '.logo svg{font-size:330px}', html: icon(path) }, name, `${genre} · ${isOnline ? 'Chơi với máy hoặc đấu online' : 'Chơi miễn phí trên trình duyệt'}`)
    }
} finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 5 })
}
