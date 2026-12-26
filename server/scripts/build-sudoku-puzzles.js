/**
 * Dựng kho đề Sudoku gốc: npm run build:sudoku (mất vài phút, chỉ cần chạy lại khi đổi VARIANTS).
 * Server không tạo đề lúc chơi vì đề 16x16 tính rất lâu và sẽ làm nghẽn mọi yêu cầu khác.
 * Mỗi đề gốc được xáo trộn khi phát ra, xem modules/sudoku/engine.js.
 */
import { randomInt } from 'crypto';
import { writeFile } from 'fs/promises';
import { VARIANTS } from '../modules/sudoku/variants.js';

const PER_VARIANT = 12;
const ATTEMPTS = 40;
const MAX_NODES = 4000;

const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i -= 1) {
        const j = randomInt(i + 1);
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
};

/** Tìm một lời giải. `banned` = [ô, số] không được dùng. Trả về null nếu không có, undefined nếu quá lâu. */
const solve = (size, start, banned = null) => {
    const box = Math.sqrt(size);
    const full = (1 << size) - 1;
    const grid = [...start];
    const rows = Array(size).fill(0);
    const cols = Array(size).fill(0);
    const boxes = Array(size).fill(0);
    const place = (cell, bit) => {
        const row = Math.floor(cell / size);
        const col = cell % size;
        rows[row] ^= bit;
        cols[col] ^= bit;
        boxes[Math.floor(row / box) * box + Math.floor(col / box)] ^= bit;
    };
    grid.forEach((value, cell) => { if (value) place(cell, 1 << (value - 1)); });
    let nodes = 0;

    const step = () => {
        nodes += 1;
        if (nodes > MAX_NODES) return undefined;
        let best = -1;
        let bestMask = 0;
        let bestCount = size + 1;
        for (let cell = 0; cell < grid.length && bestCount > 1; cell += 1) {
            if (grid[cell]) continue;
            const row = Math.floor(cell / size);
            const col = cell % size;
            let mask = full & ~(rows[row] | cols[col] | boxes[Math.floor(row / box) * box + Math.floor(col / box)]);
            if (banned?.[0] === cell) mask &= ~(1 << (banned[1] - 1));
            let count = 0;
            for (let rest = mask; rest; rest &= rest - 1) count += 1;
            if (count < bestCount) [best, bestMask, bestCount] = [cell, mask, count];
        }
        if (best === -1) return grid;
        const bits = shuffle(Array.from({ length: size }, (_, i) => 1 << i).filter((bit) => bestMask & bit));
        for (const bit of bits) {
            grid[best] = 32 - Math.clz32(bit);
            place(best, bit);
            const found = step();
            if (found !== null) return found;
            place(best, bit);
            grid[best] = 0;
        }
        return null;
    };
    return step();
};

const createSolution = (size) => {
    for (;;) {
        const grid = solve(size, Array(size * size).fill(0));
        if (grid) return grid;
    }
};

/** Xóa dần các ô mà đề vẫn chỉ có đúng một lời giải. Không chắc chắn thì giữ ô đó lại. */
const createPuzzle = (size, blanks) => {
    const solution = createSolution(size);
    const puzzle = [...solution];
    let removed = 0;
    for (const cell of shuffle(solution.map((_, index) => index))) {
        if (removed === blanks) break;
        puzzle[cell] = 0;
        if (solve(size, puzzle, [cell, solution[cell]]) === null) removed += 1;
        else puzzle[cell] = solution[cell];
    }
    return { solution, puzzle, removed };
};

const encode = (grid) => grid.map((value) => (value ? String.fromCharCode(64 + value) : '.')).join('');

const pool = {};
for (const [size, difficulties] of Object.entries(VARIANTS)) {
    pool[size] = {};
    for (const [difficulty, blanks] of Object.entries(difficulties)) {
        const found = [];
        for (let i = 0; i < ATTEMPTS && found.filter(({ removed }) => removed === blanks).length < PER_VARIANT; i += 1) {
            found.push(createPuzzle(Number(size), blanks));
        }
        // Mọi đề trên cùng một bảng phải có số ô trống bằng nhau thì so thời gian mới công bằng.
        const counts = [...new Set(found.map(({ removed }) => removed))].sort((a, b) => b - a);
        const target = counts.find((count) => found.filter(({ removed }) => removed >= count).length >= PER_VARIANT);
        pool[size][difficulty] = found.filter(({ removed }) => removed >= target).slice(0, PER_VARIANT).map(({ solution, puzzle, removed }) => {
            const blanksLeft = shuffle(puzzle.flatMap((value, cell) => (value ? [] : [cell])));
            for (const cell of blanksLeft.slice(0, removed - target)) puzzle[cell] = solution[cell];
            return { solution: encode(solution), puzzle: encode(puzzle) };
        });
        console.log(`${size}x${size} ${difficulty}: ${pool[size][difficulty].length} đề, ${target} ô trống (muốn ${blanks})`);
    }
}
await writeFile(new URL('../modules/sudoku/puzzles.json', import.meta.url), `${JSON.stringify(pool, null, 1)}\n`);
