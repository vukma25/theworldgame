/** Giống client/src/Pages/Sudoku/Variant.js. blanks: số ô trống mong muốn khi dựng kho đề. */
export const VARIANTS = Object.freeze({
    4: { easy: 4, medium: 6, hard: 8 },
    9: { easy: 30, medium: 45, hard: 55, expert: 60 },
    // 16x16 ngẫu nhiên chỉ trống được khoảng 155 ô mà vẫn có một lời giải, nên Medium là 140 thay vì 160.
    16: { easy: 120, medium: 140, hard: 190 },
});
