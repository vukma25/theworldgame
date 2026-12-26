import { foldText } from '../../lib/userInput'

/** Tô phần khớp, không phân biệt dấu: gõ "duc" vẫn tô "Đức". */
export default function Highlight({ text, query }) {
    const words = foldText(query).split(' ').filter(Boolean)
    const chars = Array.from(text.normalize('NFC'))
    // Bỏ dấu từng ký tự một để vị trí tìm được ứng đúng với vị trí trong tên gốc.
    const folded = chars.map((char) => foldText(char) || ' ')
    const line = folded.join('')
    if (!words.length || line.length !== chars.length) return text

    const marked = new Set()
    for (const word of words) {
        // Ưu tiên chỗ bắt đầu một từ, giống cách server xếp hạng.
        const start = ` ${line}`.indexOf(` ${word}`)
        const index = start >= 0 ? start : line.indexOf(word)
        for (let i = 0; index >= 0 && i < word.length; i += 1) marked.add(index + i)
    }

    const parts = []
    chars.forEach((char, index) => {
        const mark = marked.has(index)
        if (parts.at(-1)?.mark === mark) parts.at(-1).text += char
        else parts.push({ mark, text: char })
    })
    return parts.map((part, index) => (part.mark ? <mark key={index}>{part.text}</mark> : part.text))
}
