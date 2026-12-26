import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import api from '../../lib/api'

export const loadSite = createAsyncThunk('site/load', () => api.get('/site').then(({ data }) => data))

// Thông báo chung và những game đang tạm đóng ({ tên game: lời nhắn }). Không tải được thì coi như mọi thứ đang mở,
// server vẫn tự chặn khi mở ván.
const siteSlice = createSlice({
    name: 'site',
    initialState: { loaded: false, announcements: [], closedGames: {} },
    reducers: {
        siteReceived: (state, { payload }) => ({ ...payload, loaded: true })
    },
    extraReducers: (builder) => {
        builder.addCase(loadSite.fulfilled, (state, { payload }) => ({ ...payload, loaded: true }))
    }
})

export const { siteReceived } = siteSlice.actions
export default siteSlice.reducer

/** Trang này có phải game đang đóng không. `path` là đường dẫn trang chơi, ví dụ "/snake". */
export const isClosed = (state, path) => Object.hasOwn(state.site.closedGames, path.slice(1))
