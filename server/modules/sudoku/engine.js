import { randomInt } from 'crypto';
import { readFileSync } from 'fs';

const POOL = JSON.parse(readFileSync(new URL('./puzzles.json', import.meta.url), 'utf8'));

const decode = (text) => [...text].map((char) => (char === '.' ? 0 : char.charCodeAt(0) - 64));

const shuffled = (length) => {
    const list = Array.from({ length }, (_, index) => index);
    for (let i = length - 1; i > 0; i -= 1) {
        const j = randomInt(i + 1);
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
};

/** Đổi chỗ các hàng trong một dải và đổi chỗ các dải: luật Sudoku vẫn đúng. */
const shuffleLines = (box) => shuffled(box).flatMap((band) => shuffled(box).map((line) => band * box + line));

/**
 * Lấy một đề gốc rồi xáo số, hàng, cột và lật chéo. Các phép này giữ nguyên độ khó và tính duy nhất của
 * lời giải, nhưng cho ra số đề khác nhau lớn tới mức người chơi gần như không gặp lại.
 */
export const createPuzzle = (size, difficulty) => {
    const pool = POOL[size][difficulty];
    const base = pool[randomInt(pool.length)];
    const box = Math.sqrt(size);
    const rows = shuffleLines(box);
    const cols = shuffleLines(box);
    const digits = [0, ...shuffled(size).map((digit) => digit + 1)];
    const flip = randomInt(2) === 1;
    const transform = (text) => {
        const grid = decode(text);
        return grid.map((_, index) => {
            const [row, col] = [Math.floor(index / size), index % size];
            const [r, c] = flip ? [cols[col], rows[row]] : [rows[row], cols[col]];
            return digits[grid[r * size + c]];
        });
    };
    return { solution: transform(base.solution), puzzle: transform(base.puzzle) };
};
