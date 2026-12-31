import { formatDuration } from '../../lib/formatDuration'

const rated = {
    order: 'Điểm cao nhất đứng đầu. W: thắng, L: thua, D: hòa.',
    stats: ({ rating, wins, losses, draws }) => ({ value: rating, unit: 'điểm', note: `${wins}W · ${losses}L${draws ? ` · ${draws}D` : ''}` }),
}
const seconds = (timeMs) => `${(timeMs / 1000).toLocaleString('vi')} giây`

/**
 * Cách hiện số liệu của từng game: con số chính kèm đơn vị, `note` là phần phụ, `exact` là số chưa rút gọn để rê chuột xem.
 * Thứ tự xếp hạng do server quyết định, `order` chỉ giải thích lại.
 */
export const DISPLAY = {
    minesweeper: { order: 'Thời gian ngắn nhất đứng đầu.', stats: ({ timeMs }) => ({ value: formatDuration(timeMs, true), exact: seconds(timeMs) }) },
    sudoku: { order: 'Thời gian ngắn nhất đứng đầu.', stats: ({ timeMs, mistakes }) => ({ value: formatDuration(timeMs, true), note: `${mistakes} lỗi`, exact: seconds(timeMs) }) },
    wordle: {
        order: 'Chuỗi thắng liên tiếp dài nhất đứng đầu.',
        stats: ({ streak, totalGuesses }) => ({ value: streak, unit: 'ván thắng', note: `~${Math.round(totalGuesses / streak)} lượt/ván`, exact: `${totalGuesses} lượt trong ${streak} ván` })
    },
    memory: { order: 'Ít lượt lật nhất đứng đầu.', stats: ({ moves, timeMs }) => ({ value: moves, unit: 'lượt', note: formatDuration(timeMs, true), exact: seconds(timeMs) }) },
    fastfinger: { order: 'Gõ nhanh nhất đứng đầu.', stats: ({ wpm, accuracy }) => ({ value: Math.round(wpm), unit: 'từ/phút', note: `đúng ${Math.round(accuracy)}%`, exact: `${wpm} từ/phút, đúng ${accuracy}%` }) },
    snake: { order: 'Điểm cao nhất đứng đầu.', stats: ({ score, length }) => ({ value: score, unit: 'điểm', note: `dài ${length} ô` }) },
    chess: rated,
    caro: rated,
    'tank-battle': rated,
}
