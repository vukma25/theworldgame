import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import api from '../../lib/api'

export const loadSite = createAsyncThunk('site/load', () => api.get('/site').then(({ data }) => data))

// Nhớ giao diện ngày lễ lần trước để mở trang không bị nháy từ màu thường sang màu lễ
const THEME_KEY = 'site-theme'
const savedTheme = () => { try { return localStorage.getItem(THEME_KEY) } catch { return null } }
const received = (state, { payload }) => ({ ...payload, loaded: true })

// Thông báo chung và những game đang tạm đóng ({ tên game: lời nhắn }). Không tải được thì coi như mọi thứ đang mở,
// server vẫn tự chặn khi mở ván.
const siteSlice = createSlice({
    name: 'site',
    initialState: { loaded: false, announcements: [], closedGames: {}, theme: savedTheme() },
    reducers: {
        siteReceived: received
    },
    extraReducers: (builder) => {
        builder.addCase(loadSite.fulfilled, received)
    }
})

export const { siteReceived } = siteSlice.actions
export default siteSlice.reducer

export const rememberTheme = (theme) => {
    try {
        if (theme) localStorage.setItem(THEME_KEY, theme)
        else localStorage.removeItem(THEME_KEY)
    } catch { /* không lưu được thì lần sau nháy một chút */ }
}

/** Trang này có phải game đang đóng không. `path` là đường dẫn trang chơi, ví dụ "/snake". */
export const isClosed = (state, path) => Object.hasOwn(state.site.closedGames, path.slice(1))
