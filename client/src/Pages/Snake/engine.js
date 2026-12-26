// File này giống hệt nhau ở client/src/Pages/Snake và server/modules/snake, sửa một bên phải chép sang bên kia.
// Luật chơi thuần, không đụng tới giao diện hay thời gian thực: cùng cấu hình, mã khởi tạo và chuỗi lượt rẽ
// thì luôn ra cùng một ván. Nhờ vậy server chạy lại được ván của người chơi để tự tính điểm.

export const UP = 0
export const RIGHT = 1
export const DOWN = 2
export const LEFT = 3
/** Hàng, cột cộng thêm khi đi một ô theo từng hướng. */
export const STEPS = [[-1, 0], [0, 1], [1, 0], [0, -1]]
export const isOpposite = (a, b) => (a + 2) % 4 === b

export const MAP_SIZE = 24
export const SIZES = { small: 14, medium: 18, large: 24 }
/** Thời gian đi một ô lúc bắt đầu, tính bằng mili giây. */
export const SPEEDS = { slow: 240, normal: 170, fast: 110 }
const MIN_INTERVAL = 60
const SPEED_UP = 10

export const FOOD_SCORE = 10
export const BONUS_SCORE = 200
/** Cứ ăn bấy nhiêu mồi thường thì rắn nhanh hơn và mồi kế tiếp là mồi thưởng. */
const FOODS_PER_LEVEL = 20

// '#' là tường
export const MAPS = {
    garden: {
        name: 'Khu vườn', direction: RIGHT,
        // Đầu rắn đứng trước
        snake: [[10, 4], [10, 3], [10, 2]],
        rows: [
            '........#...............',
            '........#...............',
            '........#...............',
            '........#...............',
            '........#...............',
            '........#......#########',
            '........#...............',
            '........#...............',
            '........#...............',
            '........#...............',
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '...............#........',
            '...............#........',
            '...............#........',
            '...............#........',
            '#########......#........',
            '...............#........',
            '...............#........',
            '...............#........',
            '...............#........',
            '...............#........',
        ],
    },
    maze: {
        name: 'Mê cung', direction: DOWN,
        // Đầu rắn đứng trước
        snake: [[4, 12], [3, 12], [2, 12]],
        rows: [
            '########################',
            '#......................#',
            '#.######...............#',
            '#.#....................#',
            '#.#....................#',
            '#.#.......#.......#....#',
            '#.#.......#.......#....#',
            '#.#.......#.......#....#',
            '#.#.......#....#..#....#',
            '#.........#....#..#....#',
            '#.#########....#..#....#',
            '#.........#....#..#....#',
            '#.........#....#.......#',
            '#..............#....#..#',
            '#..............#....#..#',
            '#..#......######....#..#',
            '#..#................#..#',
            '#..#................#..#',
            '#..#..............#.#..#',
            '#..#..............#.#..#',
            '#..#..............#....#',
            '#.................#....#',
            '#......................#',
            '########################',
        ],
    },
    cross: {
        name: 'Chữ thập', direction: RIGHT,
        // Đầu rắn đứng trước
        snake: [[10, 4], [10, 3], [10, 2]],
        rows: [
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '........................',
            '........................',
            '#########......#########',
            '#########......#########',
            '........................',
            '........................',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
        ],
    },
    islands: {
        name: 'Quần đảo', direction: RIGHT,
        // Đầu rắn đứng trước
        snake: [[10, 4], [10, 3], [10, 2]],
        rows: [
            '........................',
            '........................',
            '..##................##..',
            '..##................##..',
            '........................',
            '.....##..........##.....',
            '.....##..........##.....',
            '........................',
            '........................',
            '........................',
            '..........####..........',
            '..........####..........',
            '..........####..........',
            '..........####..........',
            '........................',
            '........................',
            '........................',
            '.....##..........##.....',
            '.....##..........##.....',
            '........................',
            '..##................##..',
            '..##................##..',
            '........................',
            '........................',
        ],
    },
    spiral: {
        name: 'Xoắn ốc', direction: UP,
        // Đầu rắn đứng trước
        snake: [[10, 4], [11, 4], [12, 4]],
        rows: [
            '........................',
            '........................',
            '..#.##################..',
            '..#..................#..',
            '..#..................#..',
            '..#..................#..',
            '..#...#..#########...#..',
            '..#...#..........#...#..',
            '..#...#..........#...#..',
            '..#...#..........#...#..',
            '..#...#...####...#...#..',
            '..#...#...####...#...#..',
            '..#...#...####...#...#..',
            '..#...#...####...#...#..',
            '..#...#..........#...#..',
            '..#...#..........#...#..',
            '..#...#..........#...#..',
            '..#...############...#..',
            '..#..................#..',
            '..#..................#..',
            '..#..................#..',
            '..####################..',
            '........................',
            '........................',
        ],
    },
    channels: {
        name: 'Kênh rạch', direction: RIGHT,
        // Đầu rắn đứng trước
        snake: [[10, 4], [10, 3], [10, 2]],
        rows: [
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '###...##################',
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '...........##...........',
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '........#......#........',
            '########################',
            '........#......#........',
            '...............#........',
            '...............#........',
            '...............#........',
            '........#......#........',
        ],
    },
}

/** free: đi xuyên mép; border: chạm mép là thua; còn lại là tên bản đồ (đi xuyên mép chỗ không có tường). */
export const MODES = ['free', 'border', ...Object.keys(MAPS)]

/** Chỉ cấu hình này được xếp hạng, để điểm trên cùng một bảng so được với nhau. */
export const isRankable = ({ size, speed }) => size === MAP_SIZE && speed === 'normal'

