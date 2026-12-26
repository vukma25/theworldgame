import { Chess } from 'chess.js'

export const START_FEN = new Chess().fen()
export const opponentOf = (color) => (color === 'w' ? 'b' : 'w')
export const fromUci = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

/** Thời gian còn lại của một bên, tính tới lúc này. */
export const remainingOf = ({ left, running, since }, color) => Math.max(left[color] - (running === color ? performance.now() - since : 0), 0)

/** Đi một nước trên ván của chess.js, trả về nước vừa đi hoặc null nếu sai luật. */
export const playOn = (chess, { from, to, promotion = 'q' }) => {
    let played
    try {
        played = chess.move({ from, to, promotion })
    } catch {
        return null
    }
    return {
        from, to, color: played.color, san: played.san, uci: played.lan, captured: played.captured, fen: played.after,
        isCastle: played.isKingsideCastle() || played.isQueensideCastle(), isCheck: chess.inCheck()
    }
}

export const targetsFrom = (chess, square) => chess.moves({ square, verbose: true }).map(({ to }) => to)

export const pgnOf = (chess, { event, names, result }) => {
    const score = (!result && '*') || (!result.winner && '1/2-1/2') || (result.winner === 'w' ? '1-0' : '0-1')
    const headers = {
        Event: event, Site: 'The World Game', Date: new Date().toISOString().slice(0, 10).replaceAll('-', '.'),
        White: names.w, Black: names.b, Result: score
    }
    Object.entries(headers).forEach(([key, value]) => chess.setHeader(key, value))
    return chess.pgn()
}

// Server ghi người chơi theo chỗ ngồi: 0 là Trắng
export const COLORS = ['w', 'b']
const REASONS = {
    resign: 'resignation', agreed: 'agreement', left: 'leaving the game', material: 'insufficient material',
    repetition: 'threefold repetition', fifty: 'the 50-move rule'
}

/** Lý do kết thúc, viết cho người chơi đọc */
export const REASON_TEXT = {
    checkmate: 'chiếu hết', stalemate: 'hết nước đi', timeout: 'hết giờ', resignation: 'đầu hàng', agreement: 'hai bên đồng ý',
    'leaving the game': 'rời trận', 'insufficient material': 'không đủ quân để chiếu hết', 'threefold repetition': 'lặp lại thế cờ ba lần',
    'the 50-move rule': 'luật 50 nước', 'timeout vs insufficient material': 'hết giờ nhưng đối thủ không đủ quân để chiếu hết'
}

/** Đổi kết quả server gửi về dạng dùng trên trang: { winner: 'w' | 'b' | null, reason }. */
export const readResult = ({ winner, reason }) => ({
    winner: COLORS[winner] ?? null,
    reason: (reason === 'timeout' && winner === null && 'timeout vs insufficient material') || REASONS[reason] || reason
})
