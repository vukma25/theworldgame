/**
 * Địa chỉ server theo môi trường: `npm start` gọi server trên máy, `npm run build` gọi server thật.
 * Đặt REACT_APP_SERVER_URL (không kèm /api) nếu cần trỏ sang nơi khác.
 */
const DEFAULT_URL = process.env.NODE_ENV === 'production'
    ? 'https://theworldgame-server.onrender.com'
    : 'http://localhost:4000'

export const SERVER_URL = (process.env.REACT_APP_SERVER_URL?.trim() || DEFAULT_URL).replace(/\/+$/, '')
export const API_URL = `${SERVER_URL}/api`
