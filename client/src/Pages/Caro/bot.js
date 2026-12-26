import { needOf, sideAt } from './game'

// Bot caro: alpha-beta sâu dần có giới hạn thời gian, cộng thêm tìm chuỗi đánh bốn liên tiếp ép thắng (VCF).
// Bàn cờ được nhìn qua các "khung": mọi dãy ô liền nhau dài đúng bằng số quân cần để thắng. Mỗi khung chỉ cần nhớ
// số quân của từng bên, nên thêm hay bớt một quân chỉ phải sửa tối đa vài chục con số.

const WIN = 1_000_000
const MAX_PLY = 40
// Giá trị của khung theo số quân còn thiếu để thắng (thiếu 0, 1, 2, 3, 4)
const WINDOW_VALUES = [0, 1500, 180, 20, 2]
// Dùng để xếp thứ tự ô nên thử trước: đặt thêm một quân vào khung đang có sẵn bấy nhiêu quân thì đáng bao nhiêu
const MOVE_VALUES = [0, 20000, 700, 45, 6, 1]
const NEAR = 2
const OUT_OF_TIME = Symbol('hết giờ')

const layouts = new Map()
/** Danh sách khung của một cỡ bàn và các khung đi qua từng ô, chỉ tính một lần. */
const layoutOf = (size) => {
    if (layouts.has(size)) return layouts.get(size)
    const need = needOf(size)
    const windows = []
    const through = Array.from({ length: size * size }, () => [])
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        for (let row = 0; row < size; row += 1) {
            for (let col = 0; col < size; col += 1) {
                const [endRow, endCol] = [row + dr * (need - 1), col + dc * (need - 1)]
                if (endRow >= size || endCol >= size || endCol < 0) continue
                const cells = Array.from({ length: need }, (_, i) => (row + dr * i) * size + col + dc * i)
                cells.forEach((cell) => through[cell].push(windows.length))
                windows.push(cells)
            }
        }
    }
    const near = Array.from({ length: size * size }, (_, cell) => {
        const list = []
        for (let r = Math.max(Math.floor(cell / size) - NEAR, 0); r <= Math.min(Math.floor(cell / size) + NEAR, size - 1); r += 1) {
            for (let c = Math.max((cell % size) - NEAR, 0); c <= Math.min((cell % size) + NEAR, size - 1); c += 1) list.push(r * size + c)
        }
        return Int16Array.from(list)
    })
    const layout = { need, windows, through: through.map((list) => Int16Array.from(list)), near }
    layouts.set(size, layout)
    return layout
}

export class Position {
    constructor(size, moves = [], random = Math.random) {
        Object.assign(this, layoutOf(size))
        this.size = size
        this.cells = size * size
        this.stones = new Uint8Array(this.cells)
        this.counts = [null, new Uint8Array(this.windows.length), new Uint8Array(this.windows.length)]
        this.neighbors = new Uint8Array(this.cells)
        this.totals = [0, 0, 0]
        this.values = Array.from({ length: this.need + 1 }, (_, count) => (count ? WINDOW_VALUES[this.need - count] : 0))
        this.gains = Array.from({ length: this.need + 1 }, (_, count) => MOVE_VALUES[this.need - count] ?? 0)
        this.history = []
        this.hasWon = false
        this.keys = [this.randomInts(random, this.cells * 2 + 2), this.randomInts(random, this.cells * 2 + 2)]
        this.hashes = [0, 0]
        moves.forEach((cell) => this.place(cell))
    }

    randomInts(random, length) { return Int32Array.from({ length }, () => Math.floor(random() * 2 ** 32) | 0) }

    get turn() { return sideAt(this.history.length) }
    get isFull() { return this.history.length === this.cells }
    get key() { return (this.hashes[0] >>> 0) * 2097152 + (this.hashes[1] >>> 11) }

    /** Thêm (way = 1) hoặc bớt (way = -1) một quân khỏi mọi khung đi qua ô. */
    update(cell, side, way) {
        const { values, totals } = this
        const [mine, theirs] = [this.counts[side], this.counts[3 - side]]
        const list = this.through[cell]
        for (let i = 0; i < list.length; i += 1) {
            const index = list[i]
            const before = mine[index]
            const after = before + way
            mine[index] = after
            if (!theirs[index]) totals[side] += values[after] - values[before]
            // Quân đầu tiên của bên này làm khung chết với bên kia, bớt đi thì khung sống lại
            else if (before === 0) totals[3 - side] -= values[theirs[index]]
            else if (after === 0) totals[3 - side] += values[theirs[index]]
            if (after === this.need) this.hasWon = true
        }
        const near = this.near[cell]
        for (let i = 0; i < near.length; i += 1) this.neighbors[near[i]] += way
        const slot = cell * 2 + side - 1
        this.hashes[0] ^= this.keys[0][slot]
        this.hashes[1] ^= this.keys[1][slot]
    }

