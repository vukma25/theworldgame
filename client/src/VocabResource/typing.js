// File này giống hệt nhau ở client/src/VocabResource và server/shared/words, sửa một bên phải chép sang bên kia.
import WORDS from './index.js'
import marksAndArticle from './marksAndArticle.js'

/** Số từ của đoạn văn theo thời gian (giây). */
export const WORD_COUNTS = { 15: 30, 30: 60, 60: 100, 120: 150 }

const pick = (list) => list[Math.floor(Math.random() * list.length)]

/** Tạo đoạn văn: mảng các từ, không từ nào chứa khoảng trắng. */
export const renderParagraph = ({ duration, useUpper = false, useMarkAndArticle = false }) => {
    const count = WORD_COUNTS[duration]
    const paragraph = []
    while (paragraph.length < count) {
        let word = pick(WORDS[pick([4, 5, 6, 7, 8])])
        if (useUpper && Math.random() < 0.5) word = word[0].toUpperCase() + word.slice(1)
        if (useMarkAndArticle) {
            // Một phần ba để nguyên, một phần ba thêm dấu, một phần ba thêm cả dấu lẫn mạo từ
            const kind = Math.floor(Math.random() * 3)
            if (kind === 2 && paragraph.length < count - 1) paragraph.push(pick(marksAndArticle.article))
            if (kind > 0) word += pick(marksAndArticle.marks)
        }
        paragraph.push(word)
    }
    return paragraph
}

/** Chấm các từ đã gõ. WPM tính theo quy ước 5 ký tự đúng là một từ. */
export const scoreTyping = (typed, target, elapsedMs) => {
    let correct = 0
    let incorrect = 0
    let total = 0
    typed.forEach((word, i) => {
        const expected = target[i] ?? ''
        const hits = [...word].filter((char, j) => char === expected[j]).length
        correct += hits
        incorrect += Math.max(word.length, expected.length) - hits
        total += word.length
    })
    return {
        correct,
        incorrect,
        wpm: elapsedMs > 0 ? Math.round(correct / 5 / (elapsedMs / 60000)) : 0,
        accuracy: total ? Math.round((correct / total) * 100) : 100
    }
}
