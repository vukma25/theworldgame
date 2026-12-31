/** Phần chung của các hàm trong thư mục api: đọc bài viết từ server. */
const SERVER = (process.env.REACT_APP_SERVER_URL || 'https://theworldgame-server.onrender.com').trim().replace(/\/+$/, '')
// Server miễn phí ngủ khi vắng khách và mất gần một phút để dậy, không bắt người đọc đợi lâu vậy
const TIMEOUT_MS = 6000

const fetchApi = async (path) => {
    const response = await fetch(`${SERVER}/api${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`API trả về ${response.status}`)
    return response.json()
}

/** Phải ra đúng địa chỉ như articlePath trong src/lib/article.js. */
const articlePath = ({ _id, title }) => {
    const slug = title.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC').toLowerCase().replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
    return `/news/${slug ? `${slug}-` : ''}${_id}`
}

// Giữ bản trên CDN 5 phút, sau đó vẫn trả bản cũ trong lúc lấy bản mới
const CACHE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=604800'

module.exports = { fetchApi, articlePath, CACHE }