    place(cell) {
        const side = this.turn
        this.stones[cell] = side
        this.history.push(cell)
        this.update(cell, side, 1)
    }

    undo() {
        const cell = this.history.pop()
        const side = this.stones[cell]
        this.stones[cell] = 0
        this.hasWon = false
        this.update(cell, side, -1)
    }

    /** Điểm theo phía sắp đi. Người có lượt được tính hơn một chút vì thế công của họ tới trước. */
    evaluate() { return this.totals[this.turn] * 1.35 - this.totals[3 - this.turn] }

    /**
     * Các ô đáng thử, tốt nhất trước. `wins`: đánh vào là thắng; `blocks`: không chặn là thua ngay;
     * `fours`: đánh vào thì đối thủ buộc phải đỡ.
     */
    scan() {
        const { need, gains, through, neighbors, stones } = this
        const [mine, theirs] = [this.counts[this.turn], this.counts[3 - this.turn]]
        const found = []
        const [wins, blocks, fours] = [[], [], []]
        for (let cell = 0; cell < this.cells; cell += 1) {
            if (stones[cell] || !neighbors[cell]) continue
            let score = 0
            let [best, danger] = [0, 0]
            const list = through[cell]
            for (let i = 0; i < list.length; i += 1) {
                const [a, b] = [mine[list[i]], theirs[list[i]]]
                if (!b) {
                    score += gains[a] * 1.2
                    if (a > best) best = a
                } else if (!a) {
                    score += gains[b]
                    if (b > danger) danger = b
                }
            }
            if (best === need - 1) wins.push(cell)
            if (danger === need - 1) blocks.push(cell)
            if (best === need - 2) fours.push(cell)
            found.push({ cell, score })
        }
        found.sort((a, b) => b.score - a.score)
        return { found, wins, blocks, fours }
    }

    /** Các ô mà bên vừa đi sẽ thắng ở lượt sau, nhờ quân vừa đánh. */
    threatsOfLast() {
        const cell = this.history[this.history.length - 1]
        const side = this.stones[cell]
        const [mine, theirs] = [this.counts[side], this.counts[3 - side]]
        const cells = new Set()
        for (const index of this.through[cell]) {
            if (mine[index] === this.need - 1 && !theirs[index]) cells.add(this.windows[index].find((item) => !this.stones[item]))
        }
        return [...cells]
    }
}

/** Tìm chuỗi đánh bốn liên tiếp dẫn tới thắng chắc. Trả về nước đầu tiên của chuỗi, hoặc null. */
export const findForcedWin = (position, budget, depth = 14) => {
    if (depth === 0 || budget.nodes <= 0) return null
    budget.nodes -= 1
    const { wins, blocks, fours } = position.scan()
    if (wins.length) return wins[0]
    if (blocks.length > 1) return null
    // Đang bị dọa thì chỉ còn nước vừa đỡ vừa đánh bốn
    const tries = blocks.length ? fours.filter((cell) => cell === blocks[0]) : fours
    for (const cell of tries) {
        position.place(cell)
        const threats = position.threatsOfLast()
        let isWon = threats.length > 1
        if (threats.length === 1) {
            position.place(threats[0])
            isWon = findForcedWin(position, budget, depth - 1) !== null
            position.undo()
        }
        position.undo()
        if (isWon) return cell
    }
    return null
}

class Search {
    constructor(position, { deadline, width }) {
        this.position = position
        this.deadline = deadline
        this.width = width
        this.table = new Map()
        this.nodes = 0
    }

