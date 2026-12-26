import { createSlice } from '@reduxjs/toolkit'

// Bản sao ván online do server gửi qua `game:state`. Mỗi lần gửi là toàn bộ ván nên chỉ việc thay cả bản.
const onlineGameSlice = createSlice({
    name: 'onlineGame',
    initialState: { game: null, clockOffset: 0 },
    reducers: {
        gameReceived: {
            prepare: (game) => ({ payload: { game, clockOffset: Date.now() - game.now } }),
            reducer: (state, { payload }) => {
                const { game } = state
                // Hai tin gửi sát nhau có thể tới ngược thứ tự
                const isOld = game && (game.matchId === payload.game.matchId
                    ? payload.game.version <= game.version : payload.game.startedAt < game.startedAt)
                return isOld ? state : payload
            }
        },
        /** onlyFinished: rời trang thì chỉ bỏ ván đã xong, ván đang chơi còn quay lại. */
        gameClosed: (state, { payload }) => { if (!payload?.onlyFinished || state.game?.result) state.game = null }
    }
})

export const { gameReceived, gameClosed } = onlineGameSlice.actions
export default onlineGameSlice.reducer
