import { createSlice } from "@reduxjs/toolkit";

const initialState = {
    status: "waiting",
    rows: 6,
    cols: 6,
    moves: 0,
    cards: [],
    matches: 0,
    pairs: 18,
    useTime: false,
    duration: 60,
    firstClick: null,
    isBusy: false,
    semaphore: true,
    // Tăng mỗi khi bắt đầu lại, để bỏ qua việc còn dở của ván trước
    round: 0,
    // Ván do server giữ: thẻ chỉ có hình sau khi lật. null là ván chơi tại máy.
    gameId: null,
    step: 0,
    waiting: null,
    result: null
}

const memorySlice = createSlice({
    name: "memory",
    initialState,
    reducers: {
        setCard: (state, action) => {
            state.cards = action.payload
        },
        matchCard: (state, action) => {
            const { moves, matches, cards } = action.payload
            state.moves = moves
            state.matches = matches
            state.cards = cards
        },
        time: (state, action) => {
            state.useTime = action.payload
        },
        status: (state, action) => {
            state.status = action.payload
        },
        rows: (state, action) => {
            state.rows = action.payload
            state.pairs = (state.cols * action.payload) / 2
        },
        columns: (state, action) => {
            state.cols = action.payload
            state.pairs = (state.rows * action.payload) / 2
        },
        setDuration: (state, action) => {
            state.duration = action.payload
        },
        startLocalGame: (state, action) => {
            state.cards.forEach((card, i) => { card.value = action.payload[i] })
            state.status = "playing"
            state.semaphore = !state.useTime
        },
        startRankedGame: (state, action) => {
            state.gameId = action.payload
            state.status = "playing"
            state.semaphore = !state.useTime
        },
        rankedWaiting: (state, action) => {
            state.waiting = action.payload
            state.isBusy = action.payload !== null
        },
        rankedFlipped: (state, action) => {
            const { step, last } = action.payload
            state.waiting = null
            state.step = step
            state.isBusy = Boolean(last?.first)
            // Thường chỉ có một thẻ mới; thẻ đầu chỉ cần mở lại khi câu trả lời trước bị mất
            for (const card of [last, last?.first]) {
                if (card) Object.assign(state.cards[card.index], { value: card.value, flipped: true })
            }
        },
        rankedSettled: (state, action) => {
            const { last, moves, matches, result } = action.payload
            if (state.status !== "playing") return
            state.isBusy = false
            state.moves = moves
            state.matches = matches
            state.result = result
            for (const { index } of [last, last.first]) {
                state.cards[index].matched = last.matched
                state.cards[index].flipped = last.matched
            }
        },
        rankedEnded: (state) => {
            state.status = "ended"
            state.semaphore = true
            state.isBusy = false
            state.waiting = null
        },
        reset: (state, action) => {
            state.round += 1
            state.gameId = null
            state.step = 0
            state.waiting = null
            state.result = null
            state.status = "waiting"
            state.cards = action.payload
            state.matches = 0
            state.moves = 0
            state.firstClick = null
            state.isBusy = false
            state.semaphore = true
        },
        first: (state, action) => {
            state.firstClick = action.payload
        },
        busy: (state, action) => {
            state.isBusy = action.payload
        },
        setSemaphore: (state, action) => {
            state.semaphore = action.payload
        },
    }
})

export const {
    setCard,
    matchCard,
    time,
    status,
    rows,
    columns,
    setDuration,
    reset,
    first,
    busy,
    setSemaphore,
    startLocalGame,
    startRankedGame,
    rankedWaiting,
    rankedFlipped,
    rankedSettled,
    rankedEnded
} = memorySlice.actions

export default memorySlice.reducer