/** Số ngẫu nhiên lặp lại được (mulberry32), chỉ dùng phép tính số nguyên nên mọi máy ra kết quả như nhau. */
const nextRandom = (game) => {
    game.random = (game.random + 0x6D2B79F5) | 0
    let t = Math.imul(game.random ^ (game.random >>> 15), 1 | game.random)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Ô kế tiếp theo một hướng, -1 nếu ra khỏi bàn ở chế độ có viền. */
const neighbor = ({ size, mode }, cell, direction) => {
    const row = Math.floor(cell / size) + STEPS[direction][0]
    const col = (cell % size) + STEPS[direction][1]
    if (mode === 'border' && (row < 0 || col < 0 || row >= size || col >= size)) return -1
    return ((row + size) % size) * size + ((col + size) % size)
}

/** Những ô rắn tới được. Mồi chỉ xuất hiện ở đây, không bao giờ kẹt trong khoảng bị tường vây kín. */
const findReachable = (game, start) => {
    const seen = new Uint8Array(game.size ** 2)
    const queue = [start]
    seen[start] = 1
    while (queue.length) {
        const cell = queue.pop()
        for (let direction = 0; direction < 4; direction += 1) {
            const next = neighbor(game, cell, direction)
            if (next < 0 || seen[next] || game.walls[next]) continue
            seen[next] = 1
            queue.push(next)
        }
    }
    return seen
}

/** Đặt mồi vào một ô trống ngẫu nhiên. Hết chỗ thì mồi là null. */
const spawnFood = (game, isBonus) => {
    const free = []
    for (let cell = 0; cell < game.reachable.length; cell += 1) {
        if (game.reachable[cell] && !game.occupied[cell]) free.push(cell)
    }
    game.food = free.length ? { cell: free[Math.floor(nextRandom(game) * free.length)], isBonus } : null
}

export const createGame = ({ mode, size, speed }, seed) => {
    const map = MAPS[mode]
    const line = Math.floor(size / 2)
    const start = map ? map.snake : [[line, 4], [line, 3], [line, 2]]
    const game = {
        mode,
        size,
        random: seed | 0,
        walls: new Uint8Array(size ** 2),
        occupied: new Uint8Array(size ** 2),
        body: start.map(([row, col]) => row * size + col).reverse(), // đuôi trước, đầu sau cùng
        tail: 0, // vị trí của đuôi trong body
        direction: map ? map.direction : RIGHT,
        vacated: null, // ô đuôi vừa rời đi, dùng để vẽ chuyển động
        food: null,
        interval: SPEEDS[speed],
        tick: 0,
        elapsedMs: 0,
        foods: 0,
        bonuses: 0,
        over: null, // wall | self | full
    }
    map?.rows.forEach((row, r) => [...row].forEach((char, c) => { if (char === '#') game.walls[r * size + c] = 1 }))
    game.body.forEach((cell) => { game.occupied[cell] = 1 })
    game.reachable = findReachable(game, headOf(game))
    spawnFood(game, false)
    return game
}

export function headOf(game) { return game.body[game.body.length - 1] }
export const lengthOf = (game) => game.body.length - game.tail
export const scoreOf = (game) => game.foods * FOOD_SCORE + game.bonuses * BONUS_SCORE

/** Đi một ô. `turn` là hướng muốn rẽ, hoặc null. Trả về true nếu vừa ăn mồi. */
export const step = (game, turn = null) => {
    if (game.over) return false
    if (turn !== null && !isOpposite(turn, game.direction)) game.direction = turn
    game.tick += 1
    game.elapsedMs += game.interval

    const next = neighbor(game, headOf(game), game.direction)
    if (next < 0 || game.walls[next]) {
        game.over = 'wall'
        return false
    }
    const ate = game.food?.cell === next
    const tailCell = game.body[game.tail]
    // Đuôi sắp rời đi nên bước vào đúng ô đó vẫn an toàn
    if (game.occupied[next] && (ate || next !== tailCell)) {
        game.over = 'self'
        return false
    }

    if (ate) game.vacated = null
    else {
        game.occupied[tailCell] = 0
        game.vacated = tailCell
        game.tail += 1
        // Dọn phần đuôi đã đi qua, thưa thôi để không phải dời mảng ở mỗi bước
        if (game.tail > 1024) {
            game.body = game.body.slice(game.tail)
            game.tail = 0
        }
    }
    game.occupied[next] = 1
    game.body.push(next)
    if (!ate) return false

    let isNextBonus = false
    if (game.food.isBonus) game.bonuses += 1
    else {
        game.foods += 1
        if (game.foods % FOODS_PER_LEVEL === 0) {
            game.interval = Math.max(game.interval - SPEED_UP, MIN_INTERVAL)
            isNextBonus = true
        }
    }
    spawnFood(game, isNextBonus)
    if (!game.food) game.over = 'full'
    return true
}

/** Một lượt rẽ được ghi thành một số: số bước kể từ lượt rẽ trước, và hướng. */
export const encodeTurn = (gap, direction) => gap * 4 + direction

/** Chạy lại cả ván từ các lượt rẽ đã ghi, tối đa `ticks` bước. */
export const replay = (config, seed, turns, ticks) => {
    const game = createGame(config, seed)
    let index = 0
    let at = turns.length ? Math.floor(turns[0] / 4) : -1
    while (!game.over && game.tick < ticks) {
        let turn = null
        if (index < turns.length && game.tick === at) {
            turn = turns[index] % 4
            index += 1
            if (index < turns.length) at += Math.floor(turns[index] / 4)
        }
        step(game, turn)
    }
    return game
}
