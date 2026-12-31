/**
 * Tên và mô tả tiếng Việt của các game. Dữ liệu trong bảng `games` viết bằng tiếng Anh từ trước,
 * nên đổi lúc trả ra thay vì sửa database. Game chưa có ở đây thì giữ nguyên chữ trong database.
 */
const TEXTS = {
    chess: ['Cờ vua', 'Chơi với máy, với bạn cùng máy hoặc đấu trực tuyến tính điểm.', 'Chiến thuật'],
    caro: ['Cờ caro', 'Năm quân thẳng hàng là thắng. Chơi với máy hoặc đấu trực tuyến.', 'Chiến thuật'],
    minesweeper: ['Dò mìn', 'Mở hết các ô an toàn mà không giẫm phải mìn.', 'Giải đố'],
    sudoku: ['Sudoku', 'Điền số sao cho không trùng trong hàng, cột và khối.', 'Giải đố'],
    wordle: ['Wordle', 'Đoán từ tiếng Anh bí ẩn trong sáu lượt.', 'Từ vựng'],
    memory: ['Lật thẻ', 'Nhớ vị trí và ghép hết các cặp giống nhau.', 'Trí nhớ'],
    fastfinger: ['Gõ nhanh', 'Thử tốc độ và độ chính xác khi gõ bàn phím.', 'Kỹ năng'],
    snake: ['Rắn săn mồi', 'Ăn mồi để dài ra, đừng đâm vào tường hay chính mình.', 'Giải trí'],
    'tank-battle': ['Đấu xe tăng', 'Lái xe tăng, né đạn và bắn hạ đối thủ. Chơi với máy hoặc đấu 1vs1 trực tuyến.', 'Hành động'],
};

/** `route` trong database viết không thống nhất: "/Chess", "memory game", "Tank Battle". */
const textOf = ({ route, name }) => {
    const slug = (route || name).toLowerCase().replace(/[^a-z0-9]/g, '');
    return Object.entries(TEXTS).find(([key]) => slug.startsWith(key.replace('-', '')))?.[1];
};

export const gameName = (key) => TEXTS[key]?.[0];
export const GAME_KEYS = Object.keys(TEXTS);

export const inVietnamese = (game) => {
    const text = textOf(game);
    if (!text) return game;
    const [name, description, category] = text;
    return { ...game, name, description, category, tags: [category] };
};
