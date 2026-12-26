import { randomInt } from 'crypto';

/** Giống ba mức trong client/src/Pages/MinesweeperPage/Functions.js. duration tính bằng giây. */
export const LEVELS = Object.freeze({
    easy: { rows: 10, cols: 10, mines: 15, duration: 300 },
    medium: { rows: 15, cols: 15, mines: 37, duration: 420 },
    hard: { rows: 25, cols: 25, mines: 100, duration: 600 },
});

export const neighbors = ({ rows, cols }, index) => {
    const row = Math.floor(index / cols);
    const col = index % cols;
    const list = [];
    for (let r = Math.max(row - 1, 0); r <= Math.min(row + 1, rows - 1); r += 1) {
        for (let c = Math.max(col - 1, 0); c <= Math.min(col + 1, cols - 1); c += 1) {
            if (r !== row || c !== col) list.push(r * cols + c);
        }
    }
    return list;
};

/** Đặt mìn sau lần mở đầu tiên: ô đó và các ô quanh nó luôn an toàn. */
export const placeMines = (level, first) => {
    const safe = new Set([first, ...neighbors(level, first)]);
    const cells = Array.from({ length: level.rows * level.cols }, (_, index) => index).filter((index) => !safe.has(index));
    for (let i = 0; i < level.mines; i += 1) {
        const pick = randomInt(i, cells.length);
        [cells[i], cells[pick]] = [cells[pick], cells[i]];
    }
    return cells.slice(0, level.mines).sort((a, b) => a - b);
};

/** Mở một ô an toàn và lan ra vùng trống. Trả về [ô, số mìn xung quanh] của các ô mới mở. */
export const reveal = (level, mines, opened, start) => {
    const seen = new Set(opened);
    if (seen.has(start)) return [];
    const revealed = [];
    const queue = [start];
    seen.add(start);
    while (queue.length) {
        const index = queue.pop();
        const around = neighbors(level, index);
        const count = around.filter((cell) => mines.has(cell)).length;
        revealed.push([index, count]);
        if (count) continue;
        for (const cell of around) {
            if (!seen.has(cell)) {
                seen.add(cell);
                queue.push(cell);
            }
        }
    }
    return revealed;
};