    /** Nước nên xét ở thế này. Khi có nước thắng ngay hoặc buộc phải đỡ thì chỉ còn đúng những ô đó. */
    run(depth, alpha, beta, ply) {
        this.nodes += 1
        if ((this.nodes & 255) === 0 && performance.now() > this.deadline) throw OUT_OF_TIME
        const { position } = this
        if (position.isFull) return 0
        const { found, wins, blocks } = position.scan()
        if (wins.length) return WIN - ply - 1
        if (blocks.length > 1) return -(WIN - ply - 2)
        const isForced = blocks.length === 1
        if ((depth <= 0 && !isForced) || ply >= MAX_PLY) return position.evaluate()

        const { key } = position
        const known = this.table.get(key)
        if (known && known.depth >= depth) {
            const value = Math.abs(known.value) > WIN / 2 ? known.value - Math.sign(known.value) * ply : known.value
            if (known.bound === 0 || (known.bound > 0 && value >= beta) || (known.bound < 0 && value <= alpha)) return value
        }
        const cells = isForced ? blocks : found.slice(0, this.width).map(({ cell }) => cell)
        if (known && cells.includes(known.cell)) cells.unshift(...cells.splice(cells.indexOf(known.cell), 1))

        let best = -Infinity
        let bestCell = cells[0]
        let floor = alpha
        for (const cell of cells) {
            position.place(cell)
            let value
            // Nước bị ép không tốn độ sâu, nên các chuỗi dọa được tính tới cùng
            try { value = -this.run(isForced ? depth : depth - 1, -beta, -floor, ply + 1) } finally { position.undo() }
            if (value > best) {
                best = value
                bestCell = cell
            }
            if (best > floor) floor = best
            if (floor >= beta) break
        }
        const stored = Math.abs(best) > WIN / 2 ? best + Math.sign(best) * ply : best
        this.table.set(key, { depth, value: stored, cell: bestCell, bound: (best >= beta && 1) || (best <= alpha && -1) || 0 })
        return best
    }
}

export const LEVELS = {
    easy: { label: 'Dễ', slip: 0.35, spread: 0.55 },
    medium: { label: 'Vừa', ms: 300, depth: 2, width: 8, forced: 0 },
    hard: { label: 'Khó', ms: 1200, depth: 20, width: 14, forced: 6000 }
}

/** Bot dễ: chỉ nhìn một nước, thỉnh thoảng bỏ sót nước phải đỡ và hay chọn ô kém hơn. */
const pickEasy = (position, { slip, spread }, random) => {
    const { found, wins, blocks } = position.scan()
    if (wins.length) return wins[0]
    if (blocks.length && random() > slip) return blocks[0]
    const top = found.slice(0, 6)
    let index = 0
    while (index < top.length - 1 && random() < spread) index += 1
    return top[index].cell
}

/** Chọn nước cho bot. Trả về số thứ tự ô. */
export const chooseMove = ({ size, moves, level }, random = Math.random) => {
    const settings = LEVELS[level]
    const position = new Position(size, moves, random)
    if (!moves.length) return Math.floor((size * size) / 2)
    if (level === 'easy') return pickEasy(position, settings, random)

    const deadline = performance.now() + settings.ms
    const { found, wins, blocks } = position.scan()
    if (wins.length) return wins[0]
    if (blocks.length) return blocks[0]
    if (settings.forced && size >= 15) {
        const forced = findForcedWin(position, { nodes: settings.forced })
        if (forced !== null) return forced
    }

    // Xáo nhẹ thứ tự các ô ngang điểm để ván nào cũng khác nhau
    let cells = found.map(({ cell, score }) => ({ cell, score: score * (1 + random() * 0.04) })).sort((a, b) => b.score - a.score).slice(0, settings.width + 4).map(({ cell }) => cell)
    if (settings.forced && size >= 15) {
        // Bỏ các nước để đối thủ có chuỗi ép thắng, trừ khi nước nào cũng vậy
        const safe = cells.filter((cell) => {
            position.place(cell)
            const isLost = findForcedWin(position, { nodes: 400 }) !== null
            position.undo()
            return !isLost
        })
        if (safe.length) cells = safe
    }

    const search = new Search(position, { deadline, width: settings.width })
    let best = cells[0]
    try {
        for (let depth = 1; depth <= Math.min(settings.depth, position.cells - moves.length); depth += 1) {
            let floor = -Infinity
            let leader = cells[0]
            for (const cell of cells) {
                position.place(cell)
                let value
                try { value = -search.run(depth - 1, -Infinity, -floor, 1) } finally { position.undo() }
                if (value > floor) {
                    floor = value
                    leader = cell
                }
            }
            best = leader
            // Nước tốt nhất của lượt trước được thử đầu tiên ở lượt sau, nhờ vậy cắt được nhiều nhánh hơn
            cells = [leader, ...cells.filter((cell) => cell !== leader)]
            if (Math.abs(floor) > WIN / 2) break
        }
    } catch (error) {
        if (error !== OUT_OF_TIME) throw error
    }
    return best
}

