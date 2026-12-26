// Luật caro. Ô được đánh số liền nhau: hàng * size + cột. X (1) luôn đi trước, nên chỉ cần danh sách nước đi là đủ dựng lại ván.

export const X = 1
export const O = 2
export const SIZES = { 3: 'Caro 3 × 3', 15: 'Caro 15 × 15', 25: 'Caro 25 × 25' }
/** Số quân liền nhau để thắng. */
export const needOf = (size) => (size >= 15 ? 5 : 3)
export const sideAt = (index) => (index % 2 ? O : X)
export const opponentOf = (side) => 3 - side

const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]]

/** Hàng quân thắng đi qua ô vừa đánh, hoặc null. */
export const findLine = (stones, size, cell) => {
    const side = stones[cell]
    const [row, col] = [Math.floor(cell / size), cell % size]
    for (const [dr, dc] of DIRECTIONS) {
        const line = [cell]
        for (const way of [1, -1]) {
            for (let step = way; ; step += way) {
                const [r, c] = [row + dr * step, col + dc * step]
                if (r < 0 || c < 0 || r >= size || c >= size || stones[r * size + c] !== side) break
                if (way > 0) line.push(r * size + c)
                else line.unshift(r * size + c)
            }
        }
        if (line.length >= needOf(size)) return line
    }
    return null
}

export const stonesOf = (moves, size) => {
    const stones = new Uint8Array(size * size)
    moves.forEach((cell, index) => { stones[cell] = sideAt(index) })
    return stones
}

export const IDLE = { config: null, moves: [], result: null }

/** config: { type: 'bot' | 'local', size, level, side }. result: { winner: X | O | null, line, reason }. */
export const reducer = (state, action) => {
    const { config, moves, result } = state
    switch (action.type) {
        case 'start':
            return { config: action.config, moves: [], result: null }
        case 'leave':
            return IDLE
        case 'play': {
            const { cell, turn } = action
            // turn là số nước lúc quyết định đi, nên nước của bot tới trễ sau khi đã đi lại sẽ bị bỏ qua
            if (!config || result || turn !== moves.length || moves.includes(cell)) return state
            const next = [...moves, cell]
            const line = findLine(stonesOf(next, config.size), config.size, cell)
            const isFull = next.length === config.size ** 2
            return {
                ...state, moves: next,
                result: (line && { winner: sideAt(moves.length), line, reason: 'line' }) || (isFull ? { winner: null, line: null, reason: 'full' } : null)
            }
        }
        case 'undo': {
            // Lùi tới lượt của bên yêu cầu, ít nhất một nước
            let length = moves.length - 1
            while (length > 0 && sideAt(length) !== action.side) length -= 1
            return length < 0 ? state : { ...state, moves: moves.slice(0, length), result: null }
        }
        case 'resign':
            return config && !result ? { ...state, result: { winner: opponentOf(action.side), line: null, reason: 'resign' } } : state
        default:
            return state
    }
}
