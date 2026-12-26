import { createSlice } from "@reduxjs/toolkit";

const initialState = {
    'status': 'waiting',
    'targetParagraph': [],
    'userInput': [],
    'currentIndex': 0,
    'startTime': null,
    'wpm': 0,
    'accuracy': 100,
    'incorrectChars': 0,
    'correctChars': 0,
    'totalChars': 0,
    // Bài do server chấm. null là bài chơi tại máy.
    'gameId': null,
    'result': null,
    'submit': null, // sending | failed
    'options': {
        'duration': 60,
        'useUpper': false,
        'useMarkAndArticle': false
    }
}

const fastFingerSlice = createSlice({
    name: "fastFinger",
    initialState,
    reducers: {
        setStatus: (state, action) => {
            state.status = action.payload
        },
        typing: (state, action) => {
            const {
                buffer,
                newIndex,
                correct,
                incorrect,
                wpm,
                accuracy
            } = action.payload

            state.userInput = [...state.userInput, buffer]
            state.currentIndex = newIndex
            state.wpm = wpm
            state.accuracy = accuracy
            state.incorrectChars = incorrect
            state.correctChars = correct
            state.totalChars = state.totalChars + state.targetParagraph[newIndex - 1].length
        },
        changeOptions: (state, action) => {
            state.options = Object.assign(state.options, action.payload)
        },
        newGame: (state, action) => {
            state.targetParagraph = action.payload.paragraph
            state.gameId = action.payload.gameId ?? null
            state.result = null
            state.submit = null
            state.userInput = []
            state.currentIndex = 0
            state.startTime = Date.now()
            state.wpm = 0
            state.accuracy = 100
            state.incorrectChars = 0
            state.correctChars = 0
            state.totalChars = 0
        },
        submitting: (state) => {
            state.submit = 'sending'
        },
        submitted: (state, action) => {
            const { gameId, result } = action.payload
            if (gameId !== state.gameId) return
            state.submit = result ? null : 'failed'
            if (!result) return
            // Điểm server chấm mới là điểm được ghi
            state.result = result
            state.wpm = result.wpm
            state.accuracy = result.accuracy
            state.correctChars = result.correct
        },
        exit: (state) => {
            state.gameId = null
            state.result = null
            state.submit = null
            state.status = 'waiting'
            state.targetParagraph = []
            state.userInput = []
            state.currentIndex = 0
            state.startTime = null
            state.wpm = 0
            state.accuracy = 100
            state.incorrectChars = 0
            state.correctChars = 0
            state.totalChars = 0
        }
    }
})

export const {
    setStatus,
    typing,
    changeOptions,
    newGame,
    submitting,
    submitted,
    exit
} = fastFingerSlice.actions

export default fastFingerSlice.reducer