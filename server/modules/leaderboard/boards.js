/**
 * Luật xếp hạng của từng game. Thêm game mới chỉ cần thêm một mục ở đây rồi gọi recordResult khi xong ván.
 * rank() đổi số liệu của ván thành { score, tiebreak } với quy ước LỚN HƠN LÀ TỐT HƠN.
 */
export const GAMES = Object.freeze({
    minesweeper: {
        name: 'Dò mìn',
        boards: { easy: 'Dễ', medium: 'Vừa', hard: 'Khó' },
        rank: ({ timeMs }) => ({ score: -timeMs, tiebreak: 0 }),
    },
    sudoku: {
        name: 'Sudoku',
        boards: {
            '4-easy': '4x4 Dễ', '4-medium': '4x4 Vừa', '4-hard': '4x4 Khó',
            '9-easy': '9x9 Dễ', '9-medium': '9x9 Vừa', '9-hard': '9x9 Khó', '9-expert': '9x9 Rất khó',
            '16-easy': '16x16 Dễ', '16-medium': '16x16 Vừa', '16-hard': '16x16 Khó',
        },
        rank: ({ timeMs, mistakes }) => ({ score: -timeMs, tiebreak: 0 - mistakes }),
    },
    wordle: {
        name: 'Wordle',
        boards: { 4: '4 chữ cái', 5: '5 chữ cái', 6: '6 chữ cái', 7: '7 chữ cái', 8: '8 chữ cái' },
        // Chuỗi thắng dài nhất, bằng nhau thì ai đoán trung bình ít lượt hơn.
        rank: ({ streak, totalGuesses }) => ({ score: streak, tiebreak: -totalGuesses / streak }),
    },
    memory: {
        name: 'Lật thẻ',
        boards: { 16: '16 thẻ', 20: '20 thẻ', 24: '24 thẻ', 30: '30 thẻ', 36: '36 thẻ' },
        rank: ({ moves, timeMs }) => ({ score: -moves, tiebreak: -timeMs }),
    },
    fastfinger: {
        name: 'Gõ nhanh',
        boards: { 15: '15 giây', 30: '30 giây', 60: '60 giây', 120: '120 giây' },
        rank: ({ wpm, accuracy }) => ({ score: wpm, tiebreak: accuracy }),
    },
    snake: {
        name: 'Rắn săn mồi',
        boards: {
            free: 'Không viền', border: 'Có viền', garden: 'Khu vườn', maze: 'Mê cung',
            cross: 'Chữ thập', islands: 'Quần đảo', spiral: 'Xoắn ốc', channels: 'Kênh rạch',
        },
        // Cùng điểm thì ai đạt nhanh hơn
        rank: ({ score, timeMs }) => ({ score, tiebreak: -timeMs }),
    },
    // Game đối kháng xếp theo điểm hiện tại (có lên có xuống) trong `ratings`, không phải kỷ lục cao nhất
    chess: { name: 'Cờ vua', boards: { blitz: 'Cờ chớp · 3 phút', rapid: 'Cờ nhanh · 10 phút' }, isRated: true },
    caro: { name: 'Cờ caro', boards: { 15: '15 × 15' }, isRated: true },
    'tank-battle': { name: 'Đấu xe tăng', boards: { duel: 'Đấu 1vs1' }, isRated: true },
});

export const findBoard = (board) => {
    const [game, variant, ...rest] = String(board).split(':');
    if (rest.length || !Object.hasOwn(GAMES, game) || !Object.hasOwn(GAMES[game].boards, variant)) return null;
    return GAMES[game];
};

export const listBoards = () => Object.entries(GAMES).map(([game, { name, boards }]) => ({
    game, name, boards: Object.entries(boards).map(([variant, label]) => ({ board: `${game}:${variant}`, label })),
}));
