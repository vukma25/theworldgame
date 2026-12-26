import { createSlice } from "@reduxjs/toolkit";
import { keyboardOf } from "../../Pages/Wordle/scoreGuess";

const initialState = {
    lengthWord: 4,
    targetWord: '', // từ cần đoán; ván xếp hạng chỉ biết khi đã xong
    currentGuess: '', // từ đang đoán hiện tại
    guesses: [], // chuỗi lịch sử các từ đã đoán
    gameStatus: 'loading', // loading | playing | won | lost
    currentRow: 0,
    keyboardStatus: {},
    // Ván xếp hạng do server giữ. null là ván chơi tại máy.
    gameId: null,
    result: null
}

const wordleSlice = createSlice({
    name: "wordle",
    initialState,
    reducers: {
        selectLen: (state, action) => ({ ...initialState, lengthWord: action.payload }),
        loadingGame: (state) => ({ ...initialState, lengthWord: state.lengthWord }),
        typingKey: (state, action) => {
            state.currentGuess += action.payload
        },
        deleteKey: (state) => {
            state.currentGuess = state.currentGuess.slice(0, -1)
        },
        /** Ván chơi tại máy. */
        startLocal: (state, action) => ({
            ...initialState, lengthWord: state.lengthWord, gameStatus: 'playing', targetWord: action.payload
        }),
        guessedLocal: (state, action) => {
            const guess = action.payload
            state.guesses.push(guess)
            state.currentRow = state.guesses.length
            state.currentGuess = ''
            state.keyboardStatus = keyboardOf(state.guesses)
            if (guess.word.toLowerCase() === state.targetWord) state.gameStatus = 'won'
            else if (state.guesses.length >= 6) state.gameStatus = 'lost'
        },
        /** Trạng thái đầy đủ của ván xếp hạng, theo câu trả lời của server. */
        syncRanked: (state, action) => {
            const { gameId, length, guesses, result } = action.payload
            if (length !== state.lengthWord) return
            state.gameId = gameId
            state.guesses = guesses.map((guess) => ({ ...guess, word: guess.word.toUpperCase() }))
            state.currentRow = guesses.length
            state.currentGuess = ''
            state.keyboardStatus = keyboardOf(state.guesses)
            state.result = result
            state.targetWord = result?.word ?? ''
            state.gameStatus = !result ? 'playing' : result.status === 'win' ? 'won' : 'lost'
        }
    }
})

export const {
    selectLen,
    loadingGame,
    typingKey,
    deleteKey,
    startLocal,
    guessedLocal,
    syncRanked
} = wordleSlice.actions

export default wordleSlice.reducer
