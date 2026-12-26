export const avatarOf = (name) => `https://robohash.org/${name}`
/** Phút cho mỗi bên, 0 là không tính giờ. */
export const TIME_OPTIONS = [0, 1, 3, 5, 10, 15, 30]
export const BOTS = {
    Beginner: [
        { name: 'RustyPawn', elo: 800 },
        { name: 'HappyKnight', elo: 850 },
        { name: 'CopperBot', elo: 880 },
        { name: 'SunnyRook', elo: 900 },
        { name: 'OrangeCrush', elo: 920 },
        { name: 'GreenBishop', elo: 950 },
        { name: 'PurpleMate', elo: 970 },
        { name: 'SteelRook', elo: 990 },
        { name: 'CheerfulQueen', elo: 1000 },
        { name: 'PinkPawn', elo: 1010 },
        { name: 'AmberGuard', elo: 1020 },
        { name: 'ClumsyKing', elo: 1050 }
    ],
    Intermediate: [
        { name: 'BladeKnight', elo: 1100 },
        { name: 'BronzeBishop', elo: 1150 },
        { name: 'WhiteStorm', elo: 1200 },
        { name: 'PinkCrusher', elo: 1250 },
        { name: 'SkyMaster', elo: 1300 },
        { name: 'BlueStrike', elo: 1350 },
        { name: 'IronGambit', elo: 1400 },
        { name: 'OrangeSlayer', elo: 1450 }
    ],
    Advanced: [
        { name: 'SilverHunter', elo: 1500 },
        { name: 'GoldGuardian', elo: 1550 },
        { name: 'PlatinumClash', elo: 1600 },
        { name: 'QueenBreaker', elo: 1650 },
        { name: 'ShadowMate', elo: 1700 },
        { name: 'RookSlayer', elo: 1750 },
        { name: 'KingExecutioner', elo: 1800 }
    ],
    CyberChallenge: [
        { name: 'NeonStrike', elo: 1900 },
        { name: 'CyberKnight', elo: 1950 },
        { name: 'PixelRook', elo: 2000 },
        { name: 'GlitchBishop', elo: 2050 },
        { name: 'QuantumQueen', elo: 2100 },
        { name: 'MatrixKing', elo: 2150 },
        { name: 'HexPawn', elo: 2200 },
        { name: 'DataMate', elo: 2250 },
        { name: 'Bot37', elo: 2300 },
        { name: 'ByteSlayer', elo: 2350 },
        { name: 'CodeCrusher', elo: 2400 },
        { name: 'CircuitBreaker', elo: 2450 },
        { name: 'LogicMaster', elo: 2500 },
        { name: 'AIMarauder', elo: 2550 },
        { name: 'NeuralDestroyer', elo: 2600 },
        { name: 'Singularity', elo: 2700 }
    ]
}

/** Mức thấp nhất mà Stockfish tự hạ sức được. Dưới mức này thì ta tự chọn nước kém. */
export const ENGINE_MIN_ELO = 1320

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

/** Cách hỏi Stockfish cho một bot. `remainingMs` là thời gian còn lại, null nếu không tính giờ. */
export const botSearch = (elo, remainingMs = null) => {
    if (elo < ENGINE_MIN_ELO) {
        // Hai con số ở đây và ở pickMove được chỉnh bằng cách cho các mức bot đấu nhau: 1300 ngang ngửa 1350 của Stockfish
        const depth = clamp(Math.round((elo - 600) / 150), 1, 5)
        return { options: { UCI_LimitStrength: false, MultiPV: 10 }, go: `depth ${depth}` }
    }
    const wanted = 300 + clamp((elo - ENGINE_MIN_ELO) / 2, 0, 700)
    const movetime = Math.round(remainingMs === null ? wanted : clamp(remainingMs / 30, 30, wanted))
    return { options: { UCI_LimitStrength: true, UCI_Elo: elo, MultiPV: 1 }, go: `movetime ${movetime}` }
}

/** Quy điểm chiếu hết về centipawn để so được với các nước khác. */
export const toCentipawns = ({ cp, mate }) => (mate === null ? cp : Math.sign(mate || -1) * (10000 - Math.abs(mate)))

/**
 * Chọn nước cho bot yếu: ưu tiên nước tốt nhưng Elo càng thấp càng hay chọn nước kém hơn.
 * Nước kém bao nhiêu điểm thì xác suất giảm theo hàm mũ, nên bot sai kiểu con người chứ không đi bừa hoàn toàn.
 */
export const pickMove = ({ best, lines }, elo, random = Math.random) => {
    if (elo >= ENGINE_MIN_ELO || lines.length < 2) return best
    const spread = 130 + clamp(ENGINE_MIN_ELO - elo, 0, 600) * 0.6
    const top = Math.max(...lines.map(toCentipawns))
    const weights = lines.map((line) => Math.exp((toCentipawns(line) - top) / spread))
    let ticket = random() * weights.reduce((sum, weight) => sum + weight, 0)
    for (let i = 0; i < lines.length; i += 1) {
        ticket -= weights[i]
        if (ticket <= 0) return lines[i].move
    }
    return best
}
