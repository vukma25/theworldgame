/** Chấm một lượt đoán của ván chơi tại máy. */
export const scoreGuess = (guess, target) => {
    const left = {};
    [...target].forEach((letter, i) => { if (guess[i] !== letter) left[letter] = (left[letter] ?? 0) + 1 })
    return [...guess].map((letter, i) => {
        if (target[i] === letter) return 'correct'
        if (!left[letter]) return 'absent'
        left[letter] -= 1
        return 'present'
    })
}

const PRIORITY = { absent: 1, present: 2, correct: 3 }

/** Màu bàn phím: mỗi chữ lấy kết quả tốt nhất qua các lượt. */
export const keyboardOf = (guesses) => {
    const status = {}
    guesses.forEach(({ word, result }) => [...word].forEach((letter, i) => {
        if (PRIORITY[result[i]] > (PRIORITY[status[letter]] ?? 0)) status[letter] = result[i]
    }))
    return status
}
