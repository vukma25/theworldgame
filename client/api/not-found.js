/**
 * Mọi địa chỉ không có trong vercel.json. Vercel mặc định trả index.html với mã 200 cho ứng dụng React, khiến công cụ
 * tìm kiếm coi địa chỉ sai là một trang thật; ở đây vẫn mở ứng dụng nhưng trả đúng mã 404.
 */
module.exports = async (req, res) => {
    const page = await (await fetch(`https://${req.headers.host}/404.html`)).text()
    res.statusCode = 404
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600')
    res.end(page)
}
