import { createSlice } from "@reduxjs/toolkit";
import SUDOKU_VARIANTS from '../../Pages/Sudoku/Variant'

const initialState = {
    "status": "waiting",
    "puzzle": [],
    "answers": [],
    "gameOver": false,
    "isWin": false,
    "squareActivating": null,
    "errors": {
        "times": 0,
        "square": []
    },
    "semaphore": true, //cờ hiệu để dừng thời gian
    "variant": {
        "size": 9,
        "difficulty": SUDOKU_VARIANTS[9].difficulties[1].cellsToRemove
    },
    "loading": false,
    // Ván do server giữ: không có answers, chỉ biết số ô còn trống.
    "ranked": false,
    "gameId": null,
    "remaining": 0,
    "pending": [],
    "result": null
}

const sudokuSlice = createSlice({
    name: "sudoku",
    initialState,
    reducers: {
        start: (state) => {
            state.status = "playing"
            state.semaphore = false
        },
        selectSquare: (state, action) => {
            state.squareActivating = action.payload
        },
        fillSquare: (state, action) => {
            state.puzzle = action.payload.puzzle
            state.answers = action.payload.answers
            state.errors = action.payload.errors
        },
        newGame: (state, action) => {
            const { puzzle, answers, ranked = false, gameId = null, remaining = 0 } = action.payload ?? { puzzle: [], answers: [] }
            state.status = "waiting"
            state.puzzle = puzzle
            state.answers = answers
            state.gameOver = false
            state.squareActivating = null
            state.errors.times = 0
            state.errors.square = []
            state.semaphore = true
            state.ranked = ranked
            state.gameId = gameId
            state.remaining = remaining
            state.pending = []
            state.result = null
        },
        setGameOver: (state, action) => {
            const { gameOver, isWin } = action.payload
            state.gameOver = gameOver
            state.isWin = isWin
            state.squareActivating = null
            state.semaphore = true
        },
        selectVariant: (state, action) => {
            const { size, difficulty } = action.payload
            state.variant = {
                size,
                difficulty
            }
        },
        loading: (state, action) => {
            state.loading = action.payload
        },
        unmountSquare: (state) => {
            state.squareActivating = null
        },
        rankedFilled: (state, action) => {
            const { row, col, value } = action.payload
            const key = `${row}-${col}`
            state.puzzle[row][col] = value
            state.errors.square = state.errors.square.filter((square) => square !== key)
            state.pending.push(key)
            state.squareActivating = null
        },
        rankedAnswered: (state, action) => {
            const { gameId, row, col, correct, mistakes, remaining, result } = action.payload
            if (gameId !== state.gameId || state.gameOver) return
            const key = `${row}-${col}`
            state.pending = state.pending.filter((square) => square !== key)
            if (!correct) {
                state.errors.square.push(key)
                if (!state.squareActivating) state.squareActivating = { row, col }
            }
            // Câu trả lời có thể đến không đúng thứ tự
            state.errors.times = Math.max(state.errors.times, mistakes)
            state.remaining = Math.min(state.remaining, remaining)
            if (!result) return
            state.result = result
            state.gameOver = true
            state.isWin = result.status === 'win'
            state.squareActivating = null
            state.semaphore = true
        },
        rankedCleared: (state, action) => {
            const { row, col } = action.payload
            state.puzzle[row][col] = 0
            state.errors.square = state.errors.square.filter((square) => square !== `${row}-${col}`)
            state.squareActivating = null
        },
        rankedFailed: (state, action) => {
            const { gameId, row, col } = action.payload
            if (gameId !== state.gameId) return
            state.puzzle[row][col] = 0
            state.pending = state.pending.filter((square) => square !== `${row}-${col}`)
        }
    }
})

export const {
    start,
    selectSquare,
    fillSquare,
    newGame,
    setGameOver,
    selectVariant,
    loading,
    unmountSquare,
    rankedFilled,
    rankedAnswered,
    rankedFailed,
    rankedCleared
} = sudokuSlice.actions

export default sudokuSlice.reducer