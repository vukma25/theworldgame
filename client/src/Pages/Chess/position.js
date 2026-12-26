// Các phép tính trên vị trí quân. Luật chơi do chess.js lo, file này chỉ phục vụ việc vẽ và premove.
// Một thế cờ ở đây là { e4: 'wp', ... }: ô -> màu và loại quân.

const FILES = 'abcdefgh'
export const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9 }

export const fileOf = (square) => FILES.indexOf(square[0])
export const rankOf = (square) => Number(square[1]) - 1
export const toSquare = (file, rank) => (file >= 0 && file < 8 && rank >= 0 && rank < 8 ? FILES[file] + (rank + 1) : null)
export const isLastRank = (square) => square[1] === '8' || square[1] === '1'

/** Cột, hàng trên màn hình (0-7, tính từ góc trên bên trái) của một ô. */
export const toScreen = (square, orientation) => (orientation === 'w'
    ? [fileOf(square), 7 - rankOf(square)]
    : [7 - fileOf(square), rankOf(square)])
export const fromScreen = (x, y, orientation) => (orientation === 'w' ? toSquare(x, 7 - y) : toSquare(7 - x, y))

export const readPlacement = (fen) => {
    const placement = {}
    fen.split(' ')[0].split('/').forEach((row, index) => {
        let file = 0
        for (const char of row) {
            if (char >= '1' && char <= '8') {
                file += Number(char)
                continue
            }
            placement[toSquare(file, 7 - index)] = (char === char.toLowerCase() ? 'b' : 'w') + char.toLowerCase()
            file += 1
        }
    })
    return placement
}

const distance = (a, b) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)))

/**
 * Gán định danh ổn định cho từng quân khi thế cờ đổi, để React giữ nguyên phần tử và CSS trượt quân tới ô mới.
 * Hoạt động với mọi bước nhảy (đi tới, lùi lại, nhảy tới nước bất kỳ), không cần biết nước vừa đi.
 */
export const trackPieces = (previous, placement) => {
    const waiting = new Map(Object.entries(placement))
    const moved = []
    const result = []
    for (const item of previous) {
        if (waiting.get(item.square) === item.piece) {
            result.push(item)
            waiting.delete(item.square)
        } else moved.push(item)
    }
    const claim = (isMatch) => {
        const pairs = []
        for (const item of moved) {
            for (const [square, piece] of waiting) {
                if (isMatch(item, piece, square)) pairs.push({ item, square, piece, cost: distance(item.square, square) })
            }
        }
        pairs.sort((a, b) => a.cost - b.cost)
        for (const { item, square, piece } of pairs) {
            const index = moved.indexOf(item)
            if (index < 0 || !waiting.has(square)) continue
            moved.splice(index, 1)
            waiting.delete(square)
            result.push({ id: item.id, square, piece })
        }
    }
    claim((item, piece) => item.piece === piece)
    // Phong cấp, hoặc lùi lại nước phong cấp: vẫn là quân đó, chỉ đổi loại
    claim((item, piece, square) => item.piece[0] === piece[0] && distance(item.square, square) === 1
        && ((item.piece[1] === 'p' && isLastRank(square)) || (piece[1] === 'p' && isLastRank(item.square))))
    let nextId = previous.reduce((max, { id }) => Math.max(max, id), 0) + 1
    for (const [square, piece] of waiting) {
        result.push({ id: nextId, square, piece })
        nextId += 1
    }
    // Thứ tự phần tử không được đổi, nếu không trình duyệt sẽ cắt ngang hiệu ứng trượt
    return result.sort((a, b) => a.id - b.id)
}

const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
const RAYS = { r: STRAIGHT, b: DIAGONAL, q: [...STRAIGHT, ...DIAGONAL] }

/**
 * Các ô đặt trước được. Chưa biết đối thủ đi gì nên bỏ qua quân cản và cho phép cả ô có quân mình (để ăn lại);
 * tới lượt thì chess.js mới quyết định nước đó có hợp lệ không.
 * `castling` là phần quyền nhập thành trong FEN.
 */
export const premoveTargets = (placement, square, castling) => {
    const piece = placement[square]
    if (!piece) return []
    const [color, type] = piece
    const [file, rank] = [fileOf(square), rankOf(square)]
    const targets = []
    const add = (df, dr) => {
        const target = toSquare(file + df, rank + dr)
        if (target) targets.push(target)
        return target
    }
    if (type === 'p') {
        const forward = color === 'w' ? 1 : -1
        add(0, forward)
        add(1, forward)
        add(-1, forward)
        if (rank === (color === 'w' ? 1 : 6)) add(0, forward * 2)
    } else if (type === 'n') KNIGHT.forEach(([df, dr]) => add(df, dr))
    else if (type === 'k') {
        RAYS.q.forEach(([df, dr]) => add(df, dr))
        if (square === (color === 'w' ? 'e1' : 'e8')) {
            if (castling.includes(color === 'w' ? 'K' : 'k')) add(2, 0)
            if (castling.includes(color === 'w' ? 'Q' : 'q')) add(-2, 0)
        }
    } else {
        for (const [df, dr] of RAYS[type]) {
            for (let step = 1; add(df * step, dr * step); step += 1);
        }
    }
    return targets
}

/** Thế cờ sau khi dời quân theo các nước đặt trước. */
export const applyPremoves = (placement, premoves) => {
    if (!premoves.length) return placement
    const next = { ...placement }
    for (const { from, to } of premoves) {
        const piece = next[from]
        if (!piece) continue
        delete next[from]
        next[to] = piece[1] === 'p' && isLastRank(to) ? `${piece[0]}q` : piece
        if (piece[1] === 'k' && Math.abs(fileOf(from) - fileOf(to)) === 2) {
            const rank = from[1]
            const [rookFrom, rookTo] = to[0] === 'g' ? [`h${rank}`, `f${rank}`] : [`a${rank}`, `d${rank}`]
            if (next[rookFrom] === `${piece[0]}r`) {
                delete next[rookFrom]
                next[rookTo] = `${piece[0]}r`
            }
        }
    }
    return next
}

/** Quân mỗi bên đã ăn được, và chênh lệch lực lượng (dương là Trắng hơn). */
export const countMaterial = (plies, placement) => {
    const taken = { w: [], b: [] }
    for (const { color, captured } of plies) if (captured) taken[color].push(captured)
    for (const list of Object.values(taken)) list.sort((a, b) => PIECE_VALUES[a] - PIECE_VALUES[b])
    const balance = Object.values(placement).reduce((sum, [color, type]) => sum + (PIECE_VALUES[type] ?? 0) * (color === 'w' ? 1 : -1), 0)
    return { taken, balance }
}
