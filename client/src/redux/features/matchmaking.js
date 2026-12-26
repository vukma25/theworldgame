import { createSlice } from '@reduxjs/toolkit'

// Bản sao trạng thái server gửi qua `match:state`, client không tự suy ra gì thêm.
// clockOffset: đồng hồ máy này nhanh hơn server bao nhiêu, để đếm giờ cho đúng.
const initialState = { status: 'loading', now: 0, clockOffset: 0 }

const matchmakingSlice = createSlice({
    name: 'matchmaking',
    initialState,
    reducers: {
        matchStateReceived: {
            prepare: (state) => ({ payload: { ...state, clockOffset: Date.now() - state.now } }),
            // Hai tin gửi sát nhau có thể tới ngược thứ tự
            reducer: (state, { payload }) => (payload.now < state.now ? state : payload)
        },
        matchStateLost: () => initialState
    }
})

export const { matchStateReceived, matchStateLost } = matchmakingSlice.actions
export default matchmakingSlice.reducer
