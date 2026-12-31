import GameIcon from '../../GameIcon/GameIcon'

/** Mọi trang chơi. Thanh trên, menu điện thoại, trang chủ, trang Games và footer đều đọc từ đây.
 * Thêm trò mới thì viết cả nội dung trong src/seo (pages.json, guides.json), nếu không bản build không có trang cho công cụ tìm kiếm. */
export const games = [
    { path: '/chess', name: 'Cờ vua', short: 'Đấu trí trên 64 ô', icon: <GameIcon name="chess" /> },
    { path: '/caro', name: 'Cờ caro', short: 'Năm quân thẳng hàng là thắng', icon: <GameIcon name="caro" /> },
    { path: '/minesweeper', name: 'Dò mìn', short: 'Tìm hết mìn mà không giẫm phải', icon: <GameIcon name="minesweeper" /> },
    { path: '/sudoku', name: 'Sudoku', short: 'Điền số cho kín bảng', icon: <GameIcon name="sudoku" /> },
    { path: '/wordle', name: 'Wordle', short: 'Đoán từ tiếng Anh bí ẩn', icon: <GameIcon name="wordle" /> },
    { path: '/memory', name: 'Lật thẻ', short: 'Nhớ và ghép các cặp giống nhau', icon: <GameIcon name="memory" /> },
    { path: '/fastfinger', name: 'Gõ nhanh', short: 'Gõ thật nhanh và chính xác', icon: <GameIcon name="fastfinger" /> },
    { path: '/snake', name: 'Rắn săn mồi', short: 'Ăn mồi để dài ra', icon: <GameIcon name="snake" /> },
    // Chỉ điều khiển bằng bàn phím
    { path: '/tank-battle', name: 'Đấu xe tăng', short: 'Lái xe tăng và bắn, chỉ dùng bàn phím', icon: <GameIcon name="tank-battle" />, keyboardOnly: true },
]

const titles = {
    '/games': 'Trò chơi',
    '/leaderboard': 'Bảng xếp hạng',
    '/shop': 'Cửa hàng',
    '/news': 'Tin tức',
    '/chat': 'Trò chuyện',
    '/notification': 'Thông báo',
    '/profile': 'Hồ sơ',
    '/settings': 'Cài đặt',
    '/search': 'Tìm kiếm',
    '/admin': 'Quản trị',
    '/login': 'Đăng nhập',
    '/auth/callback': 'Đăng nhập',
    '/register': 'Đăng ký',
    '/forgot-password': 'Quên mật khẩu',
}

export const authPages = ['/login', '/auth/callback', '/register', '/forgot-password']

/** Bỏ dấu "/" thừa ở cuối, "/profile/<id>" tính là "/profile", mọi trang con của "/admin", "/news" cũng vậy. */
export const pageOf = (pathname) => pathname.replace(/\/+$/, '').replace(/^\/(profile|admin|news)\/.*/, '/$1') || '/'

export const findGame = (page) => games.find(({ path }) => path === page)

export const titleOf = (page) => findGame(page)?.name ?? titles[page] ?? 'Không tìm thấy trang'
