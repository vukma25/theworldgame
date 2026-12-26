import { randomInt } from 'crypto';
import WORDS from '../../shared/words/index.js';

export const LENGTHS = Object.freeze([4, 5, 6, 7, 8]);
export const MAX_GUESSES = 6;

// Danh sách gốc lẫn vài từ sai độ dài.
const LISTS = new Map(LENGTHS.map((length) => [length, WORDS[length].filter((word) => word.length === length)]));
const LOOKUP = new Map([...LISTS].map(([length, list]) => [length, new Set(list)]));

export const pickWord = (length) => LISTS.get(length)[randomInt(LISTS.get(length).length)];
export const isKnownWord = (word) => LOOKUP.get(word.length)?.has(word) ?? false;

/** Chấm một lượt đoán. Chữ lặp chỉ được tính đúng bằng số lần nó xuất hiện trong đáp án. */
export const scoreGuess = (guess, target) => {
    const left = {};
    [...target].forEach((letter, i) => { if (guess[i] !== letter) left[letter] = (left[letter] ?? 0) + 1; });
    return [...guess].map((letter, i) => {
        if (target[i] === letter) return 'correct';
        if (!left[letter]) return 'absent';
        left[letter] -= 1;
        return 'present';
    });
};
