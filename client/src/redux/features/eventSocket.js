import { createSlice } from '@reduxjs/toolkit'
import api from '../../lib/api'

const initialState = {
    usersOnline: [], // id người dùng
    notifications: []
}

const eventSocket = createSlice({
    name: "event",
    initialState,
    reducers: {
        setUsersOnline: (state, action) => {
            state.usersOnline = action.payload
        },
        setUserStatus: (state, { payload: { userId, online } }) => {
            state.usersOnline = state.usersOnline.filter((id) => id !== userId)
            if (online) state.usersOnline.push(userId)
        },
        setNotifications: (state, action) => {
            state.notifications = action.payload
        }
    }
})

export const { setUsersOnline, setUserStatus, setNotifications } = eventSocket.actions

export const loadNotifications = (userId) => async (dispatch) => {
    try {
        const { data } = await api.post('/notification/all', { id: userId })
        if (data.notifications) dispatch(setNotifications(data.notifications))
    } catch { /* giữ danh sách đang có */ }
}

export default eventSocket.reducer
